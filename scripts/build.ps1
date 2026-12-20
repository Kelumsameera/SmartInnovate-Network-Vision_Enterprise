# Builds the desktop app. -Next writes to bin/next for the installer.
param([switch]$Next)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    Get-Command npm.cmd, go -ErrorAction Stop | Out-Null
    if (!(Test-Path apps/web/node_modules)) {
        cmd /d /c 'npm.cmd --prefix apps/web ci 2>&1'
        if ($LASTEXITCODE) { throw 'Frontend dependency install failed' }
    }
    cmd /d /c 'npm.cmd --prefix apps/web run build 2>&1'
    if ($LASTEXITCODE) { throw 'Web build failed' }
    $output = if ($Next) { "bin/next/SmartInnovate-Vision.exe" } else { "bin/SmartInnovate-Vision.exe" }
    go build -tags desktop,production -ldflags '-H windowsgui' -o $output .
    if ($LASTEXITCODE) { throw 'Desktop build failed. Close any running copy before rebuilding.' }
} finally { Pop-Location }
