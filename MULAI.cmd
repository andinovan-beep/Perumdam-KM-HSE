@echo off
setlocal
cd /d "%~dp0"
echo Perumda Air Minum Kota Makassar - HSE Management System
echo Buka http://127.0.0.1:8765/ setelah server berjalan.
echo.
for /d %%P in ("%LOCALAPPDATA%\Python\pythoncore-*") do (
    if exist "%%~fP\python.exe" (
        "%%~fP\python.exe" server.py
        goto selesai
    )
)
python --version >nul 2>&1
if not errorlevel 1 (
    python server.py
    goto selesai
)
py --version >nul 2>&1
if not errorlevel 1 (
    py server.py
    goto selesai
)
echo Python 3 belum ditemukan. Pasang Python 3 lalu jalankan kembali.
:selesai
pause
