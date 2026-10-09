@echo off
REM DocSnap - Windows launcher. Double-click it to start DocSnap and open it in your browser.
REM It needs Node.js 20 or newer, and offers to install it if it is missing.
REM Keep the window open while you use DocSnap; close it to stop.
REM Another port:  start.bat 3000
setlocal
cd /d "%~dp0"
title DocSnap

set "PORT=8757"
if not "%~1"=="" set "PORT=%~1"

echo === DocSnap ===
echo.

REM ---- 1. Node.js ---------------------------------------------------------
REM Also look where the Node.js installer puts it, in case PATH has not caught up yet.
where node >nul 2>&1
if not errorlevel 1 goto check_version
if not exist "%ProgramFiles%\nodejs\node.exe" goto no_node
set "PATH=%ProgramFiles%\nodejs;%PATH%"

:check_version
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto old_node
goto run

:no_node
echo DocSnap needs Node.js, a free program that runs DocSnap's small local server.
echo.
where winget >nul 2>&1
if errorlevel 1 goto manual_node
choice /c YN /m "Install Node.js now"
if errorlevel 2 goto manual_node
echo.
winget install -e --id OpenJS.NodeJS.LTS
if not exist "%ProgramFiles%\nodejs\node.exe" goto installed_elsewhere
set "PATH=%ProgramFiles%\nodejs;%PATH%"
echo.
goto check_version

:installed_elsewhere
echo.
echo If Node.js was installed, close this window and double-click start.bat again.
pause
exit /b 1

:old_node
for /f "delims=" %%v in ('node -v') do set "NODE_VERSION=%%v"
echo This computer has Node.js %NODE_VERSION%, but DocSnap needs version 20 or newer.
echo.
:manual_node
echo Download Node.js from https://nodejs.org (choose the LTS version), install it,
echo then double-click start.bat again.
start "" https://nodejs.org/
echo.
pause
exit /b 1

REM ---- 2. DocSnap ----------------------------------------------------------
:run
echo DocSnap opens in your browser in a moment.
echo Keep this window open while you use it. Close it to stop DocSnap.
echo.
node tools\serve.mjs %PORT% --open
REM The server only returns by itself when it could not start (code 1), or when DocSnap was
REM already running and that copy was opened instead (code 0).
if errorlevel 1 goto failed
echo This window closes by itself.
timeout /t 5 >nul 2>&1
exit /b 0

:failed
echo.
echo DocSnap could not start. See the message above.
pause
exit /b 1
