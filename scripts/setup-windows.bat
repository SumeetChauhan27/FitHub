@echo off
setlocal EnableExtensions
pushd "%~dp0.." >nul
set "ROOT=%CD%"

echo === FitHub iOS / Android & Backend Setup ===
echo EXPO_PUBLIC_API_URL=http://127.0.0.1:8000> "%ROOT%\mobile-app\.env"

where npm >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    pushd "%ROOT%\mobile-app" && call npm install && popd
) else (
    echo [Note] Node.js not found. Install Node.js 22/24 LTS only when building native iOS/Android Expo binaries.
)

echo.
echo Setup complete! Launch FitHub anytime by double-clicking START_FITHUB.bat
popd >nul
pause
