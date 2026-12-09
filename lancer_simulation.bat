@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est requis. Installez la version LTS depuis https://nodejs.org
  pause
  exit /b 1
)
if not exist "node_modules\three\build\three.module.js" (
  echo Installation du moteur 3D...
  call npm ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node scripts\serve.mjs --open
if errorlevel 1 pause
