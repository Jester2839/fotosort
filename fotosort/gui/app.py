"""Okno aplikace (pywebview). UI je v web/, tady je jen most k importer/pipeline.

Každá metoda třídy Api je z JS dostupná jako `pywebview.api.<název>()` a vrací JSON.
Dlouhé úlohy (import, třídění) běží ve vlákně a hlásí se přes `window.fs.event(...)`.
"""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import threading
import time
import traceback
from pathlib import Path

import webview

from .. import __version__, cards, cull, models, pipeline, prefs, review, similar, train, updater
from .. import config as C
from ..grouping import shooting_days, split_by_cuts, suggest_cuts
from ..importer import Event, ImportAborted, check_free_space, library_index, run_import, split_new, total_bytes
from ..media import scan_card
from ..naming import event_dirs, event_year

WEB = Path(__file__).parent / "web"
WEEKDAYS = ["po", "út", "st", "čt", "pá", "so", "ne"]


class Cancelled(ImportAborted):
    """Uživatel klikl na Zrušit. Dědí z ImportAborted, aby kopírování uklidilo .part soubor."""


class Api:
    def __init__(self, root: Path, by_year: bool = True):
        self._root = Path(root)
        self._by_year = by_year
        self._window = None
        self._job: threading.Thread | None = None
        self._cancel = threading.Event()
        self._last_emit = 0.0
        self._last_stage = ""
        self._scan = None  # poslední načtená karta: (card, new_shots, days)

    # --- start ------------------------------------------------------------------------------

    def init(self) -> dict:
        return {
            "root": str(self._root),
            "rootExists": self._root.is_dir(),
            "cards": self.cards(),
            "recent": self._recent(),
            "ai": importlib.util.find_spec("torch") is not None
                  and importlib.util.find_spec("open_clip") is not None,
            "lightroom": C.LIGHTROOM_EXE.exists(),
            "lightroom_path": str(C.LIGHTROOM_EXE),
            "catalog": self._catalog(),
            "strictness": C.DEFAULT_STRICTNESS,
            "model": train.model_info(),
            "models": train.list_models(),
            "years": train.library_years(self._root),
            "criteria": train.DEFAULT_CRITERIA,
            "settings": {**prefs.load(), "root": str(self._root), "by_year": self._by_year},
            "components": models.components(),
            "version": __version__,
            "uninstall": updater.uninstaller() is not None,
            "appDir": str(updater.REPO),
            "dataDir": str(updater.DATA_DIR),
        }

    def cards(self) -> list[dict]:
        return [{"path": str(c), "label": _volume_label(c)} for c in cards.find_cards()]

    def _recent(self, limit: int | None = None) -> list[dict]:
        """Akce od naposledy změněné (podle složky akce a jejích přímých podsložek, ne podle názvu).

        Všechny: kolik jich ukázat, si volí Knihovna (posledních 5/15/30/vše)."""
        if not self._root.is_dir():
            return []
        found = []
        for ev in event_dirs(self._root):
            try:
                mtime = max([ev.stat().st_mtime] + [c.stat().st_mtime for c in ev.iterdir() if c.is_dir()])
            except OSError:
                continue
            found.append((mtime, ev))
        found.sort(key=lambda t: t[0], reverse=True)
        done = prefs.done_set()
        return [{"name": ev.name, "path": str(ev), "culled": cull.is_culled(ev), "manual": prefs.is_done(str(ev), done),
                 "results": _summary_path(ev).exists(), "summary": _short_summary(ev), "edited": _has_edits(ev), "modified": mtime * 1000}
                for mtime, ev in found[:limit]]

    def choose_root(self) -> dict:
        picked = self._pick_folder(self._root)
        if picked:
            self.save_settings({"root": picked})
        return {"root": str(self._root), "recent": self._recent(), "library": self.library_info()}

    # --- nastavení a průvodce prvním spuštěním ----------------------------------------------

    def library_info(self) -> dict:
        """Co je v kořeni knihovny: kolik akcí, z jakých let a jestli jsou po letech (pro průvodce)."""
        try:
            dirs = event_dirs(self._root)
        except OSError:
            return {"exists": False, "events": 0, "years": [], "by_year": None}
        years = sorted({y for y in map(event_year, dirs) if y})
        nested = sum(d.parent != self._root for d in dirs)
        return {"exists": True, "events": len(dirs), "years": years[:1] + years[-1:],
                "by_year": None if not dirs else nested * 2 >= len(dirs)}

    def _catalog(self) -> dict:
        path = prefs.lr_catalog()
        return {"path": str(path or ""), "exists": bool(path and path.is_file()), "custom": bool(prefs.load()["lr_catalog"])}

    def choose_catalog(self) -> dict:
        """Katalog Lightroomu pro trénink (5 ★ a vlajky). Zrušení dialogu nic nemění."""
        start = prefs.lr_catalog()
        result = self._window.create_file_dialog(
            webview.FileDialog.OPEN, directory=str(start.parent if start and start.parent.is_dir() else Path.home()),
            file_types=("Katalog Lightroomu (*.lrcat)",))
        if result:
            prefs.save(lr_catalog=result[0])
        return self._catalog()

    def save_settings(self, changes: dict) -> dict:
        data = prefs.save(**changes)
        if data["root"]:
            self._root = Path(data["root"])
        self._by_year = bool(data["by_year"])
        return {**self.init(), "library": self.library_info()}

    def ai_info(self) -> dict:
        """Grafická karta pro AI (import torche trvá, proto ne v init)."""
        try:
            return models.gpu_status()
        except Exception:
            return {"device": "", "name": "", "problem": ""}

    def reinstall_gpu(self) -> dict:
        """Torch pro NVIDIA místo CPU: v okně konzole (zamčené DLL torche pustí až zavřená appka), pak znovu otevře."""
        if self._job and self._job.is_alive():
            return {"error": "Počkej, až doběhne import nebo třídění."}
        subprocess.Popen([updater.python_console(), "-m", "fotosort", "ai", "aesthetic", "--gpu", "--pauza"],
                         cwd=updater.REPO, creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0), close_fds=True)
        threading.Timer(0.5, self._window.destroy).start()
        return {"ok": True}

    def start_download(self, ids: list[str]) -> dict:
        return models.start_download(ids)

    def download_state(self) -> dict:
        return {**models.DOWNLOAD, "components": models.components()}

    def choose_folder(self) -> str | None:
        return self._pick_folder(self._root)

    def _pick_folder(self, start: Path) -> str | None:
        result = self._window.create_file_dialog(webview.FileDialog.FOLDER,
                                                 directory=str(start if start.is_dir() else Path.home()))
        return result[0] if result else None

    # --- import -----------------------------------------------------------------------------

    def scan(self, card: str) -> dict:
        try:
            shots = scan_card(Path(card))
            new, old = split_new(shots, library_index(self._root))
        except OSError as exc:
            return {"error": f"Kartu nejde přečíst: {exc}"}
        days = shooting_days(new) if new else []
        self._scan = (Path(card), new, days)
        photos = [s for s in new if not s.is_video]
        return {
            "card": card,
            "label": _volume_label(Path(card)),
            "total": len(shots),
            "photos": len(photos),
            "pairs": sum(1 for s in photos if len(s.files) > 1),
            "videos": sum(s.is_video for s in new),
            "old": len(old),
            "guessed": sum(s.time_from == "mtime" for s in new),
            "days": [
                {
                    "label": _day(d.day),
                    "count": d.count,
                    "gap_after": max(0, (days[i + 1].day - d.day).days - 1) if i + 1 < len(days) else 0,
                }
                for i, d in enumerate(days)
            ],
            "cuts": sorted(suggest_cuts(days, C.DEFAULT_GAP_DAYS)),
            "gap": C.DEFAULT_GAP_DAYS,
        }

    def day_thumbs(self, day: int, count: int = 3) -> list[str]:
        """Pár náhledů z karty pro den focení (rovnoměrně přes den), ať je v Importu vidět, co který den je."""
        if not self._scan:
            return []
        _, new, days = self._scan
        d = days[day].day
        shots = [s for s in new if not s.is_video and s.taken.date() == d]
        picks = [shots[i * len(shots) // count] for i in range(min(count, len(shots)))]
        out = []
        for s in picks:
            f = s.files[0]
            try:
                out.append(review.thumb(f.parent, f.name, 240))
            except Exception:  # poškozený soubor na kartě: den zůstane bez náhledu, import tím netrpí
                out.append("")
        return out

    def _events(self, cuts: list[int], names: list[str]) -> list[Event]:
        _, new, days = self._scan
        events = [Event(g) for g in split_by_cuts(new, days, set(cuts))]
        for ev, name in zip(events, names):
            ev.name = name.strip()
        return events

    def preview(self, cuts: list[int], names: list[str]) -> dict:
        if not self._scan:
            return {"error": "Nejdřív načti kartu."}
        events = self._events(cuts, names)
        needed = total_bytes(events)
        ok, free = check_free_space(self._root, needed)
        return {
            "events": [{"prefix": Event(e.shots).path(self._root).name, "path": str(e.path(self._root, self._by_year)),
                        "photos": e.photo_count, "videos": e.video_count, "bytes": total_bytes([e]),
                        "range": _range(e)} for e in events],
            "needed": needed, "free": free, "enough": ok,
        }

    def start_import(self, cuts: list[int], names: list[str], opts: dict) -> dict:
        if not self._scan:
            return {"error": "Nejdřív načti kartu."}
        events = self._events(cuts, names)
        return self._start(self._import_job, events, opts)

    def _import_job(self, events: list[Event], opts: dict) -> None:
        self._emit(type="stage", stage="copy")
        report = run_import(events, self._root, lambda d, t, n: self._tick("copy", d, t, n), self._by_year)
        self._emit(type="log", msg=f"Zkopírováno {report.copied} souborů, přeskočeno {report.skipped}. "
                                   "Karta zůstala beze změny.")
        results = [self._cull_one(f, opts) if opts.get("sort") else {"folder": str(f), "name": f.name,
                                                                      "sorted": False}
                   for f in report.folders]
        self._emit(type="done", results=results, copied=report.copied, skipped=report.skipped)

    # --- třídění ----------------------------------------------------------------------------

    def start_cull(self, folder: str, opts: dict) -> dict:
        path = cull.event_folder(Path(folder))
        if not path.is_dir():
            return {"error": f"Složka neexistuje: {folder}"}
        if cull.is_culled(path):
            return {"error": "Tahle složka už je roztříděná. Nejdřív třídění vrať (Vrátit třídění), "
                             "nebo smaž _ke_smazani."}
        return self._start(lambda p, o: self._emit(type="done", results=[self._cull_one(p, o)]), path, opts)

    def _cull_one(self, folder: Path, opts: dict) -> dict:
        self._emit(type="stage", stage="analyze", folder=folder.name)
        plan = pipeline.plan_cull(folder, _Reporter(self), use_ai=opts.get("ai", True),
                                  categories=opts.get("categories", False),
                                  strictness=int(opts.get("strictness", C.DEFAULT_STRICTNESS)))
        summary = plan.summary()
        summary["sorted"] = True
        summary["keep"] = str(folder / C.PHOTO_SUBFOLDER)
        if not plan.verdicts:
            self._emit(type="log", level="warn", msg=f"{folder.name}: ve složce nejsou žádné fotky.")
            return summary
        self._emit(type="stage", stage="apply", folder=folder.name)
        rep = pipeline.apply_plan(plan)
        summary["foreign"] = len(rep.foreign_xmp)
        if rep.foreign_xmp:
            self._emit(type="log", level="warn",
                       msg=f"{len(rep.foreign_xmp)} fotek už mělo vlastní XMP – nechal jsem je být.")
        _summary_path(folder).parent.mkdir(exist_ok=True)
        _summary_path(folder).write_text(json.dumps(summary, ensure_ascii=False), encoding="utf-8")
        threading.Thread(target=review.prewarm, args=(folder,), daemon=True).start()  # náhledy pro Kontrolu akce
        return summary

    def folder_state(self, folder: str) -> dict:
        """Vybraná složka (i její _vyber) → složka akce a jestli je roztříděná."""
        path = cull.event_folder(Path(folder))
        return {"path": str(path), "name": path.name, "culled": cull.is_culled(path),
                "results": _summary_path(path).exists()}

    def results(self, folder: str) -> dict:
        """Souhrn posledního třídění akce, ve stejném tvaru jako událost done."""
        try:
            summary = json.loads(_summary_path(Path(folder)).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {"error": "Výsledek třídění se nenašel (složka je roztříděná starší verzí, nebo už ne)."}
        return {"results": [summary]}

    # --- podobné záběry v 5★ výběru ---------------------------------------------------------

    def start_similar(self, folder: str) -> dict:
        path = cull.event_folder(Path(folder))
        if not path.is_dir():
            return {"error": f"Složka neexistuje: {folder}"}
        return self._start(lambda p: self._emit(type="done", similar=similar.plan(p, _Reporter(self))), path)

    def write_similar(self, folder: str, picks: list) -> dict:
        try:
            return similar.write(Path(folder), picks)
        except OSError as exc:
            return {"error": f"Zápis do XMP selhal: {exc}"}

    # --- kontrola výsledku -------------------------------------------------------------------

    def review(self, folder: str) -> dict:
        path = cull.event_folder(Path(folder))
        if not path.is_dir():
            return {"error": f"Složka neexistuje: {folder}"}
        return review.photos(path)

    def covers(self, folder: str) -> list[str]:
        try:
            return review.covers(Path(folder))
        except OSError:  # akce mezitím zmizela nebo je disk odpojený: karta zůstane bez fotek
            return []

    def thumb(self, folder: str, photo_id: str, edge: int = 400) -> dict:
        try:
            return {"src": review.thumb(Path(folder), photo_id, int(edge))}
        except Exception as exc:  # poškozený soubor: políčko ukáže chybu, zbytek mřížky běží dál
            return {"failed": f"{type(exc).__name__}: {exc}"}

    def exif(self, folder: str, photo_id: str) -> dict:
        try:
            return review.exif(Path(folder), photo_id)
        except OSError:
            return {}

    def full(self, folder: str, photo_id: str) -> dict:
        try:
            return {"src": review.full(Path(folder), photo_id)}
        except Exception as exc:
            return {"failed": f"{type(exc).__name__}: {exc}"}

    def restore(self, folder: str, photo_id: str) -> dict:
        return self._review_move(review.restore, folder, photo_id)

    def set_done(self, folders: list[str], done: bool) -> dict:
        """Ruční „hotovo“ u akcí v Knihovně; vrací nový stav všech dotčených složek."""
        try:
            now = prefs.set_done(folders, bool(done))
        except OSError as exc:
            return {"error": f"Stav se nepodařilo uložit: {exc}"}
        return {"done": {f: prefs.is_done(f, now) for f in folders}}

    def set_reviewed(self, folder: str, reviewed: bool) -> dict:
        try:
            return {"ok": review.set_reviewed(Path(folder), bool(reviewed))}
        except OSError as exc:
            return {"error": f"Stav se nepodařilo uložit: {exc}"}

    def reject(self, folder: str, photo_id: str) -> dict:
        return self._review_move(review.reject, folder, photo_id)

    def _review_move(self, fn, folder: str, photo_id: str) -> dict:
        try:
            return {"id": fn(Path(folder), photo_id)}
        except (ValueError, OSError) as exc:
            return {"error": str(exc)}

    def undo(self, folder: str) -> dict:
        try:
            _summary_path(Path(folder)).unlink(missing_ok=True)  # jinak by po undo zůstala neprázdná _ke_smazani
            return {"restored": cull.undo(Path(folder))}
        except OSError as exc:
            return {"error": f"Vrácení selhalo: {exc}"}

    def trash(self, folder: str) -> dict:
        """Přesune _ke_smazani do Koše (ne trvalé smazání)."""
        target = Path(folder) / C.CULL_FOLDERS["delete"]
        if not target.is_dir():
            return {"error": "Složka _ke_smazani neexistuje."}
        try:
            from send2trash import send2trash
        except ImportError:
            return {"error": "Chybí balíček send2trash (pip install -r requirements.txt)."}
        try:
            send2trash(str(target))
        except OSError as exc:
            return {"error": f"Přesun do Koše selhal: {exc}"}
        return {"ok": True}

    # --- osobní model -----------------------------------------------------------------------

    def start_train(self, crit: dict | None = None, name: str = "") -> dict:
        try:
            crit = train.criteria(crit)
        except (ValueError, TypeError) as exc:
            return {"error": str(exc)}
        return self._start(self._train_job, crit, name)

    def _train_job(self, crit: dict, name: str) -> None:
        self._emit(type="stage", stage="train")
        result = train.run(self._root, _Reporter(self), crit, name)
        pipeline._scorer = None  # další třídění načte nový (nebo žádný) osobní model
        self._emit(type="done", train=result, model=train.model_info(), models=train.list_models())

    def set_model(self, mid: str | None) -> dict:
        """mid=None = LAION."""
        return self._models(train.set_active, mid)

    def rename_model(self, mid: str, name: str) -> dict:
        return self._models(train.rename_model, mid, name)

    def delete_model(self, mid: str) -> dict:
        return self._models(train.delete_model, mid)

    def _models(self, fn, *args) -> dict:
        if self._job and self._job.is_alive():
            return {"error": "Počkej, až doběhne úloha."}
        try:
            fn(*args)
        except (ValueError, OSError) as exc:
            return {"error": str(exc)}
        pipeline._scorer = None  # další třídění načte nově zapnutý model
        return {"model": train.model_info(), "models": train.list_models()}

    # --- aktualizace ------------------------------------------------------------------------

    def check_update(self) -> dict:
        return updater.check()

    def apply_update(self) -> dict:
        if self._job and self._job.is_alive():
            return {"error": "Počkej, až doběhne import nebo třídění."}
        result = updater.apply()
        if result.get("ok"):
            if not result.get("installer"):  # instalačka appku znovu otevře sama
                updater.restart()
            threading.Timer(0.5, self._window.destroy).start()
        return result

    def uninstall(self, keep_data: bool) -> dict:
        if self._job and self._job.is_alive():
            return {"error": "Počkej, až doběhne úloha."}
        result = updater.uninstall(keep_data, self._root)
        if result.get("ok"):
            threading.Timer(0.5, self._window.destroy).start()
        return result

    # --- ostatní ----------------------------------------------------------------------------

    def cancel(self) -> None:
        self._cancel.set()

    def open_path(self, path: str) -> dict:
        p = Path(path)
        if not p.exists():
            return {"error": f"Neexistuje: {path}"}
        try:
            os.startfile(p)  # type: ignore[attr-defined]  # jen Windows
        except AttributeError:
            subprocess.Popen(["xdg-open" if os.name == "posix" else "open", str(p)])
        return {"ok": True}

    def open_lightroom(self) -> dict:
        if not C.LIGHTROOM_EXE.exists():
            return {"error": f"Lightroom jsem nenašel v {C.LIGHTROOM_EXE} (cesta je v config.py)."}
        subprocess.Popen([str(C.LIGHTROOM_EXE)])
        return {"ok": True}

    # --- úlohy na pozadí --------------------------------------------------------------------

    def _start(self, fn, *args) -> dict:
        if self._job and self._job.is_alive():
            return {"error": "Už běží jiná úloha."}
        self._cancel.clear()

        def run():
            try:
                fn(*args)
            except Cancelled:
                self._emit(type="cancelled")
            except ImportAborted as exc:
                self._emit(type="error", msg=f"Import přerušen: {exc}. Už zkopírované soubory zůstaly, "
                                             "při dalším importu se přeskočí.")
            except Exception as exc:  # chyba nesmí zmizet potichu
                traceback.print_exc()
                self._emit(type="error", msg=f"{type(exc).__name__}: {exc}")

        self._job = threading.Thread(target=run, daemon=True)
        self._job.start()
        return {"ok": True}

    def _tick(self, stage: str, done: int, total: int, name: str) -> None:
        if self._cancel.is_set():
            raise Cancelled("zrušeno")
        now = time.monotonic()
        # max ~10 aktualizací za sekundu, ale změna fáze a konec se pošlou vždy
        if done >= total or stage != self._last_stage or now - self._last_emit > 0.1:
            self._last_emit, self._last_stage = now, stage
            self._emit(type="progress", stage=stage, done=done, total=total, name=name)

    def _emit(self, **event) -> None:
        if self._window:
            self._window.evaluate_js(f"window.fs && window.fs.event({json.dumps(event)})")


class _Reporter:
    def __init__(self, api: Api):
        self.api = api

    def log(self, msg: str, level: str = "info") -> None:
        self.api._emit(type="log", level=level, msg=msg)

    def progress(self, stage: str, done: int, total: int, name: str) -> None:
        self.api._tick(stage, done, total, name)


def _summary_path(folder: Path) -> Path:
    return folder / C.CULL_FOLDERS["delete"] / C.CULL_SUMMARY


def _short_summary(folder: Path) -> dict | None:
    """Čísla do řádku knihovny: kolik ve výběru / nejistých / ke smazání."""
    try:
        s = json.loads(_summary_path(folder).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return {k: s.get(k, 0) for k in ("total", "good", "unsure", "delete", "untouched", "reviewed")}


def _has_edits(folder: Path) -> bool:
    """V _upraveno je aspoň jeden export: akce je hotová, i když ji Fotosort netřídil (starší akce)."""
    try:
        return any(p.is_file() and p.suffix.lower() in C.PHOTO_EXTS
                   for d in train.edited_dirs(folder) for p in d.rglob("*"))
    except OSError:
        return False


def _range(ev: Event) -> str:
    s, e = ev.start, ev.end
    if s == e:
        return _day(s)
    return f"{_day(s).rsplit(' ', 1)[0] if s.month == e.month else _day(s)} – {_day(e)}"


def _day(d) -> str:
    """„Po 23. 11.“: den v týdnu a datum, jak se to píše."""
    return f"{WEEKDAYS[d.weekday()].capitalize()} {d.day}. {d.month}."


def _volume_label(root: Path) -> str:
    """Jmenovka disku (Windows), jinak cesta."""
    if os.name == "nt":
        try:
            import ctypes
            buf = ctypes.create_unicode_buffer(261)
            if ctypes.windll.kernel32.GetVolumeInformationW(str(root), buf, 261, None, None, None, None, 0):
                if buf.value:
                    return f"{buf.value} ({str(root).rstrip(chr(92))})"
        except Exception:
            pass
    return str(root)


def run(root: Path | None) -> int:
    if sys.stderr is None:  # pythonw (zástupce) nemá konzoli; chyby a výpisy jdou do logu
        models.MODEL_DIR.parent.mkdir(parents=True, exist_ok=True)
        sys.stdout = sys.stderr = open(models.MODEL_DIR.parent / "fotosort.log", "a", encoding="utf-8",
                                       buffering=1)
    if os.name == "nt":  # vlastní skupina na liště, jinak Windows ukáže ikonu Pythonu
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("Fotosort")
    saved = prefs.load()
    api = Api(root or saved["root"] or C.LIBRARY_ROOT, saved["by_year"])
    window = webview.create_window("Fotosort", url=str(WEB / "index.html"), js_api=api,
                                   width=1280, height=860, min_size=(900, 640), background_color="#121212")
    api._window = window
    webview.start(icon=str(Path(__file__).parent / "fotosort.ico"))  # ve Windows od pywebview 6.2
    return 0
