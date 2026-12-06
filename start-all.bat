@echo off
REM FITSCREEN - starts everything: server, internet tunnel and the TV player window.
cd /d "%~dp0"
start "FITSCREEN server" /min cmd /c "%~dp0start-server.bat"
start "FITSCREEN tunnel" cmd /c "%~dp0start-tunnel.bat"
call "%~dp0start-player.bat"
