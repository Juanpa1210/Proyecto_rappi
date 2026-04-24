@echo off
echo ====================================
echo   Rappi IT App - Instalacion
echo ====================================

:: Check Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python no encontrado. Instala Python 3.10+ desde https://python.org
    pause
    exit /b 1
)

:: Check Node
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js no encontrado. Instala Node.js desde https://nodejs.org
    pause
    exit /b 1
)

echo Python y Node.js encontrados.

:: Install backend dependencies
echo.
echo Instalando dependencias del backend...
cd backend
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo ERROR instalando dependencias Python
    pause
    exit /b 1
)
cd ..

:: Install frontend dependencies
echo.
echo Instalando dependencias del frontend...
cd frontend
npm install
if %errorlevel% neq 0 (
    echo ERROR instalando dependencias Node
    pause
    exit /b 1
)
cd ..

echo.
echo ====================================
echo   Instalacion completada!
echo   Ejecuta start.bat para iniciar la app
echo ====================================
pause
