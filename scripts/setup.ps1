# Installs dependencies and builds the web client, which the Go code embeds. Run once after cloning.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    foreach ($tool in 'go', 'node', 'npm.cmd') {
        if (!(Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is missing. Install Go 1.27.5 or newer and Node 24." }
    }
    cmd /d /c 'npm.cmd --prefix apps/web ci 2>&1'
    if ($LASTEXITCODE) { throw 'Frontend dependency install failed' }
    go mod download
    if ($LASTEXITCODE) { throw 'Go dependency download failed' }
    cmd /d /c 'npm.cmd --prefix apps/web run build 2>&1'
    if ($LASTEXITCODE) { throw 'Web build failed' }
} finally { Pop-Location }
