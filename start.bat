@echo off
setlocal
cd /d "%~dp0"

echo.
echo   Christmas Tree - local launcher
echo   --------------------------------
echo.

REM If a server is already running on 5173, just open the browser.
curl -s -o nul --max-time 2 http://127.0.0.1:5173/ && goto OPEN

where node >nul 2>nul
if errorlevel 1 goto NO_NODE
where npm >nul 2>nul
if errorlevel 1 goto NO_NPM
if not exist "node_modules\vite" goto NO_DEPS

echo   Starting dev server...
start "XmasTree Server - keep open" /min cmd /c "npm run dev -- --port 5173"

echo   Waiting for the server to be ready...
set /a TRIES=0
:WAIT
set /a TRIES+=1
timeout /t 1 /nobreak >nul
curl -s -o nul --max-time 2 http://127.0.0.1:5173/ && goto OPEN
if %TRIES% LSS 25 goto WAIT

echo   [ERROR] Server did not become ready. See the minimized window for details.
pause
exit /b 1

:OPEN
start "" "http://127.0.0.1:5173/"
echo   Done. The tree should now be open in your default browser.
echo   If the page is blank, open http://127.0.0.1:5173/ in Chrome or Edge,
echo   and turn off any system proxy that intercepts localhost.
echo.
echo   Keep the minimized server window open; closing it stops the site.
echo.
pause
exit /b 0

:NO_NODE
echo   [ERROR] Node.js was not found in PATH.
echo   Install Node.js from https://nodejs.org/ and run this file again.
pause
exit /b 1

:NO_NPM
echo   [ERROR] npm was not found in PATH.
pause
exit /b 1

:NO_DEPS
echo   [ERROR] Dependencies are missing. Run: npm install
pause
exit /b 1
