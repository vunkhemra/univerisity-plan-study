@echo off
rem Starts the project-local PostgreSQL cluster in .pgdata on port 5433.
setlocal
set "ROOT=%~dp0.."
set "PGDATA=%ROOT%\.pgdata"
set "PGPORT=5433"

if not exist "%PGDATA%\PG_VERSION" (
  echo [start-postgres] No local cluster found at "%PGDATA%".
  echo [start-postgres] Create one first with:
  echo     initdb -D "%PGDATA%" -U postgres --auth=scram-sha-256 --encoding=UTF8
  echo [start-postgres] then set the postgres password and create the university_hub database.
  exit /b 1
)

set "PGCTL="
for %%D in ("C:\Program Files\PostgreSQL\18\bin" "C:\Program Files\PostgreSQL\17\bin" "C:\Program Files\PostgreSQL\16\bin" "C:\Program Files\PostgreSQL\15\bin" "C:\Program Files\PostgreSQL\14\bin") do (
  if exist "%%~D\pg_ctl.exe" if not defined PGCTL set "PGCTL=%%~D\pg_ctl.exe"
)
if not defined PGCTL for /f "delims=" %%P in ('where pg_ctl 2^>nul') do if not defined PGCTL set "PGCTL=%%P"
if not defined PGCTL (
  echo [start-postgres] pg_ctl.exe not found. Add PostgreSQL's bin folder to PATH or edit this script.
  exit /b 1
)

"%PGCTL%" status -D "%PGDATA%" >nul 2>&1
if %errorlevel%==0 (
  echo [start-postgres] Cluster is already running on port %PGPORT%.
  exit /b 0
)

echo [start-postgres] Starting PostgreSQL on port %PGPORT%...
"%PGCTL%" -D "%PGDATA%" -l "%PGDATA%\server.log" -o "-p %PGPORT%" -w start
if errorlevel 1 (
  echo [start-postgres] Failed to start. See "%PGDATA%\server.log".
  exit /b 1
)
echo [start-postgres] Ready: 127.0.0.1:%PGPORT%
endlocal