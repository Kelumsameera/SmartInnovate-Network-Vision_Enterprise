# Resume here

Use the existing Git root. SmartInnovate-Network-Vision is a directory junction to SmartInnovate Network Vision Enterprise. Do not create another checkout. Read REQUIREMENTS.md, DEVELOPMENT_PLAN.md, IMPLEMENTATION_STATUS.md, ARCHITECTURE.md, KNOWN_LIMITATIONS.md and git status.

Next implement versioned SQLite migration tests for the revisioned single-plan schema. Separate the image from routine device updates, preserve existing IDs and revision conflict detection, and verify rollback on a malformed legacy fixture. Then add explicit multi-site boundaries, adapter identity reconciliation, a local measurement history repository and UI editing tests. Keep physical topology distinct from measured interface rates. Follow the remaining phases in DEVELOPMENT_PLAN.md.

Use scripts/test.ps1, scripts/build.ps1 and scripts/smoke.ps1. The smoke script opens a temporary desktop instance. Run scripts/test-snapshot.ps1 with Python 3. Never commit a workspace database or private inventory.
