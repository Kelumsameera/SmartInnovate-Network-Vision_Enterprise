$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    go test -run '^$' -bench BenchmarkValidate -benchmem ./core/domain
    if ($LASTEXITCODE) { throw 'Validation benchmark failed' }
} finally { Pop-Location }
