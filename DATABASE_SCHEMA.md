# SQLite workspace

The file is %LOCALAPPDATA%/SmartInnovate/NetworkVision/workspace.db on Windows. Open initializes workspace(id=1, revision, body JSON) and audit(revision, saved_utc). The body stores one site with device, cable and wall arrays, scale in metres per drawing unit, and an optional image. Audit records save times only. It cannot restore prior revisions.

Every update compares the prior revision and increments it atomically. Max serialized plan is 8 MiB. Device IDs are stable across edits. Money uses integer hundredths of LKR. This first schema does not encrypt data or support multi-tenant use. Close the app before copying the database. Keep backups private.
