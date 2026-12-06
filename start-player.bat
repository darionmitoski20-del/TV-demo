@echo off
REM FITSCREEN - opens the TV player in its own Chrome window (sound allowed without a click).
REM Then: Chrome menu (three dots) > Cast... > choose your Vizio TV > Sources: Cast tab.
cd /d "%~dp0"

echo Waiting for the FITSCREEN server...
:wait
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://localhost:3000/player -TimeoutSec 3 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  timeout /t 3 /nobreak >nul
  goto wait
)

set "CHROME="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined CHROME (
  echo Google Chrome was not found. Install Chrome, or open http://localhost:3000/player yourself.
  pause
  exit /b 1
)

start "" "%CHROME%" --user-data-dir="%LocalAppData%\FitscreenPlayer" --app=http://localhost:3000/player --start-maximized --autoplay-policy=no-user-gesture-required --disable-session-crashed-bubble --no-first-run
