"""Aktualizace z GitHubu.

Z git repozitáře (vývoj): `git pull` a restart. Z instalátoru (bez .git): nejnovější instalačka
z GitHub Releases, spustí se potichu a appku po sobě znovu otevře.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

from . import __version__
from .models import MODEL_DIR

REPO = Path(__file__).resolve().parents[1]
REQUIREMENTS = ("requirements.txt", "requirements-ai.txt")
_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # pod pythonw nevyskakuje okno konzole
DATA_DIR = MODEL_DIR.parent  # nastavení, AI modely, natrénované modely, náhledy, log
RELEASES = "https://api.github.com/repos/Jester2839/fotosort/releases?per_page=20"


def _ver(tag: str) -> tuple[int, ...] | None:
    """"v1.2.0" → (1, 2, 0); jiné tagy (android-v1.0.0, sponzori-…) → None."""
    m = re.fullmatch(r"v(\d+(?:\.\d+)*)", tag)
    return tuple(map(int, m[1].split("."))) if m else None


def _latest_release() -> dict | None:
    req = urllib.request.Request(RELEASES, headers={"Accept": "application/vnd.github+json",
                                                    "User-Agent": "fotosort-updater"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        releases = json.load(resp)
    ok = [r for r in releases if not r["draft"] and not r["prerelease"] and _ver(r["tag_name"])]
    return max(ok, key=lambda r: _ver(r["tag_name"]), default=None)


def _check_release() -> dict:
    try:
        rel = _latest_release()
    except (OSError, ValueError) as exc:
        return {"available": 0, "reason": f"Aktualizace nejde zkontrolovat: {exc}"}
    if not rel or _ver(rel["tag_name"]) <= _ver("v" + __version__):
        return {"available": 0}
    # Odrážky z poznámek k vydání; u automatických bez „by @autor in https://…“.
    items = re.findall(r"^\s*[-*]\s+(.+?)\s*$", rel.get("body") or "", re.M)
    notes = [re.sub(r" by @\S+ in \S+$", "", item) for item in items]
    return {"available": 1, "version": rel["tag_name"].lstrip("v"), "changes": notes[:8]}


def _apply_release() -> dict:
    """Stáhne instalačku a spustí ji potichu. Ta appku zavře, přepíše a znovu otevře."""
    try:
        rel = _latest_release()
        asset = next(a for a in rel["assets"] if a["name"].lower().endswith(".exe"))
        path = Path(tempfile.gettempdir()) / asset["name"]
        urllib.request.urlretrieve(asset["browser_download_url"], path.with_suffix(".part"))
        os.replace(path.with_suffix(".part"), path)
        subprocess.Popen([str(path), "/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART"], close_fds=True,
                         creationflags=getattr(subprocess, "DETACHED_PROCESS", 0))
    except (OSError, ValueError, TypeError, StopIteration) as exc:
        return {"error": f"Aktualizace selhala: {exc}"}
    return {"ok": True, "installer": True}


def _git(*args: str, timeout: int = 30) -> str:
    out = subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True,
                         timeout=timeout, creationflags=_NO_WINDOW, encoding="utf-8", errors="replace")
    if out.returncode:
        raise RuntimeError(out.stderr.strip() or f"git {args[0]} selhal")
    return out.stdout.strip()


def check() -> dict:
    """{"available": počet nových commitů, "changes": [popisy]} nebo {"available": 0, "reason": "…"}."""
    if not (REPO / ".git").exists():
        return _check_release()
    try:
        _git("fetch", "--quiet")
        changes = _git("log", "--format=%s", "HEAD..@{u}").splitlines()
        dirty = [line[3:] for line in _git("status", "--porcelain", "--untracked-files=no").splitlines()]
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exc:
        return {"available": 0, "reason": f"Aktualizace nejde zkontrolovat: {exc}"}
    result = {"available": len(changes), "changes": changes[:8]}
    if changes and dirty:
        result["blocked"] = f"V kódu máš neuložené změny ({', '.join(dirty[:3])}). Nejdřív je commitni nebo zahoď."
    return result


def apply() -> dict:
    """git pull + doinstalování závislostí, když se změnily. Restart dělá GUI (u instalačky ona sama)."""
    if not (REPO / ".git").exists():
        return _apply_release()
    before = {r: (REPO / r).read_bytes() if (REPO / r).exists() else b"" for r in REQUIREMENTS}
    try:
        _git("pull", "--ff-only", "--quiet", timeout=120)
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exc:
        return {"error": f"Aktualizace selhala: {exc}"}
    for req in REQUIREMENTS:
        path = REPO / req
        if path.exists() and path.read_bytes() != before[req]:
            out = subprocess.run([python_console(), "-m", "pip", "install", "-q", "-r", str(path)],
                                 capture_output=True, text=True, creationflags=_NO_WINDOW)
            if out.returncode:
                return {"error": f"Kód je aktualizovaný, ale pip install -r {req} selhal: "
                                 f"{out.stderr.strip()[-400:]}"}
    return {"ok": True}


def python_console() -> str:
    """python.exe vedle pythonw.exe (pip pod pythonw nefunguje spolehlivě)."""
    exe = Path(sys.executable)
    alt = exe.with_name("python.exe")
    return str(alt if exe.name.lower() == "pythonw.exe" and alt.exists() else exe)


def restart() -> None:
    """Spustí novou instanci appky; stará se pak zavře sama."""
    flags = getattr(subprocess, "DETACHED_PROCESS", 0) | _NO_WINDOW
    subprocess.Popen([sys.executable, "-m", "fotosort"], cwd=REPO, creationflags=flags,
                     close_fds=True, env=os.environ.copy())


# --- odinstalace -------------------------------------------------------------------------------

def uninstaller() -> Path | None:
    """Odinstalátor Inno Setupu ({app}\\unins000.exe, kód je v {app}\\app). Git klon ho nemá."""
    if (REPO / ".git").exists():
        return None
    return next(iter(sorted(REPO.parent.glob("unins*.exe"))), None)


def _uninstall_cmd(exe: Path, data: Path | None) -> str:
    # ping = pauza, než se appka zavře (pythonw drží soubory v {app}\python i log v datech)
    steps = ["ping -n 4 127.0.0.1 >nul"]
    if data:
        steps.append(f'rmdir /s /q "{data}"')
    steps.append(f'start "" "{exe}" /SILENT')
    return f'cmd /c "{" & ".join(steps)}"'  # cmd /c "…" sundá jen krajní uvozovky, vnitřní zůstanou


def uninstall(keep_data: bool, library: Path) -> dict:
    """Po zavření appky smaže data (když keep_data=False) a spustí odinstalátor. Knihovnu fotek nikdy."""
    exe = uninstaller()
    if not exe:
        return {"error": "Tahle kopie Fotosortu není nainstalovaná instalačkou, odinstalace tu nejde."}
    if not keep_data and library.resolve().is_relative_to(DATA_DIR.resolve()):
        return {"error": f"Knihovna fotek je uvnitř {DATA_DIR}, data proto nesmažu. Nech je, nebo knihovnu přesuň."}
    try:
        subprocess.Popen(_uninstall_cmd(exe, None if keep_data else DATA_DIR), close_fds=True,
                         creationflags=_NO_WINDOW | getattr(subprocess, "DETACHED_PROCESS", 0))
    except OSError as exc:
        return {"error": f"Odinstalaci nejde spustit: {exc}"}
    return {"ok": True}
