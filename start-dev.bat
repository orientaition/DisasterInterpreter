@echo off
echo ============================================
echo  Jaenan-Tongyeoksa Dev Server
echo ============================================

echo [1/2] Starting Ollama server...
start "Ollama" cmd /k "set OLLAMA_HOST=0.0.0.0 && set OLLAMA_ORIGINS=* && ollama serve"

timeout /t 2 /nobreak >nul

echo [2/2] Starting Expo dev server...
cd /d "%~dp0"
start "Expo Dev Server" cmd /k "npx expo start --dev-client"

echo.
echo Du chang-i tteo isseoyo. Dul da kyeojin chaero duseyo.
echo Expo chang-e tteuneun QR-code-reul pon-ui "Jaenan-Tongyeoksa" aeb-euro seukaenhamyeon doebnida.
echo.
echo I chang-eun ijae dadaseodo doebnida.
pause >nul
