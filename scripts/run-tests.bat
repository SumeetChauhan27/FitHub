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
    "%VENV_PY%" -c "import fastapi, pytest, jwt, sqlalchemy" >nul 2>&1
    if errorlevel 1 set "NEED_INSTALL=1"
)

if "%NEED_INSTALL%"=="1" (
    echo [FitHub] Setting up Python environment for tests...
    where uv >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        if not exist "%VENV_PY%" (
            if not exist "%USERPROFILE%\.venvs" mkdir "%USERPROFILE%\.venvs"
            uv venv "%VENV_DIR%" --python 3.12 || uv venv "%VENV_DIR%"
            if errorlevel 1 goto :fail
        )
        uv pip install --python "%VENV_PY%" -r "%ROOT%\backend\requirements.txt"
        if errorlevel 1 goto :fail
    ) else (
        echo [ERROR] Please run START_FITHUB.bat first to initialize dependencies.
        goto :fail
    )
)

cd /d "%ROOT%\backend"
"%VENV_PY%" -m pytest tests\test_fithub_platform.py -v %*
set "RC=%ERRORLEVEL%"
popd >nul
if %RC% NEQ 0 (
    echo [FitHub] Some tests failed with exit code %RC%.
    pause
)
exit /b %RC%

:fail
popd >nul
pause
exit /b 1
