# Security

## Validation pipeline

1. **Zod** rejects malformed manifests, configuration, and remote registry payloads before they touch the filesystem.
2. **Checksum fields** on registry rows enable integrity tracking (remote feeds must populate authoritative hashes).
3. **Permission scopes** in manifests follow `resource:action` conventions and surface to operators during install.

## Supply chain

- CI runs `npm audit` at high severity.
- SonarCloud scans run on `main` after tests and builds succeed.
- Releases are cut with `semantic-release` using Conventional Commits.

## Reporting issues

Follow `SECURITY.md` in the repository root for coordinated disclosure.
