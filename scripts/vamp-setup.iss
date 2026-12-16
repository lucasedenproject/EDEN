; Instalador do Vamp (Inno Setup). Usado pelo workflow .github/workflows/build-vamp-exe.yml.
; Instala so para o seu usuario do Windows (sem precisar de administrador).
;
; A CARA E DO VAMP: fundo preto com o V cromado nas duas imagens do assistente (assets/wizard-image.bmp
; e assets/wizard-small.bmp), o icone da marca no executavel, tudo em portugues e sem marca de terceiros.
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
; AppId fixo: cada versao nova se instala por cima da anterior, no mesmo lugar.
AppId={{B8F1A2C4-5D6E-4F70-9A1B-3C2D4E5F6A7B}
AppName=Vamp
AppVersion={#AppVersion}
AppVerName=Vamp {#AppVersion}
AppPublisher=Vamp
AppPublisherURL=https://vampshop.base44.app
AppSupportURL=https://vampshop.base44.app
AppUpdatesURL=https://github.com/lucasedenproject/EDEN/releases
AppComments=O editor do seu save, no seu computador.
DefaultDirName={localappdata}\Vamp
DefaultGroupName=Vamp
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\build_out\installer
OutputBaseFilename=Vamp-Setup
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\Vamp.exe
UninstallDisplayName=Vamp
Compression=lzma2
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
; O assistente com a marca: a lateral preta com a logo e a logo pequena no alto.
WizardImageFile=..\assets\wizard-image.bmp
WizardSmallImageFile=..\assets\wizard-small.bmp
WizardImageStretch=no
; FECHA O VAMP SOZINHO. Sem isso o instalador nao consegue trocar o Vamp.exe com o app aberto e a
; versao nova nunca entrava (14 Dec 2026). A atualizacao feita de dentro do app tambem fecha o
; processo antes, em engine/updater.py.
CloseApplications=force
CloseApplicationsFilter=Vamp.exe
RestartApplications=no
SetupLogging=yes
VersionInfoVersion={#AppVersion}
VersionInfoCompany=Vamp
VersionInfoDescription=Instalador do Vamp
VersionInfoProductName=Vamp
VersionInfoOriginalFileName=Vamp-Setup.exe
VersionInfoCopyright=Vamp

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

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
