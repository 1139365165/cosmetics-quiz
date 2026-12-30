@echo off
chcp 65001 >nul
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) < 22 ? 1 : 0)" >nul 2>nul || (
  echo Please install Node.js 22 or newer.
  pause
  exit /b 1
)
node -e "require('mammoth');require('tesseract.js');require('sharp');require('@tesseract.js-data/chi_sim')" >nul 2>nul || (
  call npm ci --no-audit --no-fund || (
    pause
    exit /b 1
  )
)
node server/index.js --open
pause
