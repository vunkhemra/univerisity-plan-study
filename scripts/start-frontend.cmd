@echo off
rem Starts the Vite dev server on http://127.0.0.1:5173 (proxies /api to :8001)
setlocal
cd /d "%~dp0..\frontend"

if not exist node_modules (
  echo [start-frontend] Installing npm dependencies...
  call npm install --no-audit --no-fund
  if errorlevel 1 exit /b 1
)

echo [start-frontend] University Hub -^> http://127.0.0.1:5173  (Ctrl+C stops it^)
call npm run dev
endlocal