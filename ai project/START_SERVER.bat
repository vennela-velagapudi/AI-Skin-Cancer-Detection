@echo off
:: ============================================================
:: DermAI — Start Backend Server
:: ============================================================
title DermAI Server

echo.
echo  Starting DermAI backend server...
echo  Open your browser at: http://localhost:8000
echo  Press Ctrl+C to stop.
echo.

:: Activate venv if it exists, otherwise use system Python
if exist "backend\venv\Scripts\activate.bat" (
    call backend\venv\Scripts\activate.bat
    echo  [Using virtual environment]
) else (
    echo  [WARNING] No virtual environment found. Run SETUP.bat first.
    echo  Attempting to use system Python...
)

cd backend
python main.py
pause
