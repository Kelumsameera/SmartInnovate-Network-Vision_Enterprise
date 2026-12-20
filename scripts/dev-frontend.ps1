# Vite frontend development server with hot reload on http://localhost:5173.
# /api requests and the live stream are forwarded to the backend on https://localhost:8443,
# checked against its development certificate. Start the backend with dev-backend.ps1. Stop with Ctrl+C.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
if (!(Test-Path (Join-Path $root 'apps\web\node_modules'))) { throw 'Run .\scripts\setup.ps1 first.' }
if (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 5173 is already in use.' }
$cert = Join-Path $env:LOCALAPPDATA 'SmartInnovate\NetworkVisionDev\private\cert.pem'
if (Test-Path $cert) { $env:VISION_DEV_CERT = $cert } else { Write-Warning 'No backend certificate yet. Start dev-backend.ps1 once, then restart the frontend.' }
Write-Host 'Frontend: http://localhost:5173'
# Vite reports proxy warnings on stderr. Keep them as messages instead of stopping the dev server.
$ErrorActionPreference = 'Continue'
node(Join-Path $root 'apps\web\node_modules\vite\bin\vite.js') (Join-Path $root 'apps\web')
