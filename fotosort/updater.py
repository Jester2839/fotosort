"""Aktualizace z GitHubu: appka běží přímo ze zdrojáků, takže stačí `git pull` a restart, nic se nebuilduje."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
REQUIREMENTS = ("requirements.txt", "requirements-ai.txt")
_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # pod pythonw nevyskakuje okno konzole


def _git(*args: str, timeout: int = 30) -> str:
    out = subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True,
                         timeout=timeout, creationflags=_NO_WINDOW, encoding="utf-8", errors="replace")
    if out.returncode:
        raise RuntimeError(out.stderr.strip() or f"git {args[0]} selhal")
    return out.stdout.strip()


def check() -> dict:
    """{"available": počet nových commitů, "changes": [popisy]} nebo {"available": 0, "reason": "…"}."""
    if not (REPO / ".git").exists():
        return {"available": 0, "reason": "Appka neběží z git repozitáře."}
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
    """git pull + doinstalování závislostí, když se změnily. Restart dělá GUI."""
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
