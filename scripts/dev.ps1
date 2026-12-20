# Starts the backend (restarts on Go changes) and the frontend (hot reload) together. Stop with Ctrl+C.
$ErrorActionPreference = 'Stop'
foreach ($port in 8443, 5173) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is already in use." }
}
$backend = Start-Process -FilePath powershell.exe -NoNewWindow -PassThru -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$(Join-Path $PSScriptRoot 'dev-backend.ps1')`"")
try {
    $deadline = (Get-Date).AddMinutes(5)
    while (!(Get-NetTCPConnection -LocalPort 8443 -State Listen -ErrorAction SilentlyContinue)) {
        if ($backend.HasExited) { throw 'Backend failed to start.' }
        if ((Get-Date) -gt $deadline) { throw 'Backend did not start within five minutes.' }
        Start-Sleep -Milliseconds 500
    }
    Write-Host ''
    Write-Host 'Open:     http://localhost:5173   (frontend, hot reload)'
    Write-Host 'Backend:  https://localhost:8443  (API, restarts on Go changes)'
    Write-Host ''
    & (Join-Path $PSScriptRoot 'dev-frontend.ps1')
} finally {
    # Stops the backend watcher and the server it started.
    if (!$backend.HasExited) { taskkill.exe /T /F /PID $backend.Id | Out-Null }
}
