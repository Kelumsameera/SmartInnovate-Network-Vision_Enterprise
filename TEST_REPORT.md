# Targeted validation on Windows 11 Pro 10.0.26300

Go 1.27.1, Node 24.19.0, npm 11.17.0, Git 2.55.0, WebView2 159.0.4402.55. Intel Core i5-1135G7, Iris Xe, about 23.7 GiB visible RAM and 59.6 GiB free on C at inspection. PostgreSQL 16 service running, unused. Docker, Wails CLI, cl and makensis absent from PATH.

- scripts/test.ps1 passed. Four Go tests covered device, port, adapter and rack conflicts, SQLite close/reopen, stale writes, rejected image data, rate calculation, reset/gap behavior and a local measured adapter. Two Vitest tests covered stale and zero states plus redundant graph paths.
- scripts/build.ps1 passed TypeScript, Vite and Windows production-tag compilation. Warnings concerned Lucide directives and the lazy 3D chunk of about 556 kB minified.
- scripts/smoke.ps1 passed after fixing a zero-window-handle check. Windows UI Automation found the loaded local workspace and a measured adapter. No inventory values were logged.
- scripts/test-snapshot.ps1 passed using an isolated synthetic SQLite fixture, file hash, integrity check, record read and overwrite refusal.
- go mod tidy succeeded after retrying interrupted downloads. go mod verify and go vet with desktop and production tags passed. npm installation reported zero known vulnerabilities for the installed tree.

No clean-machine install, release CI run, full UI test, real equipment integration, GPU animation validation, extended reliability test or full security audit was completed.
