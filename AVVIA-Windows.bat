@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Manca Node.js. Scaricalo da https://nodejs.org , installalo e riapri questo file.
  pause
  exit /b
)
node server.js --apri
pause
