param([Parameter(Mandatory)][string]$Path)
& (Join-Path $PSScriptRoot 'snapshot.ps1') -Action Backup -Path $Path
