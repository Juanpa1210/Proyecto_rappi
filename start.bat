@echo off
echo ====================================
echo   Rappi IT App - Iniciando...
echo ====================================

:: Start backend
echo Iniciando backend (FastAPI)...
start "Backend" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8000"

:: Wait 3 seconds
timeout /t 3 /nobreak >nul

:: Start frontend
echo Iniciando frontend (React)...
start "Frontend" cmd /k "cd frontend && npm run dev"

:: Wait and open browser
timeout /t 5 /nobreak >nul
start http://localhost:5173

echo ====================================
echo   App corriendo en http://localhost:5173
echo   Usuario: admin / Contraseña: admin123
echo ====================================
