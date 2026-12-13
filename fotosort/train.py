"""Osobní model: z tvých starých akcí se naučí, které fotky si vybíráš.

Labely bere ze souborů a z katalogu Lightroomu (když ho najde):
  vybraná = má export v _upraveno, leží v _vyber/uzke, nebo má 5 ★ / vlajku „vybráno“
            (fotka v katalogu podle katalogu, ostatní podle XMP),
  nevybraná = ostatní fotky z kořene akce, z _vyber a z _ke_smazani.
Fotky z _ke_smazani/slabe tam poslala sama AI (LAION nebo osobní model), takže se učí, ale do ověření
proti LAION se nepočítají: LAION by tam „vyhrával sám se sebou“.
Export fotky, kterou AI vyřadila, se počítá jako vybraná – to jsou nejcennější příklady.
Akce, kde nevybrané fotky nezůstaly (smazané kvůli místu), se přeskočí: bez protipříkladů
by se model naučil jen „tahle akce je dobrá“.

Co je vybraná fotka, jde při tréninku v GUI změnit (DEFAULT_CRITERIA, uloží se do .json verze).

Model je logistická regrese nad CLIP embeddingem (appka ho počítá tak jako tak) a LAION skóre,
obojí minus průměr akce: učí se, čím se vybraná fotka liší od ostatních z téhož focení.
Každá akce má při tréninku stejnou váhu. Nevybrané fotky skoro stejné jako vybraná (snímek z téže
dávky) se vynechají: rozdíl mezi nimi je technika nebo výraz, ne vkus, a model by se učil šum.
Zapne se jen tehdy, když na akcích, které při tréninku neviděl, řadí znatelně líp než LAION.
"""

from __future__ import annotations

import csv
import json
import math
import os
import re
from datetime import datetime
from dataclasses import dataclass, field
from pathlib import Path

from . import config as C
from . import lrcat, xmp
from .media import Shot, collect_photos

_DSC = re.compile(r"DSC_?(\d+)")  # Sony DSC01234, Nikon DSC_1234
LAMBDAS = (1e-4, 1e-3, 1e-2)  # síla regularizace; vybere se křížovou validací
MIN_EVENTS, MIN_POSITIVES = 3, 20
MIN_GAIN = 0.02  # o kolik musí AUC porazit LAION; menší rozdíl je šum

# Co je vybraná fotka (GUI „Nový trénink“). Výchozí hodnoty = chování před vlastními kritérii.
# min_rating 0 = hvězdičky nerozhodují; 3 ★ a 1 ★ píše sám Fotosort, proto jde vybrat jen 4 nebo 5.
DEFAULT_CRITERIA = {"exports": True, "narrow": True, "min_rating": 5, "flag": True,
                    "restored": False, "rejected": True, "years": None}
_POSITIVE = ("exports", "narrow", "min_rating", "flag", "restored")


def criteria(raw: dict | None) -> dict:
    """Kritéria z GUI doplněná výchozími a zkontrolovaná. ValueError, když nic neurčuje vybranou fotku."""
    c = {**DEFAULT_CRITERIA, **{k: v for k, v in (raw or {}).items() if k in DEFAULT_CRITERIA}}
    for k in ("exports", "narrow", "flag", "restored", "rejected"):
        c[k] = bool(c[k])
    if c["min_rating"] not in (0, 4, 5):
        raise ValueError("Hodnocení jde nastavit jen na 4 nebo 5 ★.")
    if c["years"] is not None:
        a, b = sorted(int(y) for y in c["years"])
        c["years"] = [a, b]
    if not any(c[k] for k in _POSITIVE):
        raise ValueError("Vyber aspoň jedno kritérium pro vybranou fotku.")
    return c


def describe(c: dict) -> str:
    """Krátký popis kritérií do seznamu modelů."""
    stars = f"{c.get('min_rating')} ★"
    parts = [label for k, label in (("exports", "export"), ("narrow", "úzké"), ("min_rating", stars),
                                    ("flag", "vlajka"), ("restored", "vrácené")) if c.get(k)]
    if not c.get("rejected", True):
        parts.append("bez _ke_smazani")
    if c.get("years"):
        a, b = c["years"]
        parts.append(str(a) if a == b else f"{a}–{b}")
    return ", ".join(parts)


@dataclass
class EventLabels:
    folder: Path
    shots: list[Shot]
    labels: list[int]
    exports: int = 0
    matched: int = 0  # exporty spárované s originálem (víc exportů jedné fotky se počítá zvlášť)
    unmatched: list[str] = field(default_factory=list)
    evals: list[bool] = field(default_factory=list)  # False = jen trénink, ne ověření (_ke_smazani/slabe)
    rejected: int = 0  # fotky z _ke_smazani

    @property
    def usable(self) -> bool:
        return 0 < sum(self.labels) < len(self.labels)


def event_folders(root: Path, years: list[int] | None = None) -> list[Path]:
    """_Foto/<rok>/<akce>; years = [od, do] včetně."""
    return sorted(e for y in root.iterdir() if y.is_dir() and y.name.isdigit()
                  and (not years or years[0] <= int(y.name) <= years[1])
                  for e in y.iterdir() if e.is_dir() and not e.name.startswith("_"))


def library_years(root: Path) -> list[int]:
    """Roky v knihovně, které mají aspoň jednu akci (pro výběr období v GUI)."""
    try:
        return sorted(int(y.name) for y in root.iterdir() if y.is_dir() and y.name.isdigit()
                      and any(e.is_dir() and not e.name.startswith("_") for e in y.iterdir()))
    except OSError:
        return []


def _token(name: str) -> str | None:
    m = _DSC.search(name.upper())
    return f"DSC{m.group(1)}" if m else None


def edited_dirs(folder: Path) -> list[Path]:
    """Složky s exporty: _upraveno (i _upravene) v akci nebo v _vyber, velikost písmen nehraje roli."""
    out = []
    for base in (folder, folder / C.PHOTO_SUBFOLDER):
        try:
            out += [d for d in base.iterdir() if d.is_dir() and d.name.lower() in C.EDITED_SUBFOLDERS]
        except OSError:
            pass
    return out


def _restored_stems(folder: Path) -> set[str]:
    """Fotky, které AI vyřadila a uživatel je při kontrole vrátil (_ke_smazani/_vraceno.csv)."""
    try:
        with (folder / C.CULL_FOLDERS["delete"] / C.CULL_RESTORED).open(encoding="utf-8") as fh:
            return {r["stem"].upper() for r in csv.DictReader(fh)}
    except (OSError, KeyError):
        return set()


def match_exports(originals: list[Shot], exports: list[Shot]) -> tuple[set[int], list[Shot]]:
    """(id() originálů s exportem, nespárované exporty). Podle DSC čísla v názvu, jinak podle času z EXIFu."""
    by_token: dict[str, list[Shot]] = {}
    by_time: dict = {}
    for o in originals:
        if t := _token(o.stem):
            by_token.setdefault(t, []).append(o)
        by_time.setdefault(o.taken, []).append(o)
    hit: set[int] = set()
    missed: list[Shot] = []
    for e in exports:
        t = _token(e.stem)
        cands = by_token.get(t, []) if t else []
        if len(cands) > 1:  # počítadlo Sony se přetočilo → rozhodne čas
            cands = [o for o in cands if o.taken == e.taken]
        if not cands and e.time_from == "exif":
            cands = by_time.get(e.taken, [])
        if len(cands) == 1:  # víc fotek ve stejné sekundě (dávka) = nejednoznačné, radši nic
            hit.add(id(cands[0]))
        else:
            missed.append(e)
    return hit, missed


def label_event(folder: Path, catalog: dict[str, tuple[int, bool]] | None = None,
                crit: dict = DEFAULT_CRITERIA) -> EventLabels:
    """catalog: {lrcat.key(cesta): (★, vlajka)} z katalogu Lightroomu; fotky mimo něj se řídí XMP."""
    edited = edited_dirs(folder)
    shots = collect_photos(folder, recursive=False)
    if (folder / C.PHOTO_SUBFOLDER).is_dir():  # vč. _vyber/uzke, bez exportů v _vyber/_upraveno
        shots += [s for s in collect_photos(folder / C.PHOTO_SUBFOLDER)
                  if not any(s.files[0].is_relative_to(d) for d in edited)]
    rejected_dir = folder / C.CULL_FOLDERS["delete"]
    rejected = collect_photos(rejected_dir) if rejected_dir.is_dir() else []
    shots += rejected
    # Stejná fotka ve víc složkách (kopie po výběrových kolech, např. kořen ⊃ Vyber1 ⊃ Vyber3): nechat
    # nejhlubší kopii, jinak by se export nedal jednoznačně spárovat a fotka by se učila víckrát.
    copies: dict[tuple[str, datetime], list[Shot]] = {}
    for s in shots:
        copies.setdefault((s.stem.upper(), s.taken), []).append(s)
    shots = [max(c, key=lambda s: len(s.files[0].parts)) for c in copies.values()]
    exports = [s for d in edited for s in collect_photos(d)]
    hit, missed = match_exports(shots, exports)

    restored = _restored_stems(folder) if crit["restored"] else set()

    def picked(s: Shot) -> bool:
        parts = [p.lower() for p in s.files[0].parent.relative_to(folder).parts]
        return ((crit["exports"] and id(s) in hit) or (crit["narrow"] and C.NARROW_SUBFOLDER.lower() in parts)
                or s.stem.upper() in restored or starred(s))

    def starred(s: Shot) -> bool:
        stars = crit["min_rating"]
        in_cat = [catalog[k] for k in map(lrcat.key, s.files) if k in catalog] if catalog else []
        if in_cat:  # katalog je novější než neuložené XMP
            return any((stars and r >= stars) or (crit["flag"] and f) for r, f in in_cat)
        return bool(stars) and xmp.rating(s.files) >= stars

    def by_ai(s: Shot) -> bool:
        parts = [p.lower() for p in s.files[0].parent.relative_to(folder).parts]
        return parts[:2] == [C.CULL_FOLDERS["delete"].lower(), "slabe"]

    if not crit["rejected"]:  # _ke_smazani jen kvůli spárování exportů, nevybrané z něj nepoužít
        trash = {id(s) for s in rejected}
        shots = [s for s in shots if id(s) not in trash or picked(s)]
        rejected = [s for s in rejected if picked(s)]
    shots.sort(key=lambda s: s.taken)
    return EventLabels(folder, shots, [int(picked(s)) for s in shots], len(exports),
                       len(exports) - len(missed), [m.files[0].name for m in missed],
                       [not by_ai(s) for s in shots], len(rejected))


# --- metriky (v rámci akce, protože appka taky řadí v rámci akce) ---

def auc(scores: list[float], labels: list[int]) -> float:
    """Pravděpodobnost, že náhodná vybraná fotka má vyšší skóre než náhodná nevybraná."""
    pos = [s for s, l in zip(scores, labels) if l]
    neg = [s for s, l in zip(scores, labels) if not l]
    wins = sum((p > n) + 0.5 * (p == n) for p in pos for n in neg)
    return wins / (len(pos) * len(neg))


def recall_top(scores: list[float], labels: list[int], share: float) -> float:
    """Kolik tvých vybraných fotek by appka dala do výběru (horní podíl podle skóre)."""
    k = math.ceil(len(scores) * share)
    top = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:k]
    return sum(labels[i] for i in top) / sum(labels)


def mean_metrics(per_event: list[tuple[list[float], list[int]]]) -> tuple[float, float]:
    share = C.STRICTNESS[C.DEFAULT_STRICTNESS][0]
    a = [auc(s, l) for s, l in per_event]
    r = [recall_top(s, l, share) for s, l in per_event]
    return sum(a) / len(a), sum(r) / len(r)


# --- trénink ---

def near_duplicates(emb, times: list[datetime], labels: list[int]) -> list[bool]:
    """True u nevybrané fotky, která je skoro stejná jako některá vybraná a pořízená krátce před/po ní."""
    import torch

    t = torch.tensor([x.timestamp() for x in times], dtype=torch.float64)
    pos = torch.tensor(labels, dtype=torch.bool)
    if not pos.any():
        return [False] * len(labels)
    close = ((emb @ emb[pos].T) >= C.TRAIN_DUP_SIM) & ((t[:, None] - t[pos][None, :]).abs() <= C.TRAIN_DUP_GAP_S)
    return (close.any(dim=1) & ~pos).tolist()


def event_weights(groups: list[int]):
    """Každá akce má dohromady stejnou váhu (průměr přes fotky = 1), ať velká focení nepřehluší ostatní."""
    import torch

    g = torch.tensor(groups)
    counts = torch.bincount(g).float()
    return len(groups) / (len(counts) * counts[g])


def fit(X, y, lam: float, w=None, groups=None):
    """groups=None: každá fotka zvlášť (vybraná ano/ne). groups = akce fotek: párové učení,
    model se učí dát vybrané vyšší skóre než nevybrané ze stejné akce (každá akce stejnou váhou)."""
    import torch
    import torch.nn.functional as F

    from .ai import personal_head

    head = personal_head(X.shape[1])
    pos_weight = (len(y) - y.sum()) / y.sum()  # vybraných je málo, ať je model neignoruje
    opt = torch.optim.LBFGS(head.parameters(), max_iter=300, line_search_fn="strong_wolfe")
    pairs = []
    if groups is not None:
        g = torch.as_tensor(groups)
        pairs = [(torch.where((g == e) & (y == 1))[0], torch.where((g == e) & (y == 0))[0]) for e in g.unique()]
        pairs = [(p, n) for p, n in pairs if len(p) and len(n)]

    def data_loss():
        s = head(X).squeeze(-1)
        if not pairs:
            return F.binary_cross_entropy_with_logits(s, y, weight=w, pos_weight=pos_weight)
        return torch.stack([F.softplus(s[n][None, :] - s[p][:, None]).mean() for p, n in pairs]).mean()

    def closure():
        opt.zero_grad()
        loss = data_loss() + lam * head.weight.pow(2).sum()
        loss.backward()
        return loss

    opt.step(closure)
    return head.eval()


def cross_validate(X, y, groups: list[int], lam: float, evals: list[bool] | None = None,
                   w=None, pairwise: bool = False) -> tuple[float, float, list[float]]:
    """Vždy se drží stranou celé akce: série skoro stejných snímků by jinak výsledek přikrášlily.

    evals: které fotky se počítají do metrik (trénuje se na všech). w: váhy fotek pro fit.
    Vrací (průměrné AUC, průměrný podíl vybraných nahoře, AUC jednotlivých akcí v pořadí groups).
    """
    import torch

    n_events = max(groups) + 1
    folds = min(5, n_events)
    g = torch.tensor(groups)
    ev = torch.tensor(evals) if evals is not None else torch.ones(len(groups), dtype=torch.bool)
    per_event = {}
    for f in range(folds):
        test = (g % folds) == f
        head = fit(X[~test], y[~test], lam, None if w is None else w[~test], g[~test] if pairwise else None)
        with torch.no_grad():
            s = head(X).squeeze(-1)
        for e in range(f, n_events, folds):
            m = (g == e) & ev
            per_event[e] = (s[m].tolist(), y[m].int().tolist())
    ordered = [per_event[e] for e in sorted(per_event)]
    return (*mean_metrics(ordered), [auc(s, l) for s, l in ordered])


# --- uložené verze osobního modelu (models/osobni/<id>.pt + .json, aktivní v aktivni.json) ---

def _dir() -> Path:
    from . import models

    return models.MODEL_DIR / C.PERSONAL_DIR


def _read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def _write_json(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


def _migrate() -> None:
    """Model ze starší verze (jeden osobni_vkus.pt) se stane první verzí a zůstane zapnutý."""
    from . import models

    old = models.MODEL_DIR / C.PERSONAL_MODEL
    if not old.exists():
        return
    d = _dir()
    d.mkdir(parents=True, exist_ok=True)
    meta = _read_json(old.with_suffix(".json"))
    meta.setdefault("name", "Původní model")
    meta.setdefault("better", True)  # starý se ukládal, jen když porazil LAION
    os.replace(old, d / "puvodni.pt")
    _write_json(d / "puvodni.json", meta)
    old.with_suffix(".json").unlink(missing_ok=True)
    if not (d / C.PERSONAL_ACTIVE).exists():
        set_active("puvodni")


def _valid(mid: str | None) -> bool:
    return bool(mid) and "/" not in mid and "\\" not in mid and ".." not in mid and (_dir() / f"{mid}.pt").exists()


def active_id() -> str | None:
    """Id zapnutého osobního modelu, nebo None = LAION."""
    _migrate()
    mid = _read_json(_dir() / C.PERSONAL_ACTIVE).get("id")
    return mid if _valid(mid) else None


def active_path() -> Path | None:
    mid = active_id()
    return _dir() / f"{mid}.pt" if mid else None


def set_active(mid: str | None) -> None:
    """None = vrátit se k LAION."""
    if mid is not None and not _valid(mid):
        raise ValueError(f"Model {mid} neexistuje.")
    _dir().mkdir(parents=True, exist_ok=True)
    _write_json(_dir() / C.PERSONAL_ACTIVE, {"id": mid})


def list_models() -> list[dict]:
    """Všechny uložené verze, nejnovější první. Bez torch."""
    _migrate()
    d = _dir()
    if not d.is_dir():
        return []
    act = active_id()
    out = [{**_read_json(pt.with_suffix(".json")), "id": pt.stem, "active": pt.stem == act}
           for pt in d.glob("*.pt")]
    for m in out:
        m.setdefault("name", m["id"])
        if isinstance(m.get("criteria"), dict):
            m["criteria_text"] = describe(m["criteria"])
    return sorted(out, key=lambda m: (m.get("date") or "", m["id"]), reverse=True)


def model_info() -> dict | None:
    """Metadata zapnutého modelu, nebo None (třídí LAION)."""
    return next((m for m in list_models() if m["active"]), None)


def rename_model(mid: str, name: str) -> None:
    if not _valid(mid):
        raise ValueError(f"Model {mid} neexistuje.")
    meta_path = _dir() / f"{mid}.json"
    meta = _read_json(meta_path)
    meta["name"] = name.strip() or meta.get("name") or mid
    _write_json(meta_path, meta)


def delete_model(mid: str) -> None:
    """Zapnutý model se smazat nedá, nejdřív přepni jinam."""
    if not _valid(mid):
        raise ValueError(f"Model {mid} neexistuje.")
    if mid == active_id():
        raise ValueError("Zapnutý model nejde smazat. Nejdřív přepni na jiný nebo na LAION.")
    (_dir() / f"{mid}.pt").unlink()
    (_dir() / f"{mid}.json").unlink(missing_ok=True)


def default_name(when: datetime) -> str:
    return f"Model {len(list_models()) + 1} · {when.day}. {when.month}. {when.year} {when:%H:%M}"


def run(root: Path, rep, crit: dict | None = None, name: str = "") -> dict:
    """Natrénuje a ověří model. Vrací souhrn pro CLI/GUI. crit: viz DEFAULT_CRITERIA, name: název verze.

    Každý dokončený trénink uloží novou verzi ("saved"); zapne ji ("active") jen tehdy, když porazí LAION.
    """
    import torch

    from . import models, pipeline
    from .ai import personal_features

    crit = criteria(crit)
    rep.log(f"Vybraná fotka: {describe(crit)}.")
    uses_catalog = crit["min_rating"] or crit["flag"]
    catalog = lrcat.load(C.LIGHTROOM_CATALOG, rep) if uses_catalog else {}
    events = [label_event(f, catalog, crit) for f in event_folders(root, crit["years"])]
    usable = [e for e in events if e.usable]
    exports = sum(e.exports for e in events)
    matched = sum(e.matched for e in events)
    rep.log(f"Akce: {len(events)}, použitelných {len(usable)} "
            f"(ostatní nemají vybrané i nevybrané fotky zároveň).")
    rep.log(f"Exporty v {C.EDITED_SUBFOLDER}: {exports}, spárováno s originálem {matched}.")
    rejected = sum(e.rejected for e in usable)
    if rejected and crit["rejected"]:
        rep.log(f"Z {C.CULL_FOLDERS['delete']} beru {rejected} fotek jako nevybrané "
                f"(kromě těch, které máš v {C.EDITED_SUBFOLDER}).")
    missed = [(e.folder.name, n) for e in events for n in e.unmatched]
    if missed:
        rep.log(f"Nespárované exporty ({len(missed)}), např.: "
                + ", ".join(f"{ev}\\{n}" for ev, n in missed[:5]), "warn")
    result = {"events": len(events), "usable": len(usable), "exports": exports, "matched": matched,
              "missed_examples": [f"{ev}\\{n}" for ev, n in missed[:5]], "saved": False,
              "rejected": rejected, "catalog": len(catalog), "criteria": crit, "criteria_text": describe(crit),
              "catalog_picks": sum(bool(crit["min_rating"] and r >= crit["min_rating"]) or (crit["flag"] and f)
                                   for r, f in catalog.values())}
    n_pos = sum(sum(e.labels) for e in usable)
    if len(usable) < MIN_EVENTS or n_pos < MIN_POSITIVES:
        result["error"] = (f"Na trénink je potřeba aspoň {MIN_EVENTS} použitelné akce a {MIN_POSITIVES} "
                           f"vybraných fotek (je {len(usable)} a {n_pos}).")
        rep.log(result["error"] + " Neukládám nic.", "warn")
        return result

    ai_mod, scorer = pipeline.prepare_scorer(rep)
    if not scorer:
        result["error"] = "AI model není k dispozici."
        return result

    cache_path = models.MODEL_DIR / "train_embeddings.pt"
    cache = torch.load(cache_path, weights_only=True) if cache_path.exists() else {}

    def key(s: Shot) -> str:
        st = s.files[0].stat()
        return f"{s.files[0]}|{st.st_mtime_ns}|{st.st_size}"

    todo = [s for e in usable for s in e.shots if key(s) not in cache]
    done = 0
    for e in usable:  # po akcích, ať přerušení nezahodí už spočítané
        missing = [s for s in e.shots if key(s) not in cache]
        if not missing:
            continue
        embs = ai_mod.embed_all(missing, scorer,
                                lambda d, t, n, off=done: rep.progress("train", off + d, len(todo), n))
        cache.update({key(s): v for s, v in zip(missing, embs) if v is not None})
        done += len(missing)
        torch.save(cache, cache_path)

    rows, raw, ys, groups, evals, per_event_laion = [], [], [], [], [], []
    dups = 0
    for e in usable:
        idx = [i for i, s in enumerate(e.shots) if key(s) in cache]
        if not idx:
            continue
        dup = near_duplicates(torch.stack([cache[key(e.shots[i])] for i in idx]),
                              [e.shots[i].taken for i in idx], [e.labels[i] for i in idx])
        dups += sum(dup)
        idx = [i for i, d in zip(idx, dup) if not d]
        labels = [e.labels[i] for i in idx]
        ev = [e.evals[i] for i in idx]
        eval_labels = [l for l, k in zip(labels, ev) if k]
        if not 0 < sum(eval_labels) < len(eval_labels):  # bez vybraných i nevybraných nejde ověřit
            continue
        emb = torch.stack([cache[key(e.shots[i])] for i in idx])
        with torch.no_grad():
            laion_t = scorer.mlp(emb.to(scorer.device)).squeeze(-1).cpu()
        laion = laion_t.tolist()
        per_event_laion.append(([x for x, k in zip(laion, ev) if k], eval_labels))
        rows.append(personal_features(emb, laion_t))
        raw.append(emb)
        ys += labels
        evals += ev
        groups += [len(per_event_laion) - 1] * len(idx)
    if len(per_event_laion) < 2:
        result["error"] = "Po vynechání nenačtených fotek nezbyly aspoň 2 akce k ověření."
        rep.log(result["error"] + " Neukládám nic.", "warn")
        return result
    X, y = torch.cat(rows), torch.tensor(ys, dtype=torch.float32)
    w = event_weights(groups)
    rep.progress("fit", 0, 1, "")
    if dups:
        rep.log(f"Vynechávám {dups} nevybraných fotek skoro stejných jako vybraná (snímky z téže dávky).")

    laion_auc, laion_rec = mean_metrics(per_event_laion)
    laion_aucs = [auc(s, l) for s, l in per_event_laion]
    # Párové učení i po fotkách, každé se 3 silami regularizace; vyhraje lepší AUC na neviděných akcích.
    results = {(pw, lam): cross_validate(X, y, groups, lam, evals, w, pw) for pw in (True, False) for lam in LAMBDAS}
    best = max(results, key=lambda k: results[k][0])
    my_auc, my_rec, my_aucs = results[best]
    wins = sum(m > l for m, l in zip(my_aucs, laion_aucs))
    # Pro srovnání postup před 12/2026: jen CLIP embedding, bez průměru akce a bez vah akcí (na stejných datech).
    old_auc, old_rec, _ = max((cross_validate(torch.cat(raw), y, groups, lam, evals) for lam in LAMBDAS),
                              key=lambda r: r[0])
    share = C.STRICTNESS[C.DEFAULT_STRICTNESS][0]
    rep.log(f"Fotky: {len(ys)} z {len(per_event_laion)} akcí, z toho {int(y.sum())} vybraných.")
    rep.log("Ověření na akcích, které model při tréninku neviděl:")
    rep.log(f"  {'':34}LAION   dřívější postup   tvůj model")
    rep.log(f"  {'AUC (0.5 = náhoda, 1 = dokonalé)':34}{laion_auc:.2f}    {old_auc:.2f}              {my_auc:.2f}")
    rep.log(f"  {f'tvých vybraných v horních {share:.0%}':34}{laion_rec:.0%}     {old_rec:.0%}               {my_rec:.0%}")
    rep.log(f"Tvůj model ({'párové učení' if best[0] else 'po fotkách'}) řadí líp než LAION "
            f"v {wins} z {len(my_aucs)} akcí.")

    result.update(photos=len(ys), positives=int(y.sum()), trained_events=len(per_event_laion),
                  laion_auc=laion_auc, laion_recall=laion_rec, auc=my_auc, recall=my_rec, share=share,
                  old_auc=old_auc, old_recall=old_rec, duplicates=dups, wins=wins, pairwise=best[0],
                  date=datetime.now().isoformat(timespec="minutes"))
    rep.progress("fit", 1, 1, "")
    when = datetime.now()
    # Znatelně lepší = o MIN_GAIN vyšší AUC, nebo lepší AUC a výhra aspoň ve 2/3 akcí (průměr může táhnout jedna akce).
    better = my_rec >= laion_rec and (my_auc >= laion_auc + MIN_GAIN
                                      or (my_auc > laion_auc and wins >= 2 / 3 * len(my_aucs)))
    mid = when.strftime("%Y%m%d_%H%M%S")
    result.update(id=mid, name=name.strip() or default_name(when), better=better)
    head = fit(X, y, best[1], w, groups if best[0] else None)
    _dir().mkdir(parents=True, exist_ok=True)
    result["saved"] = True
    torch.save({"state": head.state_dict()}, _dir() / f"{mid}.pt")
    _write_json(_dir() / f"{mid}.json", result)
    if better:
        set_active(mid)
        result["active"] = True
        rep.log(f"✓ Uloženo jako „{result['name']}“ a zapnuto. Další třídění ho použije.")
    else:
        prev = model_info()
        result["active"] = False
        rep.log(f"Uloženo jako „{result['name']}“, ale nezapnul jsem ho: není znatelně lepší než LAION. "
                f"Třídění jede dál podle {'modelu „' + prev['name'] + '“' if prev else 'LAION'}. "
                "Zapnout ho můžeš ručně v okně.", "warn")
    return result
