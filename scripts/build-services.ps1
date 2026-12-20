# Builds the server, publisher and recorder for Windows and Linux. -Next writes to bin/next for the installer.
param([switch]$Next)
$folder=if($Next){"bin/next"}else{"bin"}
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
$old = $env:GOOS
$oldArch=$env:GOARCH
$env:GOARCH="amd64"
try {
    if (!(Test-Path apps/web/dist/index.html)) { throw 'Build the web client first' }
    foreach ($platform in 'windows','linux') {
        $env:GOOS=$platform
        $ext=if ($platform -eq 'windows') {'.exe'} else {'-linux-amd64'}
        foreach ($project in 'cmd/vision-server','agents/publisher','agents/recorder') {
            $name=Split-Path $project -Leaf
            go build -o "$folder/SmartInnovate-$name$ext" "./$project"
            if ($LASTEXITCODE) { throw "Failed $platform $project" }
        }
    }
} finally { $env:GOOS=$old; $env:GOARCH=$oldArch; Pop-Location }
