"""Kontrola výsledku třídění: seznam fotek po skupinách, náhledy a vrácení fotky do výběru.

Vrácení je obyčejný přesun zapsaný do _fotosort_log.csv, takže „Vrátit třídění“ (cull.undo)
dál vrátí celou akci do stavu před tříděním. Vrácené fotky se navíc pamatují v _vraceno.csv
a ručně vyřazené v _vyrazeno.csv (chyby AI, hodí se pro trénink).
"""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import os
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import exifread
import rawpy
from PIL import Image

from . import config as C
from . import xmp
from .analyze import load_preview
from .cull import REASONS
from .media import read_photo_time
from .models import MODEL_DIR

THUMB_DIR = MODEL_DIR.parent / "thumbs"
GROUP_ORDER = ["serie", "neostre", "zavrene_oci", "slabe", "expozice", "chyba", "rucne"]
_KEEPER = re.compile(r"ponechán (\S+)")  # poznámka série z cull.decide: „série 4 snímků, ponechán DSC00202“


def _trash(folder: Path) -> Path:
    return folder / C.CULL_FOLDERS["delete"]


def _shots(directory: Path) -> dict[str, list[Path]]:
    """Fotky ve složce (bez podsložek) podle názvu bez přípony; RAW první."""
    groups: dict[str, list[Path]] = {}
    if not directory.is_dir():
        return groups
    for p in directory.iterdir():
        if p.is_file() and p.suffix.lower() in C.PHOTO_EXTS and not p.name.startswith("."):
            groups.setdefault(p.stem.upper(), []).append(p)
    for files in groups.values():
        files.sort(key=lambda p: p.suffix.lower() not in C.RAW_EXTS)
    return groups


def _log_rows(folder: Path) -> list[dict]:
    try:
        with (_trash(folder) / C.CULL_LOG).open(encoding="utf-8") as fh:
            return list(csv.DictReader(fh))
    except OSError:
        return []


def _restored(folder: Path, name: str = C.CULL_RESTORED) -> dict[str, dict]:
    try:
        with (_trash(folder) / name).open(encoding="utf-8") as fh:
            return {r["stem"].upper(): r for r in csv.DictReader(fh)}
    except OSError:
        return {}


def _write_restored(folder: Path, rows: dict[str, dict], name: str = C.CULL_RESTORED) -> None:
    path = _trash(folder) / name
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, ["stem", "duvod", "poznamka", "kdy"])
        w.writeheader()
        w.writerows(rows.values())


def photos(folder: Path) -> dict:
    """Všechny fotky akce s tím, kam je třídění dalo a proč.

    group: důvod vyřazení (serie, neostre…), "restored" (vrácené), "good" / "unsure" (★★★ / ★ ve výběru),
    "kept" (ve výběru bez AI hodnocení), "rucne" (vyřazené při kontrole).
    keeper: u fotky ze série název ponechaného snímku; series_keeper: tuhle fotku série ponechala.
    """
    notes, buckets = {}, {}
    for row in _log_rows(folder):
        if row["do"] == "xmp":
            stem = Path(row["z"]).stem.upper()
            buckets[stem], notes[stem] = row["duvod"], row["poznamka"]
        elif row["duvod"] in REASONS:
            notes[Path(row["do"]).stem.upper()] = row["poznamka"]
    restored = _restored(folder)

    items = []
    for reason in GROUP_ORDER:
        for stem, files in _shots(_trash(folder) / reason).items():
            items.append(_item(folder, files, reason, notes.get(stem, "")))
    kept = _shots(folder) | _shots(folder / C.PHOTO_SUBFOLDER)
    for stem, files in kept.items():
        r = restored.get(stem)
        if r:
            items.append(_item(folder, files, "restored", r["poznamka"], was=r["duvod"]))
        else:
            items.append(_item(folder, files, buckets.get(stem, "kept"), notes.get(stem, "")))
    keepers = {}
    for it in items:
        m = _KEEPER.search(it["note"]) if "serie" in (it["group"], it["was"]) else None
        if m:
            it["keeper"] = m.group(1)
            keepers[m.group(1).upper()] = True
    for it in items:
        it["series_keeper"] = it["name"].upper() in keepers
    times = _times(folder, items)
    for it in items:
        it["taken"] = times.get(it["name"], "")
    items.sort(key=lambda x: (x["taken"], x["name"]))
    return {"folder": str(folder), "name": folder.name, "photos": items, "culled": (_trash(folder) / C.CULL_LOG).exists(),
            "reviewed": _reviewed(folder), "summary": (_trash(folder) / C.CULL_SUMMARY).exists()}


def covers(folder: Path, count: int = 3) -> list[str]:
    """Pár fotek akce pro mozaiku v Knihovně: rovnoměrně přes celou akci, u roztříděné z ★★★ výběru."""
    shots = _shots(folder) | _shots(folder / C.PHOTO_SUBFOLDER)
    good = {Path(r["z"]).stem.upper() for r in _log_rows(folder) if r["do"] == "xmp" and r["duvod"] == "good"}
    stems = sorted(s for s in shots if s in good)
    if len(stems) < count:
        stems = sorted(shots)  # název ≈ pořadí focení (DSC00001…), EXIF by tu byl zbytečně pomalý
    picks = [stems[i * len(stems) // count] for i in range(min(count, len(stems)))]
    return [shots[s][0].relative_to(folder).as_posix() for s in picks]


def _times(folder: Path, items: list[dict]) -> dict[str, str]:
    """Čas pořízení z EXIFu, kešovaný v _ke_smazani/_casy.json (čtení EXIFu u 2000 RAW trvá pár sekund)."""
    path = _trash(folder) / C.CULL_TIMES
    try:
        times = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        times = {}
    missing = [it for it in items if it["name"] not in times]
    for it in missing:
        taken = next(filter(None, map(read_photo_time, _files(folder / it["id"]))), None)  # RAW, pak JPG
        times[it["name"]] = taken.isoformat() if taken else ""
    if missing and path.parent.is_dir():
        path.write_text(json.dumps(times), encoding="utf-8")
    return times


def prewarm(folder: Path, edge: int = 480) -> None:
    """Po třídění na pozadí: časy a náhledy dopředu, ať je Kontrola akce hned rychlá."""
    with ThreadPoolExecutor(2) as pool:  # 2 vlákna: okno a další úloha ať se nezadýchají
        for _ in pool.map(lambda it: _safe_thumb(folder, it["id"], edge), photos(folder)["photos"]):
            pass


def _safe_thumb(folder: Path, photo_id: str, edge: int) -> None:
    try:
        thumb(folder, photo_id, edge)
    except Exception:  # poškozená fotka: v mřížce ukáže chybu sama
        pass


def exif(folder: Path, photo_id: str) -> dict:
    """Expozice a objektiv pro panel fotky v Kontrole akce (z RAW, jinak z JPG)."""
    for f in _files(folder / photo_id):
        try:
            with f.open("rb") as fh:
                t = exifread.process_file(fh, details=False)
        except Exception:
            continue
        if not t:
            continue
        val = lambda k: str(t[k]).strip() if k in t else ""
        def num(k):
            v = t.get(k)
            try:
                r = v.values[0]
                return float(r) if not hasattr(r, "num") else r.num / r.den
            except Exception:
                return None
        exp, fn, focal = num("EXIF ExposureTime"), num("EXIF FNumber"), num("EXIF FocalLength")
        shutter = (f"1/{round(1 / exp)} s" if exp < 1 else f"{exp:g} s") if exp else ""
        return {"shutter": shutter, "aperture": f"f/{fn:g}".replace(".", ",") if fn else "",
                "iso": val("EXIF ISOSpeedRatings"), "focal": f"{focal:g} mm".replace(".", ",") if focal else "",
                "lens": val("EXIF LensModel"), "camera": val("Image Model")}
    return {}


def _item(folder: Path, files: list[Path], group: str, note: str, was: str = "") -> dict:
    return {"id": files[0].relative_to(folder).as_posix(), "name": files[0].stem, "group": group, "note": note,
            "was": was, "files": [f.name for f in files]}


def _files(path: Path) -> list[Path]:
    files = [p for p in path.parent.iterdir() if p.stem.upper() == path.stem.upper() and p.suffix.lower() in C.PHOTO_EXTS]
    return sorted(files, key=lambda p: p.suffix.lower() not in C.RAW_EXTS)


def full(folder: Path, photo_id: str) -> str:
    """Plné rozlišení pro lupu 1:1: JPG tak, jak je (i s ICC profilem), u samotného RAW vyvolání přes rawpy.

    Na disk se nekešuje (24 Mpx je ~8 MB na fotku), okno si drží posledních pár.
    """
    files = _files(folder / photo_id)
    jpg = next((f for f in files if f.suffix.lower() not in C.RAW_EXTS), None)
    if jpg:
        data = jpg.read_bytes()
    else:
        with rawpy.imread(str(files[0])) as raw:
            rgb = raw.postprocess(use_camera_wb=True, output_bps=8)  # výstup sRGB, otočení podle EXIF už je v něm
        buf = io.BytesIO()
        Image.fromarray(rgb).save(buf, "JPEG", quality=92)
        data = buf.getvalue()
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


def thumb(folder: Path, photo_id: str, edge: int = 400) -> str:
    """Náhled jako data URL. Cache na disku podle názvu, velikosti a času změny souboru."""
    path = folder / photo_id
    stat = path.stat()
    # bez složky v klíči: vrácená (přesunutá) fotka má stejný náhled a nemusí se počítat znovu; v2 = s ICC profilem
    key = hashlib.sha1(f"v2|{path.name}|{stat.st_size}|{stat.st_mtime_ns}|{edge}".encode()).hexdigest()
    cached = THUMB_DIR / key[:2] / f"{key}.jpg"
    try:
        data = cached.read_bytes()
    except OSError:
        img = load_preview(_files(path), edge)
        buf = io.BytesIO()
        # ICC profil zůstane, aby okno (WebView2) přepočítalo barvy na profil monitoru; bez profilu = sRGB
        img.save(buf, "JPEG", quality=85, icc_profile=img.info.get("icc_profile"))
        data = buf.getvalue()
        cached.parent.mkdir(parents=True, exist_ok=True)
        tmp = cached.with_suffix(f".{os.getpid()}-{threading.get_ident()}.part")  # víc vláken najednou nesmí zapsat půlku souboru
        tmp.write_bytes(data)
        os.replace(tmp, cached)
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


def _move(folder: Path, photo_id: str, target: Path, reason: str, note: str) -> str:
    """Přesune snímek (RAW+JPG+xmp) do target a zapíše to do logu. Vrátí nové id."""
    src = folder / photo_id
    stem = src.stem.upper()
    files = [p for p in src.parent.iterdir() if p.is_file() and p.stem.upper() == stem
             and (p.suffix.lower() in C.PHOTO_EXTS or p.suffix.lower() == ".xmp")]
    if not files:
        raise FileNotFoundError(f"Fotka {src.name} už na místě není.")
    clash = [f.name for f in files if (target / f.name).exists()]
    if clash:
        raise FileExistsError(f"V cíli už je soubor {clash[0]}, nic jsem nepřesunul.")
    target.mkdir(parents=True, exist_ok=True)
    with (_trash(folder) / C.CULL_LOG).open("a", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        for f in files:
            dst = target / f.name
            os.replace(f, dst)
            writer.writerow([f.relative_to(folder).as_posix(), dst.relative_to(folder).as_posix(), reason, note])
    return (target / src.name).relative_to(folder).as_posix()


def restore(folder: Path, photo_id: str) -> str:
    """Vyřazenou fotku z _ke_smazani/<důvod> vrátí do _vyber."""
    parts = Path(photo_id).parts
    if len(parts) != 3 or parts[0] != C.CULL_FOLDERS["delete"] or parts[1] not in REASONS:
        raise ValueError("Vrátit jde jen fotku z _ke_smazani.")
    reason = parts[1]
    note = next((r["poznamka"] for r in reversed(_log_rows(folder))
                 if r["do"] == photo_id and r["duvod"] == reason), "")
    new_id = _move(folder, photo_id, folder / C.PHOTO_SUBFOLDER, "vraceno", note)
    stem = Path(photo_id).stem.upper()
    manual = _restored(folder, C.CULL_REJECTED)
    if manual.pop(stem, None):  # ručně vyřazenou jen vracíme zpátky, chyba AI to není
        _write_restored(folder, manual, C.CULL_REJECTED)
    else:
        rows = _restored(folder)
        rows[stem] = {"stem": Path(photo_id).stem, "duvod": reason, "poznamka": note,
                      "kdy": datetime.now().isoformat(timespec="seconds")}
        _write_restored(folder, rows)
        _tag_restored(folder, new_id, note)
    _bump_summary(folder, reason, -1)
    return new_id


def _tag_restored(folder: Path, photo_id: str, note: str) -> None:
    """Vrácená fotka dostane ★ a klíčové slovo Fotosort|Vráceno, ať je v Lightroomu vidět. Zápis jde do logu (undo)."""
    files = _files(folder / photo_id)
    written = xmp.write(files, C.XMP_RATING["unsure"], [(C.KEYWORD_ROOT, C.RESTORED_KEYWORD)])
    if written is None:  # cizí XMP (třeba z Lightroomu) nepřepisujeme
        return
    with (_trash(folder) / C.CULL_LOG).open("a", newline="", encoding="utf-8") as fh:
        csv.writer(fh).writerow([written.relative_to(folder).as_posix(), "xmp", "unsure", note])


def set_reviewed(folder: Path, reviewed: bool) -> bool:
    """Akce označená jako zkontrolovaná: Knihovna u ní přestane hlásit „Zkontroluj N vyřazených“."""
    path = _trash(folder) / C.CULL_SUMMARY
    try:
        s = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False  # třídění starší verzí bez souhrnu: Knihovna u něj stav ke kontrole stejně neukazuje
    s["reviewed"] = reviewed
    path.write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")
    return True


def _reviewed(folder: Path) -> bool:
    try:
        return bool(json.loads((_trash(folder) / C.CULL_SUMMARY).read_text(encoding="utf-8")).get("reviewed"))
    except (OSError, ValueError):
        return False


def reject(folder: Path, photo_id: str) -> str:
    """Fotku z výběru dá do _ke_smazani. Vrácenou (dřív vyřazenou AI) vrátí pod původní důvod."""
    if Path(photo_id).parts[0] == C.CULL_FOLDERS["delete"]:
        raise ValueError("Fotka už je vyřazená.")
    stem = Path(photo_id).stem.upper()
    rows = _restored(folder)
    row = rows.pop(stem, None)
    if row:
        new_id = _move(folder, photo_id, _trash(folder) / row["duvod"], row["duvod"], row["poznamka"])
        _write_restored(folder, rows)
        _bump_summary(folder, row["duvod"], +1)
        return new_id
    note = "vyřazeno při kontrole"
    new_id = _move(folder, photo_id, _trash(folder) / "rucne", "rucne", note)
    manual = _restored(folder, C.CULL_REJECTED)
    manual[stem] = {"stem": Path(photo_id).stem, "duvod": "rucne", "poznamka": note,
                    "kdy": datetime.now().isoformat(timespec="seconds")}
    _write_restored(folder, manual, C.CULL_REJECTED)
    _bump_summary(folder, "rucne", +1)
    return new_id


def _bump_summary(folder: Path, reason: str, delta: int) -> None:
    """Souhrn v knihovně („Zkontroluj N vyřazených“) ať sedí s tím, co v _ke_smazani opravdu je."""
    path = _trash(folder) / C.CULL_SUMMARY
    try:
        s = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    label = REASONS[reason]
    s["delete"] = max(0, s.get("delete", 0) + delta)
    s.setdefault("reasons", {})[label] = max(0, s["reasons"].get(label, 0) + delta)
    s["restored"] = max(0, s.get("restored", 0) - delta)
    path.write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")
