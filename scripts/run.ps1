# Starts the application from source.
#   desktop   Builds and opens the Windows desktop app (default). -NoBuild opens the existing binary.
#   backend   Same as dev-backend.ps1
#   frontend  Same as dev-frontend.ps1
#   web       Same as dev.ps1
param(
    [ValidateSet('desktop', 'backend', 'frontend', 'web')][string]$Mode = 'desktop',
    [switch]$NoBuild
)
$ErrorActionPreference = 'Stop'
switch ($Mode) {
    'backend' { & (Join-Path $PSScriptRoot 'dev-backend.ps1') }
    'frontend' { & (Join-Path $PSScriptRoot 'dev-frontend.ps1') }
    'web' { & (Join-Path $PSScriptRoot 'dev.ps1') }
    'desktop' {
        $exe = Join-Path (Split-Path $PSScriptRoot -Parent) 'bin\SmartInnovate-Vision.exe'
        if (!$NoBuild) { & (Join-Path $PSScriptRoot 'build.ps1') }
        if (!(Test-Path $exe)) { throw 'No binary found. Run without -NoBuild.' }
        Start-Process -FilePath $exe
    }
}
