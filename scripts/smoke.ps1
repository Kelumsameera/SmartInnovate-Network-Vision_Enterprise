$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$exe = Join-Path $PSScriptRoot '..\bin\SmartInnovate-Vision.exe'
$before = $env:LOCALAPPDATA
$testRoot = Join-Path ([IO.Path]::GetTempPath()) ('VisionSmoke-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $testRoot | Out-Null
try {
    $env:LOCALAPPDATA = $testRoot
    $app = Start-Process -FilePath $exe -PassThru
} finally { $env:LOCALAPPDATA = $before }
try {
    $deadline = (Get-Date).AddSeconds(70)
    do {
        Start-Sleep -Milliseconds 1000
        $app.Refresh()
        if ($app.HasExited) { throw "Desktop exited with code $($app.ExitCode)" }
        if ($app.MainWindowHandle -eq [IntPtr]::Zero) { continue }
        $window = [System.Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
        $elements = $window.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
        $names = @($elements | ForEach-Object { $_.Current.Name })
        $workspace = [bool]($names -match 'Local workspace')
        $monitor = [bool]($names -match 'Measured')
        if ($workspace -and $monitor) { Write-Output 'Desktop workspace loaded and measured adapter rendered'; return }
    } while ((Get-Date) -lt $deadline)
    throw "UI check timed out. Workspace=$workspace Measured=$monitor Elements=$($names.Count)"
} finally {
    if (!$app.HasExited) { $app.CloseMainWindow() | Out-Null }
}
