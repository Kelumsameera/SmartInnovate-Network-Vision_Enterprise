# Preliminary security review

This evaluation build relies on Windows account isolation. Inventory and snapshots are plaintext. Use only trusted local backups and synthetic data. Do not expose the desktop bindings over a network. No enterprise identity provider, MFA, tenant isolation, vault or tamper-resistant audit log exists.

Local reads are limited to OS interface metadata and byte counters. There is no probe scheduler, packet capture, credential handling or control interface. Data changes use parameterized SQLite updates and optimistic revision checks. Image import is limited by encoded size and header dimensions. Malformed image payloads, local database tampering, resource exhaustion and dependency exposure need further testing.

Go module verification checks dependency integrity. A full vulnerability scan, threat model review and release assessment remain pending.
