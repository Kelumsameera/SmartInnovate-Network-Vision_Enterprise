$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    go test ./core/... ./modules/...
    if ($LASTEXITCODE) { throw 'Go checks failed' }
    npm.cmd --prefix apps/web test
    if ($LASTEXITCODE) { throw 'Web tests failed' }
} finally { Pop-Location }
