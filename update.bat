@echo off
REM FITSCREEN - downloads the newest version from GitHub (keeps your videos, login and TV pairing).
title FITSCREEN update
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it once with:   winget install --id Git.Git -e
  echo Then close this window and run update.bat again.
  pause
  exit /b 1
)
if not exist .git (
  echo This folder was downloaded as ZIP, so it cannot update itself.
  echo Download it once with git instead - see README, section "Update".
  pause
  exit /b 1
)

echo Stop start-server.bat first (close its window), then press any key.
pause >nul

git pull
if errorlevel 1 ( pause & exit /b 1 )
if exist .next rmdir /s /q .next
call npm install
echo.
echo Updated. Now start start-server.bat again (it rebuilds the app the first time).
pause
