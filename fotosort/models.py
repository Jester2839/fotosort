"""Stažení modelů při prvním použití do %LOCALAPPDATA%\\fotosort\\models."""

from __future__ import annotations

import functools
import importlib.util
import os
import re
import shutil
import subprocess
import sys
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
# Knihovny se instalují zvlášť (instalátor je bez nich malý): pip balíčky a velikost stažení.
LIBS = {"aesthetic": ["open_clip_torch>=2.24"], "eyes": ["mediapipe>=0.10"]}
LIBS_SIZE = {"aesthetic": {"gpu": "2,5 GB", "cpu": "0,3 GB"}, "eyes": "0,1 GB"}
# Torch pro NVIDIA: nejnovější sestavení, které ovladač zvládne (verze CUDA z nvidia-smi), jinak CPU.
# shortcut: seznam podle PyTorch 2.x (12/2026); až PyTorch přidá/zruší CUDA verzi, uprav ho.
TORCH_INDEX = "https://download.pytorch.org/whl/"
TORCH_CUDA = [((13, 0), "cu130"), ((12, 8), "cu128"), ((12, 6), "cu126")]
DOWNLOAD = {"running": False, "current": "", "error": ""}


def _hf_cached(repo: str) -> bool:
    hub = os.environ.get("HF_HUB_CACHE") or Path(os.environ.get("HF_HOME") or Path.home() / ".cache" / "huggingface") / "hub"
    snaps = Path(hub) / f"models--{repo.replace('/', '--')}" / "snapshots"
    return snaps.is_dir() and any(f.is_file() for f in snaps.rglob("*"))


@functools.cache
def nvidia_cuda() -> tuple[int, int] | None:
    """Verze CUDA, kterou umí ovladač NVIDIA (z nvidia-smi), nebo None bez karty NVIDIA."""
    exe = shutil.which("nvidia-smi")
    if not exe:
        return None
    try:
        out = subprocess.run([exe], capture_output=True, text=True, timeout=20,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
    except (OSError, subprocess.TimeoutExpired):
        return None
    m = re.search(r"CUDA Version:\s*(\d+)\.(\d+)", out)
    return (int(m[1]), int(m[2])) if m else None


def _pip(args: list[str], quiet: bool) -> None:
    from .updater import python_console
    cmd = [python_console(), "-m", "pip", "install", "--no-warn-script-location", *(["-q"] if quiet else []), *args]
    out = subprocess.run(cmd, capture_output=quiet, text=True,
                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if quiet else 0)
    if out.returncode:
        raise RuntimeError(f"pip install {' '.join(args)} selhal: {(out.stderr or '').strip()[-400:]}")


def install_libs(ids: list[str], quiet: bool = True, cpu: bool = False) -> None:
    """pip install knihoven pro komponenty; torch podle karty (CUDA pro NVIDIA, jinak CPU)."""
    todo = [k for k in ids if not _installed(k)]
    if "aesthetic" in todo and importlib.util.find_spec("torch") is None:
        cuda = None if cpu else nvidia_cuda()
        builds = [tag for ver, tag in TORCH_CUDA if cuda and ver <= cuda] + ["cpu"]
        for i, tag in enumerate(builds):
            print(f"Instaluji PyTorch ({'NVIDIA ' + tag if tag != 'cpu' else 'procesor'})…", flush=True)
            try:
                _pip(["torch", "torchvision", "--index-url", TORCH_INDEX + tag], quiet)
                break
            except RuntimeError:
                if i == len(builds) - 1:
                    raise
    for k in todo:
        print(f"Instaluji knihovny: {COMPONENTS[k][0]}…", flush=True)
        _pip(LIBS[k], quiet)
    importlib.invalidate_caches()


def _installed(k: str) -> bool:
    return all(importlib.util.find_spec(m) for m in COMPONENTS[k][3])


def components() -> list[dict]:
    gpu = "gpu" if nvidia_cuda() else "cpu"
    ready = {"aesthetic": (MODEL_DIR / AESTHETIC_MLP[0]).exists() and _hf_cached(CLIP_HF),
             "eyes": (MODEL_DIR / FACE_LANDMARKER[0]).exists()}
    return [{"id": k, "name": name, "desc": desc, "size": size, "ready": ready[k], "installed": _installed(k),
             "libs_size": LIBS_SIZE[k][gpu] if isinstance(LIBS_SIZE[k], dict) else LIBS_SIZE[k]}
            for k, (name, desc, size, _mods) in COMPONENTS.items()]


def _download(ids: list[str], quiet: bool = True) -> None:
    try:
        for k in ids:
            DOWNLOAD["current"] = k
            install_libs([k], quiet)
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
    todo = [c["id"] for c in components() if c["id"] in ids and not c["ready"]]
    DOWNLOAD.update(running=bool(todo), current="", error="")
    if todo:
        threading.Thread(target=_download, args=(todo,), daemon=True).start()
    return {"running": bool(todo)}
