@echo off
rem Recreates the schema and loads demo data relative to today.
rem Use "seed-db.cmd --schema" to create empty tables only.
setlocal
cd /d "%~dp0.."

set "PHP_EXE=php"
if exist "C:\xampp\php\php.exe" set "PHP_EXE=C:\xampp\php\php.exe"

set "MODE=--reset"
if /i "%~1"=="--schema" set "MODE=--schema"

"%PHP_EXE%" backend\database\seed.php %MODE%
endlocal