@echo off
setlocal
rem Instala o Vamp no Windows a partir do codigo-fonte.
rem Precisa de: Python 3.10+ (python.org, marque "Add python.exe to PATH") e internet.
rem Fluxo: cria .venv -> instala dependencias + PyInstaller -> gera o app -> copia para
rem %LOCALAPPDATA%\Vamp -> cria atalho na Area de Trabalho e no Menu Iniciar.

cd /d "%~dp0.."
set "ROOT=%CD%"
set "DEST=%LOCALAPPDATA%\Vamp"

where python >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Python nao encontrado. Instale em https://www.python.org/downloads/ e marque "Add python.exe to PATH".
  pause & exit /b 1
)

echo [1/4] Criando ambiente virtual...
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || (echo [ERRO] Falha ao criar o ambiente virtual. & pause & exit /b 1)
)

echo [2/4] Instalando dependencias e PyInstaller...
".venv\Scripts\python.exe" -m pip install --upgrade pip >nul
".venv\Scripts\python.exe" -m pip install -r requirements.txt pyinstaller || (echo [ERRO] Falha ao instalar dependencias. & pause & exit /b 1)

echo [3/4] Gerando o aplicativo (pode levar alguns minutos)...
".venv\Scripts\python.exe" -m PyInstaller "%ROOT%\engine\main.py" --name SaveGarage --noconsole --onedir --noconfirm --clean ^
  --icon "%ROOT%\assets\icon.ico" ^
  --distpath "%ROOT%\build_out\dist" --workpath "%ROOT%\build_out\work" --specpath "%ROOT%\build_out" ^
  --paths "%ROOT%\engine" ^
  --add-data "%ROOT%\vendor;vendor" --add-data "%ROOT%\ui;ui" --add-data "%ROOT%\engine\workers;engine\workers" ^
  --add-data "%ROOT%\engine\xbox_cloud\windows;xbox_cloud/windows" --add-data "%ROOT%\NOTICE;." --add-data "%ROOT%\LICENSE;." --add-data "%ROOT%\CREDITS.md;." --add-data "%ROOT%\README.md;." ^
  --hidden-import app --hidden-import money --hidden-import garlic --hidden-import savedit --hidden-import statnames ^
  --hidden-import sqlite3 --hidden-import ipaddress --hidden-import select --hidden-import uuid --hidden-import hashlib ^
  --hidden-import tempfile --hidden-import argparse --hidden-import contextlib --hidden-import stat --hidden-import zipfile ^
  --hidden-import runpy --hidden-import urllib.parse ^
  --hidden-import xbox_cloud.controller --hidden-import xbox_cloud.native_bridge --hidden-import xbox_cloud.storage --hidden-import xbox_cloud.transport ^
  --collect-all cryptography --collect-all psutil
if errorlevel 1 (echo [ERRO] O build falhou. & pause & exit /b 1)

echo [4/4] Instalando em "%DEST%" e criando atalhos...
if exist "%DEST%" rmdir /s /q "%DEST%"
xcopy "%ROOT%\build_out\dist\SaveGarage" "%DEST%\" /e /i /q /y >nul || (echo [ERRO] Falha ao copiar os arquivos. & pause & exit /b 1)
ren "%DEST%\SaveGarage.exe" Vamp.exe

rem Tambem deixa uma copia portatil (Vamp-windows.zip) na pasta do projeto, para mandar a outras pessoas.
if exist "%ROOT%\Vamp-windows.zip" del "%ROOT%\Vamp-windows.zip"
powershell -NoProfile -Command "Compress-Archive -Path '%DEST%' -DestinationPath '%ROOT%\Vamp-windows.zip'"

powershell -NoProfile -Command ^
  "$s=New-Object -ComObject WScript.Shell;" ^
  "foreach($p in @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))){" ^
  "$l=$s.CreateShortcut((Join-Path $p 'Vamp.lnk'));" ^
  "$l.TargetPath='%DEST%\Vamp.exe'; $l.WorkingDirectory='%DEST%'; $l.IconLocation='%DEST%\Vamp.exe'; $l.Save()}"

echo.
echo Pronto! Abra o "Vamp" pela Area de Trabalho ou pelo Menu Iniciar.
echo O arquivo Vamp.exe fica em "%DEST%" e uma copia portatil em "%ROOT%\Vamp-windows.zip".
pause
endlocal
