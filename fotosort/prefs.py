"""Nastavení z průvodce prvním spuštěním a obrazovky Nastavení: %LOCALAPPDATA%\\fotosort\\nastaveni.json."""

from __future__ import annotations

import json
import os

from .models import MODEL_DIR

PATH = MODEL_DIR.parent / "nastaveni.json"
DEFAULTS = {"root": "", "by_year": True, "setup_done": False}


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
