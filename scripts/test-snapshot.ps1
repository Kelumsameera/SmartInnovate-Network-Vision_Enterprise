$ErrorActionPreference = 'Stop'
$dir = Join-Path ([IO.Path]::GetTempPath()) ('VisionTest-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
$source = Join-Path $dir 'workspace.db'
$copy = Join-Path $dir 'saved.db'
$destination = Join-Path $dir 'restored'
$scriptPath = Join-Path $PSScriptRoot 'snapshot.ps1'
python -c "import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute('create table fixture(n integer)'); db.execute('insert into fixture values (47)'); db.commit(); db.close()" $source
if ($LASTEXITCODE) { throw 'Fixture failed' }
& $scriptPath Backup $copy $dir
& $scriptPath Restore $copy $destination
$restored = Join-Path $destination 'workspace.db'
if ((Get-FileHash $source).Hash -ne (Get-FileHash $restored).Hash) { throw 'Copy mismatch' }
python -c "import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); assert db.execute('pragma integrity_check').fetchone()[0]=='ok'; assert db.execute('select n from fixture').fetchone()[0]==47; db.close()" $restored
if ($LASTEXITCODE) { throw 'Restore failed' }
$refused = $false
try { & $scriptPath Restore $copy $destination } catch { $refused = $_.Exception.Message.StartsWith('Destination already exists') }
if (!$refused) { throw 'Expected overwrite protection' }
Write-Output 'Backup, restore, integrity and overwrite protection passed'
