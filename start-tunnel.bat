@echo off
REM FITSCREEN - makes the admin panel reachable from anywhere through Cloudflare Tunnel.
REM Look for the line with  https://....trycloudflare.com  below - that is your admin address.
title FITSCREEN tunnel
cd /d "%~dp0"

where cloudflared >nul 2>nul
if errorlevel 1 (
  echo cloudflared is not installed.
  echo Install it once with:   winget install --id Cloudflare.cloudflared
  echo Then close this window and run start-tunnel.bat again.
  pause
  exit /b 1
)

echo Starting tunnel... wait for the https://....trycloudflare.com address.
cloudflared tunnel --url http://localhost:3000
pause
