param([string]$Compiler)
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    if (!$Compiler) {
        $command = Get-Command makensis.exe -ErrorAction SilentlyContinue
        if ($command) { $Compiler = $command.Source }
    }
    if (!$Compiler) { throw 'Supply -Compiler with the full path to NSIS 3 makensis.exe' }
    if (!(Test-Path apps/web/node_modules)) {
        cmd /d /c 'npm.cmd --prefix apps/web ci 2>&1'
        if ($LASTEXITCODE) {throw 'Web dependencies missing'}
    }
    node apps/web/brand.mjs
    if ($LASTEXITCODE) { throw 'Brand generation failed' }
    go run github.com/akavel/rsrc@v0.10.2 -arch amd64 -ico assets/branding/icons/vision.ico -o vision_windows_amd64.syso
    if ($LASTEXITCODE) { throw 'Icon embedding failed' }
    & ./scripts/build.ps1 -Next
    & ./scripts/build-services.ps1 -Next
    & $Compiler /V2 installers\vision.nsi
    if ($LASTEXITCODE) { throw 'NSIS packaging failed' }
    Get-FileHash bin/next/*.exe
} finally { Pop-Location }
