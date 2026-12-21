# Sestaví instalačku Fotosortu: přibalený Python + základní knihovny + kód, pak Inno Setup.
# AI knihovny (torch, open_clip, mediapipe) se nepřibalují, stáhnou se při instalaci nebo z appky.
#
#   installer\build.ps1                      # Python, ze kterého se skript spouští (3.12, x64)
#   installer\build.ps1 -Python C:\Python312
#
# Výstup: build\Fotosort-Setup-<verze>.exe
param(
    [string]$Python = (& python -c "import sys; print(sys.base_prefix)"),
    [string]$Version = (& python -c "import sys; sys.path.insert(0, '.'); import fotosort; print(fotosort.__version__)")
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot)

$dist = "build\dist"
if (Test-Path build) { Remove-Item build -Recurse -Force }
New-Item -ItemType Directory $dist | Out-Null

# Windows Python je přenositelný: zkopírovaná složka běží odkudkoli, pip v ní funguje.
Write-Host "Python z $Python"
Copy-Item $Python "$dist\python" -Recurse
foreach ($junk in "Lib\test", "Lib\idlelib", "Lib\turtledemo", "Lib\tkinter", "tcl", "Doc", "include", "libs", "Scripts") {
    if (Test-Path "$dist\python\$junk") { Remove-Item "$dist\python\$junk" -Recurse -Force }
}
& "$dist\python\python.exe" -m pip install --no-warn-script-location --disable-pip-version-check -q -r requirements.txt
if ($LASTEXITCODE) { throw "pip install selhal" }

New-Item -ItemType Directory "$dist\app" | Out-Null
Copy-Item fotosort "$dist\app\fotosort" -Recurse
Get-ChildItem $dist -Recurse -Directory -Filter __pycache__ | Remove-Item -Recurse -Force
Remove-Item "$dist\app\fotosort\pytest.ini", "$dist\app\fotosort\requirements-ai.txt" -ErrorAction SilentlyContinue

# Kontrola, že přibalený Python appku opravdu načte (bez okna).
& "$dist\python\python.exe" -c "import sys; sys.path.insert(0, r'$dist\app'); import fotosort.cli, fotosort.gui.app, webview, rawpy; print('OK', fotosort.__version__)"
if ($LASTEXITCODE) { throw "Přibalený Python appku nenačte" }

$iscc = Get-ChildItem "C:\Program Files*\Inno Setup*\ISCC.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $iscc) {
    choco install innosetup -y --no-progress | Out-Null
    $iscc = Get-ChildItem "C:\Program Files*\Inno Setup*\ISCC.exe" | Select-Object -First 1
}
& $iscc.FullName "/DAppVersion=$Version" installer\fotosort.iss
if ($LASTEXITCODE) { throw "Inno Setup selhal" }
Get-ChildItem build\Fotosort-Setup-*.exe
