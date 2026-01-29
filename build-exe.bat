@echo off
echo Building CRC Accounting System EXE...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo Error: Node.js is not installed. Please install Node.js first.
    echo Download from: https://nodejs.org/
    pause
    exit /b 1
)

REM Check if npm is available
npm --version >nul 2>&1
if errorlevel 1 (
    echo Error: npm is not available. Please install Node.js properly.
    pause
    exit /b 1
)

echo Installing dependencies...
npm install

if errorlevel 1 (
    echo Error: Failed to install dependencies.
    pause
    exit /b 1
)

echo.
echo Building Electron application...
npm run build-win

if errorlevel 1 (
    echo Error: Failed to build the application.
    pause
    exit /b 1
)

echo.
echo Build completed successfully!
echo The EXE file is located in the 'dist' folder.
echo.
echo To run the application:
echo 1. Go to the 'dist' folder
echo 2. Run the installer or the EXE file
echo.
pause