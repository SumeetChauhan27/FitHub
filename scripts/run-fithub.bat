@echo off
setlocal EnableExtensions

pushd "%~dp0.." >nul
set "ROOT=%CD%"
set "VENV_DIR=%USERPROFILE%\.venvs\fithub"
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"

if exist "%USERPROFILE%\.local\bin\uv.exe" set "PATH=%USERPROFILE%\.local\bin;%PATH%"

set "NEED_INSTALL=0"
if not exist "%VENV_PY%" (
    set "NEED_INSTALL=1"
) else (
    "%VENV_PY%" -c "import fastapi, uvicorn, jwt, sqlalchemy" >nul 2>&1
    if errorlevel 1 set "NEED_INSTALL=1"
)

if "%NEED_INSTALL%"=="1" (
    echo [FitHub] Setting up Python environment and dependencies...
    where uv >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        if not exist "%VENV_PY%" (
            if not exist "%USERPROFILE%\.venvs" mkdir "%USERPROFILE%\.venvs"
            uv venv "%VENV_DIR%" --python 3.12 || uv venv "%VENV_DIR%"
            if errorlevel 1 goto :setup_fail
        )
        uv pip install --python "%VENV_PY%" -r "%ROOT%\backend\requirements.txt"
        if errorlevel 1 goto :setup_fail
    ) else (
        set "REAL_PY="
        for /f "delims=" %%P in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do (
            if not "%%P"=="" (
                set "REAL_PY=%%P"
                goto :found_py
            )
        )
        for /f "delims=" %%P in ('where python 2^>nul') do (
            echo %%P | findstr /I "WindowsApps" >nul
            if errorlevel 1 (
                set "REAL_PY=%%P"
                goto :found_py
            )
        )
        :found_py
        if "%REAL_PY%"=="" (
            echo [ERROR] Neither uv nor Python 3.11+ was found on this PC.
            echo Install uv: https://docs.astral.sh/uv/  or Python 3.12: https://www.python.org/downloads/
            goto :setup_fail
        )
        if not exist "%VENV_PY%" (
            if not exist "%USERPROFILE%\.venvs" mkdir "%USERPROFILE%\.venvs"
            "%REAL_PY%" -m venv "%VENV_DIR%"
            if errorlevel 1 goto :setup_fail
        )
        "%VENV_PY%" -m pip install -r "%ROOT%\backend\requirements.txt"
        if errorlevel 1 goto :setup_fail
    )
)

set "BASE_PORT=8000"
if not "%FITHUB_PORT%"=="" set "BASE_PORT=%FITHUB_PORT%"
for /f "delims=" %%A in ('""%VENV_PY%" "%ROOT%\scripts\launcher_utils.py" port %BASE_PORT%"') do set "APP_PORT=%%A"

echo.
echo ============================================================================
echo   FitHub AI Fitness Platform starting at: http://127.0.0.1:%APP_PORT%
echo   Open API Docs at: http://127.0.0.1:%APP_PORT%/docs
echo   Your browser will open automatically once ready. Press CTRL+C to stop.
echo ============================================================================
echo.

start "" /b "%VENV_PY%" "%ROOT%\scripts\launcher_utils.py" open %APP_PORT%

cd /d "%ROOT%\backend"
"%VENV_PY%" -m uvicorn app.main:app --host 127.0.0.1 --port %APP_PORT%
if errorlevel 1 goto :setup_fail
popd >nul
exit /b 0

:setup_fail
echo.
echo [FitHub] Startup stopped. Review the message above.
popd >nul
pause
exit /b 1
