"""Stažení modelů při prvním použití do %LOCALAPPDATA%\\fotosort\\models."""

from __future__ import annotations

import os
import urllib.request
from pathlib import Path

MODEL_DIR = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".cache") / "fotosort" / "models"

FACE_LANDMARKER = (
    "face_landmarker.task",
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
)
AESTHETIC_MLP = (
    "laion_aesthetic_l14.pth",
    "https://github.com/christophschuhmann/improved-aesthetic-predictor/raw/main/sac%2Blogos%2Bava1-l14-linearMSE.pth",
)


def ensure(model: tuple[str, str]) -> Path:
    name, url = model
    path = MODEL_DIR / name
    if path.exists():
        return path
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Stahuji model {name} (jen poprvé)…")
    tmp = path.with_suffix(path.suffix + ".part")
    urllib.request.urlretrieve(url, tmp)
    os.replace(tmp, path)
    return path


# --- Stažení AI modelů dopředu (průvodce prvním spuštěním, Nastavení) ---
# Bez toho se stáhnou při prvním třídění; tady jde jen o to, aby první třídění nečekalo.
CLIP_HF = "timm/vit_large_patch14_clip_224.openai"  # open_clip ViT-L-14 openai (ai.MODEL_NAME)
COMPONENTS = {
    "aesthetic": ("Hodnocení fotek (CLIP + LAION)", "Řadí fotky od nejlepších a umí klíčová slova podle obsahu. "
                  "Bez něj jen ostrost, série a expozice.", "0,9 GB", ("torch", "open_clip")),
    "eyes": ("Zavřené oči", "Pozná mrknutí u portrétů a skupinovek.", "4 MB", ("mediapipe",)),
}
DOWNLOAD = {"running": False, "current": "", "error": ""}


def _hf_cached(repo: str) -> bool:
    hub = os.environ.get("HF_HUB_CACHE") or Path(os.environ.get("HF_HOME") or Path.home() / ".cache" / "huggingface") / "hub"
    snaps = Path(hub) / f"models--{repo.replace('/', '--')}" / "snapshots"
    return snaps.is_dir() and any(f.is_file() for f in snaps.rglob("*"))


def components() -> list[dict]:
    import importlib.util
    ready = {"aesthetic": (MODEL_DIR / AESTHETIC_MLP[0]).exists() and _hf_cached(CLIP_HF),
             "eyes": (MODEL_DIR / FACE_LANDMARKER[0]).exists()}
    return [{"id": k, "name": name, "desc": desc, "size": size, "ready": ready[k],
             "installed": all(importlib.util.find_spec(m) for m in mods)}
            for k, (name, desc, size, mods) in COMPONENTS.items()]


def _download(ids: list[str]) -> None:
    try:
        for k in ids:
            DOWNLOAD["current"] = k
            if k == "eyes":
                ensure(FACE_LANDMARKER)
            elif k == "aesthetic":
                ensure(AESTHETIC_MLP)
                import open_clip
                open_clip.download_pretrained(open_clip.get_pretrained_cfg("ViT-L-14", "openai"))
    except Exception as exc:  # síť, místo na disku: ukáže se v průvodci a v Nastavení
        DOWNLOAD["error"] = f"{type(exc).__name__}: {exc}"
    finally:
        DOWNLOAD.update(running=False, current="")


def start_download(ids: list[str]) -> dict:
    import threading
    if DOWNLOAD["running"]:
        return {"running": True}
    todo = [c["id"] for c in components() if c["id"] in ids and c["installed"] and not c["ready"]]
    DOWNLOAD.update(running=bool(todo), current="", error="")
    if todo:
        threading.Thread(target=_download, args=(todo,), daemon=True).start()
    return {"running": bool(todo)}
