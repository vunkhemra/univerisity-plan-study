@echo off
rem Starts the PHP REST API on http://127.0.0.1:8001
setlocal
cd /d "%~dp0.."

set "PHP_EXE=php"
if exist "C:\xampp\php\php.exe" set "PHP_EXE=C:\xampp\php\php.exe"

echo [start-api] University Hub API -^> http://127.0.0.1:8001  (Ctrl+C stops it^)
"%PHP_EXE%" -S 127.0.0.1:8001 backend\index.php
endlocal