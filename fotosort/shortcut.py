"""Zástupce na ploše a ve Startu: spustí appku přes pythonw (bez okna konzole)."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from .updater import REPO

ICON = Path(__file__).parent / "gui" / "fotosort.ico"

# Hodnoty jdou přes proměnné prostředí, ať cesty s mezerami/uvozovkami nerozbijí příkaz.
_PS = """
$sh = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $s = $sh.CreateShortcut((Join-Path $dir 'Fotosort.lnk'))
  $s.TargetPath = $env:FS_TARGET
  $s.Arguments = '-m fotosort'
  $s.WorkingDirectory = $env:FS_DIR
  $s.IconLocation = $env:FS_ICON
  $s.Description = $env:FS_DESC
  $s.Save()
  Write-Output (Join-Path $dir 'Fotosort.lnk')
}
"""


def pythonw() -> str:
    exe = Path(sys.executable)
    alt = exe.with_name("pythonw.exe")
    return str(alt if alt.exists() else exe)


def create() -> list[str]:
    """Vytvoří (nebo přepíše) Fotosort.lnk na ploše a ve Startu. Vrací cesty."""
    if os.name != "nt":
        raise RuntimeError("Zástupce umím vytvořit jen ve Windows.")
    env = {**os.environ, "FS_TARGET": pythonw(), "FS_DIR": str(REPO), "FS_ICON": str(ICON),
           "FS_DESC": "Import a třídění fotek"}
    out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", _PS],
                         capture_output=True, text=True, env=env, timeout=60)
    if out.returncode:
        raise RuntimeError(out.stderr.strip() or "PowerShell selhal")
    return [line.strip() for line in out.stdout.splitlines() if line.strip()]
