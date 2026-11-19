@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is missing. Install Node.js 24 or newer, then try again.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Dependencies are missing. Run npm.cmd install and npm.cmd run setup first.
  pause
  exit /b 1
)

echo Starting SmartEdu frontend and API...
echo Website: http://127.0.0.1:5173/
echo Keep this window open while testing. Press Ctrl+C to stop.
echo If SmartEdu is already running, use the existing website instead.
echo.
call npm.cmd run dev
if errorlevel 1 (
  echo.
  echo SmartEdu stopped with an error. Read the error above.
  echo Check whether ports 5173 or 3001 are already in use.
  pause
)
endlocal
