param(
    [Parameter(Mandatory)][ValidateSet('Backup','Restore')][string]$Action,
    [Parameter(Mandatory)][string]$Path,
    [string]$Directory = (Join-Path $env:LOCALAPPDATA 'SmartInnovate\NetworkVision')
)
$ErrorActionPreference = 'Stop'
if ([IO.Path]::GetFullPath($Directory).TrimEnd('\') -eq (Join-Path $env:LOCALAPPDATA 'SmartInnovate\NetworkVision') -and (Get-Process -Name SmartInnovate-Vision -ErrorAction SilentlyContinue)) { throw 'Close SmartInnovate Vision before copying a workspace.' }
$db = Join-Path ([IO.Path]::GetFullPath($Directory)) 'workspace.db'
$file = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
if ($Action -eq 'Restore') {
    $source = $file
    $target = $db
} else {
    $source = $db
    $target = $file
}
if ([IO.File]::Exists($target)) { throw 'Destination already exists. Choose a new path or restore to an empty directory.' }
foreach ($suffix in @('-wal','-shm','-journal')) {
    if ([IO.File]::Exists($source + $suffix) -or [IO.File]::Exists($target + $suffix)) { throw 'SQLite sidecar detected. Close and recover the database first.' }
}
$inputFile = [IO.File]::Open($source,'Open','Read','None')
try {
    $header = New-Object byte[] 16
    if ($inputFile.Read($header,0,16) -ne 16 -or [Text.Encoding]::ASCII.GetString($header) -cne ("SQLite format 3" + [char]0)) { throw 'Invalid SQLite header.' }
    $inputFile.Position = 0
    $parent = [IO.Path]::GetDirectoryName($target)
    [IO.Directory]::CreateDirectory($parent) | Out-Null
    $temporary = Join-Path $parent ([guid]::NewGuid().ToString() + '.tmp')
    $outputFile = [IO.File]::Open($temporary,'CreateNew','Write','None')
    try { $inputFile.CopyTo($outputFile); $outputFile.Flush($true) } finally { $outputFile.Dispose() }
    [IO.File]::Move($temporary,$target)
    Write-Output "Created $target"
} finally { $inputFile.Dispose() }
