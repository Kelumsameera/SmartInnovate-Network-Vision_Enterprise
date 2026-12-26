# SmartInnovate Network Vision Enterprise

A Windows desktop app for monitoring this PC's network adapters and documenting sites, floor plans, racks, cabling and IP addressing. The same interface can also run from a separate HTTPS server that receives readings from site agents.

This is an evaluation build. The executable is unsigned.

## Requirements

- Windows 10 or newer, x64, with WebView2
- Go 1.27.5 or newer
- Node 24 with npm
- NSIS 3, only to build the installer

## Run from source

In PowerShell, from the repository root, run setup once:

```powershell
.\scripts\setup.ps1
```

Then start what you need:

| Command | What it starts |
|---|---|
| `.\scripts\dev.ps1` | Backend and frontend together. Open http://localhost:5173 |
| `.\scripts\dev-frontend.ps1` | Vite dev server with hot reload at http://localhost:5173. Forwards `/api` to the backend |
| `.\scripts\dev-backend.ps1` | HTTPS server at https://localhost:8443. Rebuilds and restarts when Go source changes |
| `.\scripts\run.ps1` | Builds and opens the desktop app. Add `-NoBuild` to open the existing build |

Stop a server with Ctrl+C. If a Go change fails to build, the previous backend keeps running.

The first backend start creates a self-signed localhost certificate and a development admin account. The frontend dev server signs in with that account automatically, so http://localhost:5173 opens without a login. To sign in to https://localhost:8443 directly, use the token the backend prints at start. They are stored in `%LOCALAPPDATA%\SmartInnovate\NetworkVisionDev`, outside the repository, along with the server's data. Your browser warns about the certificate only on port 8443.

The browser version shows readings only from a publisher agent (see Agents). The desktop app reads this PC's adapters directly.

Go embeds `apps/web/dist`, which `setup.ps1` builds. `go build` and `go vet` fail without it. Close the desktop app before rebuilding it. If Windows blocks the scripts, run `Set-ExecutionPolicy -Scope Process Bypass` first.

## Build

| Command | Output |
|---|---|
| `.\scripts\build.ps1` | `bin\SmartInnovate-Vision.exe` |
| `.\scripts\build-services.ps1` | Server, publisher and recorder for Windows and Linux, in `bin\`. Needs the web client built first |
| `.\scripts\package.ps1 -Compiler <path to makensis.exe>` | Installer and binaries in `bin\next\` |

## Layout

| Path | Contents |
|---|---|
| `main.go` | Desktop entry point (Wails) |
| `apps/web` | React client |
| `core` | Domain rules, workspace service, SQLite and PostgreSQL storage, migrations |
| `modules` | Adapter monitoring, neighbour discovery, SNMPv3 ports, local AI review |
| `server`, `cmd/vision-server` | HTTPS API and its entry point |
| `agents` | `publisher` (continuous readings) and `recorder` (offline capture) |
| `installers`, `assets`, `vision_windows_amd64.syso` | Installer source, its artwork and the Windows icon resource |

## Data, backup and upgrade

The desktop database is `%LOCALAPPDATA%\SmartInnovate\NetworkVision\workspace.db`. Uninstalling leaves it in place. Close the app before either command:

```powershell
.\scripts\backup.ps1 -Path C:\Private\workspace-backup.db
.\scripts\restore.ps1 -Path C:\Private\workspace-backup.db
```

Neither overwrites an existing file, so move the current `workspace.db` away before restoring.

An older database is upgraded at first launch, after a copy is saved beside it as `workspace.db.vN-TIMESTAMP.bak`. Older builds refuse an upgraded database. To go back, restore the copy and use the older build.

## Server

The server needs HTTPS, its own data directory and a private account file. Never point it at the desktop database.

```powershell
.\bin\SmartInnovate-vision-server.exe -data C:\Vision\data -config C:\Vision\private\accounts.json -cert C:\Vision\private\server.crt -key C:\Vision\private\server.key
```

It listens on `127.0.0.1:8443`; change that with `-listen`. Browsers and agents must trust the certificate.

`accounts.json` is an array of accounts:

```json
[
  {"Org": "lab", "Role": "admin", "Site": 0, "Digest": "<sha-256>"},
  {"Org": "lab", "Role": "agent", "Site": 1, "Digest": "<sha-256>"}
]
```

- The login credential is a random token of at least 32 characters. `Digest` is the lowercase SHA-256 of that token. Use a different token for each account.
- `admin` manages every site in the organization, `editor` changes one site, `viewer` reads one site and `agent` only submits readings for one site.
- For a second factor, add `"TOTPEnv": "VISION_TOTP_NAME"` and put the base32 seed in that environment variable. Agents cannot use it.
- Restart the server to apply or revoke an account.
- Readings are stored in SQLite. To use PostgreSQL, set `VISION_POSTGRES_URL` to a `postgres://` URL whose only parameter is `sslmode=verify-full`.

For a container, set `VISION_DATA` and `VISION_PRIVATE` to absolute directories and run `docker compose up --build`. The private directory holds `accounts.json`, `server.crt` and `server.key`. User 65532 must be able to read it and write to the data directory.

## Agents

Run agents only on computers and networks you are authorized to monitor, with one publisher per site.

```powershell
$env:VISION_AGENT_TOKEN = '<agent token>'
.\bin\SmartInnovate-publisher.exe -server https://vision.example:8443
.\bin\SmartInnovate-recorder.exe -samples 30 -out C:\Private\capture.json
```

- `-buffer <file>` keeps readings through short outages.
- `-managed-port <file>` reads approved switch ports over SNMPv3 instead of this PC's adapters. Credentials come from `VISION_SNMP_USER`, `VISION_SNMP_AUTH` and `VISION_SNMP_PRIVACY`.
- Open a recorder file in the app with Local Discovery, then Open agent recording. It contains addresses and traffic figures, so keep it private.

A port profile is one object or an array of up to 16:

```json
[{"Approved": true, "Address": "10.0.0.2", "DeviceID": "<device ID in the plan>", "Port": "Gi1/0/1", "Index": 1}]
```

## Limitations

- A cable shows traffic only when a reading exists for that exact port. Otherwise it stays Unknown.
- Latency and packet loss are not measured.
- Neighbour discovery reads the Windows neighbour cache. It sends no probes.
- AI review needs a local Ollama service on `127.0.0.1:11434` and sends it only summary counts.
- There is no general undo, and backups are not encrypted.
- The container, PostgreSQL storage, Linux binaries and SNMP against real switches have not been tested at runtime.
