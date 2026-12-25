; Instalačka Fotosortu (Inno Setup 6). Sestavuje ji installer\build.ps1, verzi dodá /DAppVersion=.
; Instaluje se do profilu uživatele bez admin práv: appka pak sama doinstaluje AI knihovny
; a aktualizace přepíše soubory bez dotazu na správce.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

[Setup]
AppId={{A3BC7299-9B7A-44B5-B277-A49F47DA380A}
AppName=Fotosort
AppVersion={#AppVersion}
AppVerName=Fotosort {#AppVersion}
AppPublisher=Jester2839
AppPublisherURL=https://github.com/Jester2839/fotosort
AppSupportURL=https://github.com/Jester2839/fotosort/issues
AppUpdatesURL=https://github.com/Jester2839/fotosort/releases
DefaultDirName={localappdata}\Programs\Fotosort
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\build
OutputBaseFilename=Fotosort-Setup-{#AppVersion}
SetupIconFile=..\fotosort\gui\fotosort.ico
UninstallDisplayIcon={app}\app\fotosort\gui\fotosort.ico
UninstallDisplayName=Fotosort
; Po instalaci pošle Průzkumníku SHCNE_ASSOCCHANGED: bez toho drží v mezipaměti starou ikonu ze stejné cesty.
ChangesAssociations=yes
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "cs"; MessagesFile: "compiler:Languages\Czech.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[Types]
Name: "full"; Description: "Úplná (doporučeno)"
Name: "compact"; Description: "Jen aplikace, AI doinstaluji později"
Name: "custom"; Description: "Vlastní"; Flags: iscustom

[Components]
Name: "main"; Description: "Fotosort: import, technické třídění, knihovna"; Types: full compact custom; Flags: fixed
Name: "ai"; Description: "AI hodnocení fotek (stáhne se: ~0,3 GB, s kartou NVIDIA ~2,5 GB, + model 0,9 GB)"; Types: full
Name: "eyes"; Description: "Zavřené oči (stáhne se: ~0,1 GB)"; Types: full

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; Starý kód pryč, ať po aktualizaci nezůstanou smazané moduly. Python a AI knihovny zůstávají.
Type: filesandordirs; Name: "{app}\app"

[Files]
Source: "..\build\dist\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Components: main

[Icons]
Name: "{autoprograms}\Fotosort"; Filename: "{app}\python\pythonw.exe"; Parameters: "-m fotosort"; WorkingDir: "{app}\app"; IconFilename: "{app}\app\fotosort\gui\fotosort.ico"; AppUserModelID: "Fotosort"; Comment: "Import a třídění fotek"
Name: "{autodesktop}\Fotosort"; Filename: "{app}\python\pythonw.exe"; Parameters: "-m fotosort"; WorkingDir: "{app}\app"; IconFilename: "{app}\app\fotosort\gui\fotosort.ico"; AppUserModelID: "Fotosort"; Comment: "Import a třídění fotek"; Tasks: desktopicon

[Run]
; AI knihovny a modely: okno konzole ukazuje průběh pipu. Když selže (offline), nabídne je znovu appka.
Filename: "{app}\python\python.exe"; Parameters: "-m fotosort ai --pauza {code:AiArgs}"; WorkingDir: "{app}\app"; StatusMsg: "Stahuji AI knihovny a modely, může to trvat i desítky minut…"; Check: AiSelected
Filename: "{app}\python\pythonw.exe"; Parameters: "-m fotosort"; WorkingDir: "{app}\app"; Description: "{cm:LaunchProgram,Fotosort}"; Flags: postinstall nowait skipifsilent
; Tichá aktualizace z appky: po instalaci ji znovu otevřít.
Filename: "{app}\python\pythonw.exe"; Parameters: "-m fotosort"; WorkingDir: "{app}\app"; Flags: nowait; Check: WizardSilent

[UninstallDelete]
; pip do pythonu doinstaloval AI knihovny, o kterých odinstalace neví. Fotky, nastavení a modely
; v %LOCALAPPDATA%\fotosort zůstávají.
Type: filesandordirs; Name: "{app}\python"
Type: filesandordirs; Name: "{app}\app"

[Code]
function AiArgs(Param: String): String;
begin
  Result := '';
  if WizardIsComponentSelected('ai') then Result := Result + ' aesthetic';
  if WizardIsComponentSelected('eyes') then Result := Result + ' eyes';
end;

function AiSelected: Boolean;
begin
  // Při tiché aktualizaci se nestahuje: knihovny už jsou, chybějící nabídne appka.
  Result := (not WizardSilent) and (WizardIsComponentSelected('ai') or WizardIsComponentSelected('eyes'));
end;

// Starší Fotosort spouštěný z jiné složky (git klon + "python -m fotosort zastupce"): zástupce má stejné
// jméno, instalačka ho přepíše na sebe. Na stránce před instalací to řekne, ať není dojem dvou instalací.
var
  OldDir: String;

function ShortcutDir(Path: String): String;
var
  Shell, Lnk: Variant;
begin
  Result := '';
  if not FileExists(Path) then Exit;
  try
    Shell := CreateOleObject('WScript.Shell');
    Lnk := Shell.CreateShortcut(Path);
    Result := RemoveBackslashUnlessRoot(Lnk.WorkingDirectory);
  except
    Result := '';
  end;
end;

function InitializeSetup: Boolean;
begin
  OldDir := ShortcutDir(ExpandConstant('{userdesktop}\Fotosort.lnk'));
  if OldDir = '' then OldDir := ShortcutDir(ExpandConstant('{userprograms}\Fotosort.lnk'));
  Result := True;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo,
  MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
var
  S: String;
begin
  S := '';
  if (OldDir <> '') and (CompareText(OldDir, ExpandConstant('{app}\app')) <> 0) then
    S := 'Starší Fotosort:' + NewLine
      + Space + 'Zástupce teď spouští Fotosort ze složky ' + OldDir + '.' + NewLine
      + Space + 'Nahradím ho touto instalací. Nastavení, knihovna a stažené AI modely zůstanou,' + NewLine
      + Space + 'průvodce prvním spuštěním se proto znovu neukáže (pustíš ho v Nastavení).' + NewLine
      + Space + 'Starou složku pak můžeš smazat.' + NewLine + NewLine;
  if MemoDirInfo <> '' then S := S + MemoDirInfo + NewLine + NewLine;
  if MemoTypeInfo <> '' then S := S + MemoTypeInfo + NewLine + NewLine;
  if MemoComponentsInfo <> '' then S := S + MemoComponentsInfo + NewLine + NewLine;
  if MemoTasksInfo <> '' then S := S + MemoTasksInfo + NewLine + NewLine;
  Result := S;
end;
