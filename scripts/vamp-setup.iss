; Instalador do Vamp (Inno Setup). Usado pelo workflow .github/workflows/build-vamp-exe.yml.
; Instala so para o seu usuario do Windows (sem precisar de administrador).
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
; AppId fixo: cada versao nova se instala por cima da anterior, no mesmo lugar.
AppId={{B8F1A2C4-5D6E-4F70-9A1B-3C2D4E5F6A7B}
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
CloseApplications=yes
RestartApplications=no

[Tasks]
Name: "desktopicon"; Description: "Criar um atalho na Area de Trabalho"; Flags: checkedonce

[Files]
Source: "..\build_out\dist\SaveGarage\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion createallsubdirs

[Icons]
Name: "{autoprograms}\Vamp"; Filename: "{app}\Vamp.exe"
Name: "{autodesktop}\Vamp"; Filename: "{app}\Vamp.exe"; Tasks: desktopicon

[Run]
; instalacao normal: oferece abrir o Vamp no fim
Filename: "{app}\Vamp.exe"; Description: "Abrir o Vamp agora"; Flags: nowait postinstall skipifsilent
; atualizacao feita de dentro do app (/SILENT): reabre o Vamp sem abrir outra janela, a que esta aberta se reconecta
Filename: "{app}\Vamp.exe"; Parameters: "--no-browser"; Flags: nowait; Check: WizardSilent
