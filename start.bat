@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Goyfield.moe (Local)

echo ==========================================
echo      Launch Goyfield.moe locally
echo ==========================================
echo.

echo [0/3] Checking Node.js version...
node -e "const [a,b]=process.versions.node.split('.').map(Number);if(a<20||(a===20&&b<19)||(a===22&&b<12))process.exit(1)" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or version is too old!
    echo Goyfield.moe requires Node.js 20.19+ or 22.12+.
    echo Please go to https://nodejs.org/ and install the latest LTS version.
    echo.
    pause
    exit /b 1
)

echo [1/3] Checking modules...
cd goyfield-backend
if not exist node_modules (
    call npm install --quiet || goto :fail
)
if not exist generated\prisma-v2 (
    call npm run prisma:v2:generate || goto :fail
)
if exist .env (
    call npm run prisma:v2:migrate >nul 2>&1 || echo [INFO] Database unreachable, skipped migration.
)
cd ..\arknights-tracker
if not exist node_modules (
    call npm install --quiet || goto :fail
)
cd ..

echo.
echo [2/3] Starting servers...

start /b /d "%~dp0goyfield-backend" cmd /c "npm run start:local"

cd arknights-tracker
echo.
echo [3/3] Starting frontend (browser will open automatically when ready)...
echo.

call npm run dev -- --open

pause
exit /b 0

:fail
echo.
echo [ERROR] Failed to prepare dependencies. Check the output above.
pause
exit /b 1