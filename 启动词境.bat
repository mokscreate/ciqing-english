@echo off
cd /d "%~dp0"
echo Building, please wait...
call npm run build
if errorlevel 1 goto end
start "" /b cmd /c "ping -n 6 127.0.0.1 >nul & start http://localhost:3217/studio"
echo Keep this window open while using the site.
call npm run start -- -p 3217
:end
pause
