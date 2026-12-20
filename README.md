# SmartInnovate Network Vision Enterprise

Windows desktop development build for local interface monitoring and single-site infrastructure planning. See [verified scope](IMPLEMENTATION_STATUS.md) and [limitations](KNOWN_LIMITATIONS.md) before use.

On Windows with Go 1.27.1, Node 24, npm and WebView2, run from the repo root in PowerShell.

```powershell
npm.cmd ci --prefix apps/web
.\scripts\test.ps1
.\scripts\build.ps1
.\bin\SmartInnovate-Vision.exe
```

The Vite output requires the embedded desktop bridge. Do not serve it as a standalone application. The executable is unsigned. No administrator rights, service installation or remote credentials are needed.

See [user manual](USER_MANUAL.md), [architecture](ARCHITECTURE.md), [tests](TEST_REPORT.md), [performance](PERFORMANCE_REPORT.md), [development plan](DEVELOPMENT_PLAN.md) and [next work](CONTINUATION.md).
