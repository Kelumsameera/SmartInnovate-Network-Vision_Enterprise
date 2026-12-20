$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    Get-Command npm.cmd, go -ErrorAction Stop | Out-Null
    if (!(Test-Path apps/web/node_modules)) {
        npm.cmd --prefix apps/web ci
        if ($LASTEXITCODE) { throw 'Frontend dependency install failed' }
    }
    npm.cmd --prefix apps/web run build
    if ($LASTEXITCODE) { throw 'Web build failed' }
    go build -tags desktop,production -ldflags '-H windowsgui' -o bin/SmartInnovate-Vision.exe .
    if ($LASTEXITCODE) { throw 'Desktop build failed. Close any running copy before rebuilding.' }
} finally { Pop-Location }
