@echo off
rem Double-click to start Thuwi. Pass flags through, e.g.  start.cmd -Stop
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" %*
if errorlevel 1 pause
