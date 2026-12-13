"""Podobné záběry v 5★ výběru: seskupení podle CLIP embeddingu a času, návrh co nechat, zápis do XMP.

Nic se nepřesouvá, nemaže a hodnocení zůstává. Do XMP (i toho od Lightroomu) se jen přidají
klíčová slova Fotosort|Podobné|NN a Fotosort|Navrženo vyřadit; ta z minulého spuštění se uberou.
V Lightroomu pak: označit fotky akce → Metadata → Read Metadata from Files.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import numpy as np

from . import config as C
from . import cull, pipeline, xmp
from .media import Shot

SOFT = 0.5  # ve skupině je fotka „neostrá“, když má míň než polovinu ostrosti nejostřejší


@dataclass
class Item:
    shot: Shot
    sharpness: float
    eyes_closed: float
    taste: float  # osobní model 0–1, jinak LAION skóre
    taste_note: str


def group(embs: np.ndarray, times: list[datetime]) -> list[list[int]]:
    """Skupiny (aspoň 2 fotky) indexů podle průměrné podobnosti (average linkage), seřazené podle času."""
    n = len(times)
    if n < 2:
        return []
    sim = embs @ embs.T
    t = np.array([x.timestamp() for x in times])
    far = np.abs(t[:, None] - t[None, :]) > C.SIMILAR_WINDOW_MIN * 60
    m = sim - C.SIMILAR_TIME_PENALTY * far
    np.fill_diagonal(m, -np.inf)
    members = {i: [i] for i in range(n)}
    while len(members) > 1:
        i, j = np.unravel_index(np.argmax(m), m.shape)
        if m[i, j] < C.SIMILAR_MIN:
            break
        si, sj = len(members[i]), len(members[j])
        row = (si * m[i] + sj * m[j]) / (si + sj)  # průměr přes všechny dvojice nové skupiny
        m[i, :], m[:, i] = row, row
        m[j, :], m[:, j] = -np.inf, -np.inf
        m[i, i] = -np.inf
        members[i] += members.pop(j)
    groups = [sorted(g) for g in members.values() if len(g) > 1]
    return sorted(groups, key=lambda g: times[g[0]])


def rank(items: list[Item]) -> list[tuple[Item, bool, str]]:
    """Seřadí skupinu od nejlepší: bez vady (ostrá, otevřené oči) první, pak podle vkusu. (item, nechat, poznámka)."""
    sharpest = max(it.sharpness for it in items) or 1

    def flaws(it: Item) -> list[str]:
        out = []
        if it.sharpness < SOFT * sharpest:
            out.append("méně ostrá")
        if it.eyes_closed >= C.EYES_CLOSED:
            out.append("zavřené oči")
        return out

    ordered = sorted(items, key=lambda it: (bool(flaws(it)), -it.taste))
    keep = 2 if len(items) >= C.SIMILAR_KEEP_TWO_FROM else 1
    return [(it, k < keep, " · ".join([*flaws(it), f"ostrost {it.sharpness:.0f}", it.taste_note]))
            for k, it in enumerate(ordered)]


def plan(folder: Path, rep: pipeline.Reporter) -> dict:
    """Najde 5★ fotky akce, seskupí podobné a navrhne. Nic nezapisuje."""
    folder = cull.event_folder(folder)
    shots = [s for s in cull.find_shots(folder) if xmp.rating(s.files) >= C.SIMILAR_MIN_RATING]
    base = {"folder": str(folder), "name": folder.name, "total": len(shots), "groups": 0, "photos": []}
    if len(shots) < 2:
        return {**base, "error": f"V akci {'je jen 1 fotka' if shots else 'nejsou žádné fotky'} s {C.SIMILAR_MIN_RATING} ★ v XMP. "
                "V Lightroomu označ fotky akce a ulož metadata do souborů (Ctrl+S), pak to zkus znovu."}
    rep.log(f"Fotek s {C.SIMILAR_MIN_RATING} ★: {len(shots)}.")
    ai_mod, scorer = pipeline.prepare_scorer(rep)
    if not scorer:
        return {**base, "error": "Podobné záběry potřebují AI (torch a open_clip), a ta tu není k dispozici."}
    face = pipeline.prepare_eyes(rep)
    analyses = cull.analyze_all(shots, lambda d, t, n: rep.progress("analyze", d, t, n), face_model=face)
    embs = ai_mod.embed_all(shots, scorer, lambda d, t, n: rep.progress("ai", d, t, n))
    ok = [i for i, e in enumerate(embs) if e is not None and not analyses[i].error]
    if len(ok) < len(shots):
        rep.log(f"{len(shots) - len(ok)} fotek nejde načíst, vynechávám je.", "warn")
    if len(ok) < 2:
        return {**base, "error": "Fotky nejdou načíst."}
    import torch
    emb = torch.stack([embs[i] for i in ok])
    scores = scorer.score_embeddings(emb)
    items = []
    for i, s in zip(ok, scores):
        a = analyses[i]
        taste, note = ((s.personal, f"tvůj vkus {s.personal:.0%}") if s.personal is not None
                       else (s.aesthetic, f"skóre {s.aesthetic:.2f}"))
        items.append(Item(shots[i], a.sharpness, a.eyes_closed, taste, note))

    photos = []
    groups = group(emb.numpy(), [it.shot.taken for it in items])
    for g, idx in enumerate(groups, 1):
        for it, keep, note in rank([items[i] for i in idx]):
            f = it.shot.files[0]
            photos.append({"id": f.relative_to(folder).as_posix(), "name": it.shot.stem, "group": f"{g:02d}",
                           "keep": keep, "note": note, "files": [x.name for x in it.shot.files]})
    grouped = sum(map(len, groups))
    rep.log(f"{len(items)} fotek → {len(groups)} skupin podobných záběrů ({grouped} fotek), "
            f"{len(items) - grouped} bez podobné.")
    return {**base, "groups": len(groups), "photos": photos}


def _ours(h: str) -> bool:
    return h.startswith(f"{C.KEYWORD_ROOT}|{C.SIMILAR_KEYWORD}|") or h == f"{C.KEYWORD_ROOT}|{C.SIMILAR_DROP_KEYWORD}"


def write(folder: Path, picks: list[list]) -> dict:
    """picks: [id, skupina "01", nechat] pro fotky ve skupinách. Ostatním fotkám akce staré značky ubere."""
    folder = cull.event_folder(folder)
    by_id = {s.files[0].relative_to(folder).as_posix(): s for s in cull.find_shots(folder)}
    wanted = {pid: (str(g), bool(keep)) for pid, g, keep in picks if pid in by_id}
    written, cleaned, failed = 0, 0, []
    markers = [f"{C.KEYWORD_ROOT}|{C.SIMILAR_KEYWORD}|", f"{C.KEYWORD_ROOT}|{C.SIMILAR_DROP_KEYWORD}"]
    for pid, shot in by_id.items():
        if pid not in wanted and not any(xmp.has_text(shot.files, m) for m in markers):
            continue  # u fotek bez našich značek XMP vůbec neotvírat
        add: list[xmp.Keyword] = []
        if pid in wanted:
            g, keep = wanted[pid]
            add.append((C.KEYWORD_ROOT, C.SIMILAR_KEYWORD, g))
            if not keep:
                add.append((C.KEYWORD_ROOT, C.SIMILAR_DROP_KEYWORD))
        try:
            if xmp.edit_keywords(shot.files, add, _ours) is None:
                failed.append(shot.stem)  # XMP mezitím zmizelo
            elif add:
                written += 1
            else:
                cleaned += 1
        except (OSError, ValueError, SyntaxError) as exc:  # ET.ParseError je SyntaxError
            failed.append(f"{shot.stem} ({exc})")
    return {"written": written, "cleaned": cleaned, "failed": failed}
