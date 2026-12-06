@echo off
REM FITSCREEN - starts the server (admin panel + TV player) on http://localhost:3000
title FITSCREEN server
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages, first time only...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)

if not exist .env.local (
  call npm run setup
)

if not exist .next\BUILD_ID (
  echo Building the app, first time only...
  call npm run build
  if errorlevel 1 ( pause & exit /b 1 )
)

echo.
echo  FITSCREEN is running.  Admin: http://localhost:3000    TV player: http://localhost:3000/player
echo  Keep this window open. Close it to stop the server.
echo.
call npm run start
pause
