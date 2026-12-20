@echo off
rem Runs the end-to-end API smoke test against the running API.
rem This test MUTATES data - reseed afterwards with scripts\seed-db.cmd
setlocal
cd /d "%~dp0.."

node backend\tests\api_smoke.mjs http://127.0.0.1:8001
endlocal