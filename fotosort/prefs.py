"""Nastavení z průvodce prvním spuštěním a obrazovky Nastavení: %LOCALAPPDATA%\\fotosort\\nastaveni.json."""

from __future__ import annotations

import json
import os
from pathlib import Path

from . import config as C
from .models import MODEL_DIR

PATH = MODEL_DIR.parent / "nastaveni.json"
# done: akce ručně označené jako hotové; lr_catalog: "" = výchozí katalog Lightroomu (config.py)
DEFAULTS = {"root": "", "by_year": True, "setup_done": False, "done": [], "lr_catalog": ""}


def load() -> dict:
    try:
        return {**DEFAULTS, **json.loads(PATH.read_text(encoding="utf-8"))}
    except (OSError, ValueError):
        return dict(DEFAULTS)


def save(**changes) -> dict:
    data = {**load(), **{k: v for k, v in changes.items() if k in DEFAULTS}}
    PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, PATH)
    return data


def lr_catalog():
    """Katalog Lightroomu z Nastavení, jinak výchozí umístění (Path, nebo None = jen XMP)."""
    picked = load()["lr_catalog"]
    return Path(picked) if picked else C.LIGHTROOM_CATALOG


def _key(path: str) -> str:
    return os.path.normcase(os.path.normpath(path))  # Windows: velikost písmen ani lomítka nerozhodují


def done_set() -> set[str]:
    return {_key(p) for p in load()["done"]}


def set_done(paths: list[str], done: bool) -> set[str]:
    """Ručně hotové akce (např. roztříděné před Fotosortem). Jen v nastavení, složky ani fotky se nemění."""
    keys = {_key(p) for p in paths}
    kept = [p for p in load()["done"] if _key(p) not in keys]
    save(done=kept + list(paths) if done else kept)
    return done_set()


def is_done(path: str, done: set[str]) -> bool:
    return _key(path) in done
