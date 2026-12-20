# Go backend development server on https://localhost:8443.
# Rebuilds and restarts the server when Go source changes. A failed build keeps the last good server running.
# Data, the self-signed localhost certificate and the sign-in token stay in
# %LOCALAPPDATA%\SmartInnovate\NetworkVisionDev, outside the repository. Stop with Ctrl+C.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dev = Join-Path $env:LOCALAPPDATA 'SmartInnovate\NetworkVisionDev'
$private = Join-Path $dev 'private'
$cert = Join-Path $private 'cert.pem'
$exe = Join-Path $root 'bin\dev\vision-server.exe'
$next = Join-Path $root 'bin\dev\vision-server.next.exe'
$watched = 'go.mod', 'go.sum', 'cmd', 'core', 'modules', 'server', 'apps\web\embed.go'

if (!(Test-Path (Join-Path $root 'apps\web\node_modules'))) { throw 'Run .\scripts\setup.ps1 first.' }
if (Get-NetTCPConnection -LocalPort 8443 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 8443 is already in use.' }

# First run: a self-signed localhost certificate and a development admin account.
New-Item -ItemType Directory -Force (Join-Path $dev 'data'), $private | Out-Null
$valid = (Test-Path $cert) -and (New-Object Security.Cryptography.X509Certificates.X509Certificate2 $cert).NotAfter -gt (Get-Date).AddDays(7)
if (!$valid) {
    $generator = Join-Path (go env GOROOT) 'src\crypto\tls\generate_cert.go'
    Push-Location $private
    try {
        cmd /d /c "go run `"$generator`" --host localhost,127.0.0.1 2>&1"
        if ($LASTEXITCODE) { throw 'Certificate generation failed' }
    } finally { Pop-Location }
}
$tokenFile = Join-Path $private 'admin-token.txt'
if (!(Test-Path $tokenFile)) {
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $token = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    $digest = -join ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($token)) | ForEach-Object { $_.ToString('x2') })
    $utf8 = New-Object Text.UTF8Encoding $false
    [IO.File]::WriteAllText((Join-Path $private 'accounts.json'), "[{`"Org`":`"dev`",`"Role`":`"admin`",`"Site`":0,`"Digest`":`"$digest`"}]", $utf8)
    [IO.File]::WriteAllText($tokenFile, $token, $utf8)
}

# The server embeds apps/web/dist, so it must exist before Go can compile.
Push-Location $root
try {
    if (!(Test-Path 'apps\web\dist\index.html')) {
        cmd /d /c 'npm.cmd --prefix apps/web run build 2>&1'
        if ($LASTEXITCODE) { throw 'Web build failed' }
    }
} finally { Pop-Location }

function Get-SourceStamp {
    $files = Get-ChildItem -Path ($watched | ForEach-Object { Join-Path $root $_ }) -Recurse -File -Include *.go, go.mod, go.sum -ErrorAction SilentlyContinue
    ($files | ForEach-Object { $_.FullName + $_.LastWriteTimeUtc.Ticks + $_.Length }) -join '|'
}

function Build-Server {
    Push-Location $root
    try {
        Remove-Item $next -ErrorAction SilentlyContinue
        # Show compiler output without letting it become part of the return value.
        cmd /d /c "go build -o `"$next`" ./cmd/vision-server 2>&1" | Out-Host
        return ($LASTEXITCODE -eq 0) -and (Test-Path $next)
    } finally { Pop-Location }
}

function Start-Server {
    $process = Start-Process -FilePath $exe -NoNewWindow -PassThru -ArgumentList @(
        '-listen', '127.0.0.1:8443', '-data', "`"$(Join-Path $dev 'data')`"",
        '-config', "`"$(Join-Path $private 'accounts.json')`"",
        '-cert', "`"$cert`"", '-key', "`"$(Join-Path $private 'key.pem')`"")
    $deadline = (Get-Date).AddSeconds(20)
    while (!(Get-NetTCPConnection -LocalPort 8443 -State Listen -ErrorAction SilentlyContinue)) {
        if ($process.HasExited) { Write-Host "Backend exited with code $($process.ExitCode). Waiting for a source change."; return $process }
        if ((Get-Date) -gt $deadline) { break }
        Start-Sleep -Milliseconds 200
    }
    Write-Host "Backend ready: https://localhost:8443  (sign-in token: $(Get-Content $tokenFile))"
    $process
}

function Stop-Server($process) {
    if ($process -and !$process.HasExited) {
        Stop-Process -Id $process.Id
        $process.WaitForExit(10000) | Out-Null
    }
}

if (!(Build-Server)) { throw 'Initial backend build failed' }
Move-Item -Force $next $exe
$stamp = Get-SourceStamp
$server = Start-Server
Write-Host 'Watching Go source. Press Ctrl+C to stop.'
try {
    while ($true) {
        Start-Sleep -Seconds 1
        $current = Get-SourceStamp
        if ($current -eq $stamp) { continue }
        Start-Sleep -Milliseconds 500
        $stamp = Get-SourceStamp
        Write-Host 'Go source changed. Rebuilding...'
        if (!(Build-Server)) { Write-Host 'Build failed. The previous server keeps running.'; continue }
        Stop-Server $server
        Move-Item -Force $next $exe
        $server = Start-Server
    }
} finally {
    Stop-Server $server
}
