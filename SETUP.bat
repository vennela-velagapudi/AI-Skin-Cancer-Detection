@echo off
:: ============================================================
:: DermAI Setup Script — Run this ONCE to set everything up
:: ============================================================
title DermAI Setup

echo.
echo  ██████╗ ███████╗██████╗ ███╗   ███╗ █████╗ ██╗
echo  ██╔══██╗██╔════╝██╔══██╗████╗ ████║██╔══██╗██║
echo  ██║  ██║█████╗  ██████╔╝██╔████╔██║███████║██║
echo  ██║  ██║██╔══╝  ██╔══██╗██║╚██╔╝██║██╔══██║██║
echo  ██████╔╝███████╗██║  ██║██║ ╚═╝ ██║██║  ██║██║
echo  ╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝  ╚═╝╚═╝
echo.
echo  Skin Cancer Detection System — Environment Setup
echo  ==================================================
echo.

:: ── Step 1: Check Python ─────────────────────────────────────
echo [1/4] Checking for Python 3...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    py --version >nul 2>&1
    if %errorlevel% neq 0 (
        echo.
        echo  ERROR: Python is not installed or not in PATH.
        echo  Please install Python 3.10+ from https://www.python.org/downloads/
        echo  Make sure to check "Add Python to PATH" during installation.
        echo.
        pause
        exit /b 1
    )
    set PYTHON=py
) else (
    set PYTHON=python
)

for /f "delims=" %%i in ('%PYTHON% --version 2^>^&1') do set PYVER=%%i
echo  Found: %PYVER%
echo.

:: ── Step 2: Create virtual environment ───────────────────────
echo [2/4] Creating virtual environment...
if not exist "backend\venv" (
    %PYTHON% -m venv backend\venv
    echo  Virtual environment created at backend\venv
) else (
    echo  Virtual environment already exists, skipping.
)
echo.

:: ── Step 3: Install dependencies ─────────────────────────────
echo [3/4] Installing Python dependencies (this may take a few minutes)...
call backend\venv\Scripts\activate.bat
pip install --upgrade pip --quiet
pip install -r backend\requirements.txt
echo  Dependencies installed.
echo.

:: ── Step 4: Create outputs directory ─────────────────────────
echo [4/4] Creating outputs directory...
if not exist "backend\outputs" mkdir backend\outputs
echo  Ready.
echo.

echo  ============================================================
echo   Setup complete!  Run START_SERVER.bat to launch DermAI.
echo  ============================================================
echo.
pause
