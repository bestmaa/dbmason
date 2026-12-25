# Changelog

All notable changes to DBMason are recorded here. The project follows
[Semantic Versioning](https://semver.org/) while it is practical to do so.

## [Unreleased]

## [0.3.0-rc.2] - 2026-12-25

### Evaluation candidate

- Stream bounded results in independent [SQL tabs](docs/RESTRICTED_READS.md#table-metadata-and-sql)
  with scoped completion, query feedback and server-side cancellation.
- Encrypt [saved queries](docs/RESTRICTED_READS.md#private-query-library)
  per account. Query history starts disabled and supports explicit retention.
- Build [reports](docs/RESTRICTED_READS.md#read-only-report-previews) from
  authorized sources, joins, filters and aggregates. Owners and administrators
  can review and export permitted rows or reports as bounded CSV or JSON.
- Add private [favorites and recent databases](docs/WORKSPACE_SHELL.md#favorites-and-recent-databases),
  environment labels and keyboard-accessible English and Hindi navigation on
  desktop and mobile.
- Distinguish empty, denied, unavailable, cancelled and limited results.
  A retry requires a fresh password and keeps the current filters and page.
- Add [reporting qualification](docs/REPORT_QUALIFICATION.md) for both engines,
  including concurrent users, access changes, cancellation and resource use.

### Changed

- Open [record details](docs/RESTRICTED_READS.md#inspect-a-record) in a
  labeled form or JSON. Recheck the visible snapshot before copying a field.
- Inspect approved columns, indexes and foreign keys. Follow complete
  column mappings to referenced rows in the [workspace](docs/RESTRICTED_READS.md#structure-and-relationships).
- Filter and sort approved fields on the database server. The grid uses
  UTC dates, appends visible primary key columns to break ties and warns
  when order can change. See [filter and sort](docs/RESTRICTED_READS.md#filter-and-sort).
- Browse approved tables and views in pages of 50 rows by default. Choose
  columns, resize them and inspect bounded text segments when a supported
  primary key is visible. See the [reader guide](docs/RESTRICTED_READS.md#browse-rows).
- Require explicit column grants for native data reads. Review existing
  reader accounts and invoker views before upgrading. See the
  [column policy](docs/RESTRICTED_READS.md#column-policy-and-upgrade).
- Pin the Srijika CLI to 0.20.0 for workspace checks.

### Compatibility and opt-in features

- The native service requires the v3 control store. Use an
  [offline copy](docs/CONTROL_STORE.md) for supported legacy or native
  v1/v2 upgrades. Keep the previous image, storage and keys for rollback.
- [PostgreSQL record changes](docs/RECORD_CHANGES.md) use a separate
  restricted login and explicit authorization for individual edits and
  bounded CSV or JSON imports. Both are disabled without
  `DBMASON_RECORD_GRANTS`. The read workspace remains read-only.
- Stable installations remain on v0.2.1. Release and deployment require
  [separate verification and approval](docs/RELEASE_PROCESS.md).

## [0.3.0-rc.1] - 2026-12-23

### Release candidate

- Package the Rust service and React client together. Use saved connections for
  PostgreSQL 17 and MySQL 8.4 with a private, single-writer SQLite control store.
- Add native owner setup, roles, optional second factors, audit review, access
  previews and bounded read-only browsing. Review engine-specific limits in
  the [candidate guide](docs/NATIVE_GUIDE.md).
- Rehearse offline migration and recovery for the published v0.2.1 image and
  source build ce664e6. Keep live data and the original deployment separate.
- Verify rebuilt Linux amd64 and arm64 images, production dependencies,
  provenance and a fresh installation through a disposable registry.

### Compatibility

This candidate changes the service port, control schema, authentication and
browser routes. See the [recovery checks](docs/RECOVERY_DRILL.md) before
planning a switch. Each installation requires separate authorization.
The published stable channel remains on v0.2.1.

## [0.2.1] - 2026-07-22

### Fixed

- Make `/api/health` validate the runtime environment, initialize migrations,
  probe the control-plane schema, and return a detail-free `503` when readiness
  fails, so container orchestrators cannot route traffic to a broken instance.
- Deduplicate readiness work and briefly cache only its boolean result, limiting
  unauthenticated health traffic without retaining sensitive failure details.

## [0.2.0] - 2026-07-22

### Added

- Isolated MySQL 8.4 adapter with canonical `user@host` accounts, database and
  lifecycle management, allowlisted access reconciliation, native
  observability, and guarded data/SQL workspace.
- Dedicated pinned MySQL Docker harness, real-server integration tests, and a
  serial Chromium lifecycle suite independent of the PostgreSQL harness.
- Engine-discriminated API metadata, capability-driven UI, adapter extension
  guide, and workflows for hosted CI, CodeQL, and multi-platform GHCR
  publication with SBOM and provenance.
- Fail-closed third-party provenance generation for the frozen production
  dependency graph, traced standalone runtime, Next.js compiled dependencies,
  and native libSQL/SQLite closure.

### Security

- Reject dangerous MySQL global, grant-option, role, proxy, routine, cross-
  schema, developer, and system/current-account workspace or lifecycle paths.
- Pin vetted resolved MySQL addresses while preserving TLS SNI and hostname/IP
  identity verification.
- Cap ordinary manager JSON bodies at 64 KiB and workspace bodies at 256 KiB;
  keep transient credentials out of persistence, audit records, and caches.
- Enforce zero-known-vulnerability dependency resolutions and mechanically
  prohibit both PostgreSQL and MySQL drivers in presentational UI.
- Disable unused image optimization, exclude its native optional chain and
  leaked test helpers from the standalone runtime, and enforce that boundary
  in CI and container builds.
- Require and validate the exact public origin in production, configure Payload
  CORS/CSRF and secure-cookie behavior from it, enforce 12-character account
  passwords across bootstrap/change/reset paths, and add defensive response
  headers.
- Restore authenticated top-level navigation by supplying the validated origin
  only when the read-only server render has no `Origin` header; preserve every
  caller-supplied origin so foreign-origin requests are not normalized into
  trusted requests.

### Changed

- Replace shared PostgreSQL-shaped database summaries with strict,
  engine-specific PostgreSQL and MySQL variants.
- Keep PostgreSQL catalog and observability snapshots available when a database
  is removed concurrently while its privileges or size are being sampled.
- Display exact running version, AGPL license, and corresponding-source URL in
  network-served builds.

## [0.1.1] - 2026-07-22

### Security

- Pin transitive `sharp` to 0.35.3 to address GHSA-f88m-g3jw-g9cj.
- Update the production image to the current Node.js 24 LTS Alpine image and
  pin its multi-platform manifest digest.

## [0.1.0] - 2026-07-21

### Added

- Initial PostgreSQL control-plane milestone.
- Encrypted saved connections, database and login-role creation, allowlisted
  permission presets, lifecycle controls, audit events, observability, and a
  guarded read-only data workspace.
- SQLite-backed Payload control plane, Docker deployment, real PostgreSQL 17
  integration tests, Chromium end-to-end tests, and operator documentation.

[Unreleased]: https://github.com/bestmaa/dbmason/commits/main/
[0.3.0-rc.2]: docs/NATIVE_GUIDE.md
[0.3.0-rc.1]: https://github.com/bestmaa/dbmason/compare/v0.2.1...v0.3.0-rc.1
[0.2.1]: https://github.com/bestmaa/dbmason/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/bestmaa/dbmason/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/bestmaa/dbmason/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/bestmaa/dbmason/releases/tag/v0.1.0
