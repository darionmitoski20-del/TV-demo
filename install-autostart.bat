@echo off
REM FITSCREEN - start everything automatically when you log in to Windows.
REM To undo: delete "FITSCREEN.bat" from the Startup folder (Win+R, type  shell:startup ).
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
> "%STARTUP%\FITSCREEN.bat" echo @echo off
>> "%STARTUP%\FITSCREEN.bat" echo start "" /min "%~dp0start-all.bat"
echo FITSCREEN will now start automatically when you log in to Windows.
echo (After a restart you only need to click Cast again in Chrome.)
pause
