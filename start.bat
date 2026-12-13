@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo ต้องติดตั้ง Node.js ก่อน แล้วเปิดไฟล์นี้อีกครั้ง
  pause
  exit /b 1
)
if not exist node_modules (
  call npm install
)
node server.js
pause
