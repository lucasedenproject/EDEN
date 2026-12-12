; Instalador do Vamp (Inno Setup). Usado pelo workflow .github/workflows/build-vamp-exe.yml.
; Instala so para o seu usuario do Windows (sem precisar de administrador).
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppName=Vamp
AppVersion={#AppVersion}
AppPublisher=Vamp
DefaultDirName={localappdata}\Vamp
DefaultGroupName=Vamp
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\build_out\installer
OutputBaseFilename=Vamp-Setup
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\Vamp.exe
Compression=lzma2
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Criar um atalho na Area de Trabalho"; Flags: checkedonce

[Files]
Source: "..\build_out\dist\SaveGarage\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion createallsubdirs

[Icons]
Name: "{autoprograms}\Vamp"; Filename: "{app}\Vamp.exe"
Name: "{autodesktop}\Vamp"; Filename: "{app}\Vamp.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Vamp.exe"; Description: "Abrir o Vamp agora"; Flags: nowait postinstall skipifsilent
