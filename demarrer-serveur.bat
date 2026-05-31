@echo off
title JoJo Stand Battle - Serveur
cd /d "%~dp0"
echo ============================================
echo   JoJo's Bizarre Adventure - Stand Battle
echo   Demarrage du serveur en ligne...
echo ============================================
echo.
if not exist node_modules (
  echo Installation des dependances (premiere fois)...
  call npm install
)
call npm start
echo.
echo Le serveur s'est arrete. Appuie sur une touche pour fermer.
pause >nul
