# Native workspace and local catalog pilot

The native apps use the pinned Srijika CLI 0.20.0 in `apps/web`. The
version 3 [mixed registry](../apps/srijika.workspace.json) lives under
`apps` because the repository root already has a backend declaration.
The stable Payload client stays separate. No database migration is needed
for this CLI upgrade.

After installing the web dependencies, run these from the repository root.

```sh
node scripts/check-native-workspace.mjs
cli=apps/web/node_modules/.bin/srijika
"$cli" workspace graph apps --limit 5 --json
"$cli" context file:src/features/connections/slots/reader/reader.logic.ts --project apps --app web --tokens 500 --compact-v2 --stats --json
```

The context budget is an estimate for one response. Follow the returned
offset and revision when more results are needed. Review the output of
`workspace sync apps --json` before applying a registry change. In 0.20.0
`workspace check apps` and `workspace inspect apps` reject the mixed
`apps` field. The CI check verifies discovery, a clean sync preview and the
graph, then keeps separate web and Rust validation. See the
[upgrade guide](https://srijika.com/docs/workspace-upgrade/).

Decision for #46 and #50, 2026-12-22. Adopt React, TypeScript and the Srijika
feature layout for the new client. Use a native Axum route on Tokio for bounded
engine reads. Keep the shipped application, owner login, encrypted connections,
audit records and deployment entrypoint in place. The launch-key pilot has no access to the
control database. [Account mode](NATIVE_ACCOUNTS.md) runs separately against
an explicit v3 test store. Stopping it restores the previous development workflow.
See the separate [native image rehearsal](NATIVE_IMAGE.md) for packaged startup and verification.

## Reproduce on Linux or WSL

Use Rust 1.97.1 with rustfmt and Clippy, OpenSSL CLI and development headers, pkg-config,
Node 22.22.1 or 24.18.0, pnpm 11.10.0, local Docker and Compose v2.
Reserve loopback ports 25450, 23350 and 39150. From the repository root run

```sh
pnpm install --frozen-lockfile
(cd apps/web && pnpm install --frozen-lockfile && pnpm build)
node scripts/check-native-workspace.mjs
(cd apps/web && node --test tests/changes.test.mjs)
apps/web/node_modules/.bin/srijika backend check apps/api --architecture-only --target rust
(cd apps/api && cargo fmt --check && cargo clippy --locked --all-targets -- -D warnings && cargo test --locked && cargo build --locked)
pnpm exec playwright install --with-deps chromium
node scripts/test-catalog.mjs
```

The test creates private Compose projects with random credentials. It provisions
two disposable catalogs with a visible table and a hidden table each, starts
the API, exercises the UI and removes the verified fixtures. It also exercises
account mode against fresh and migrated SQLite fixtures using both readers. The [connection rehearsal](SAVED_CONNECTIONS.md)
uses dedicated TLS certificates and tests saved credentials and rollback. Inspect any
incomplete setup before retrying. Never point this at an installed server.

## Release checks

After the builds above, run `node scripts/test-release.mjs` for the full
permission and upgrade matrix. For one diagnostic run append `v0.2.1`,
`ce664e6` or `current`. The short command `node scripts/test-catalog.mjs`
defaults to the current layout and prints local diagnostics. Keep raw output
private. The release runner accepts only ordered stage confirmations and a
successful exit. It generates a new key per run and prints fixed labels.
The matrix jobs run independently in CI. Require every baseline to pass on
the candidate revision before promotion. A blocked, failed or skipped stage,
a missing job or an interrupted run leaves the candidate unverified.

The first fixture reproduces PostgreSQL login and table creation in public
with schema creation denied. Independent server reads capture the initial
privileges and verify them again after the browser and API flows. See the
[validation report](VALIDATION_REPORT.md) for upgrade sources and scope.

## Boundaries and decision

- The [hybrid quickstart](https://srijika.com/reference/backend_native_quickstart/)
  produces managed routes, authentication providers, policy and action bindings.
  In a separate clean scaffold with CLI 0.13.0, the Rust bindings check resolved
  the managed read and provider mappings. All six scaffold tests passed. The
  sample schema and generated output stay outside this repository. Consider a
  managed control store only after testing owner scoping and migrations.
- The [native HTTP model](https://srijika.com/reference/backend_rust_http/)
  leaves engine SQL, privileges, cancellation and HTTP errors under our control.
  The architecture-only check validates module boundaries. It supplies no
  runtime auth or policy enforcement. The two macro declarations describe the
  runtime entry point and serialization derive. Keep UI props in Catalog.ui,
  event wiring in its connector and response validation in catalog.api.
- POST /api/v1/session redeems a random 32-byte hex key within five minutes.
  A single operator owns both test logins. The random HttpOnly cookie expires
  after 15 minutes. DELETE revokes it. Login and logout require the exact local
  origin. GET /api/v1/catalog/{postgresql|mysql} checks the session before and
  after reading. Clients cannot supply a host, database, principal or SQL.
- Each adapter uses a separate read-only transaction. PostgreSQL checks schema
  usage and table SELECT. MySQL verifies the authenticated account and uses
  server visibility. A reader should hold only the fixture grants. Names alone
  cannot prove privilege safety. Results stop at 100 objects with a truncation
  flag. Two requests may run concurrently with a five-second deadline.
- Loopback HTTP, local PostgreSQL and MySQL TLS without identity verification
  are restricted to disposable fixtures. Before any production switch require
  verified TLS, per-owner access checks, the existing privilege preflights,
  durable sessions and MFA, audit parity, cancellation under load and a tested
  migration and restore. Keep every write operation on the current path.
- Cargo metadata for Linux reports declared licenses on all resolved packages,
  including MIT, Apache-2.0, Unicode-3.0, BSD and Zlib terms. React is MIT and
  the build CLI is Apache-2.0. Preserve upstream notices and generate a separate
  inventory before distributing a native binary. Existing standalone license
  checks cover the current release only.

## Local measurements

One WSL run with PostgreSQL 17.10 and MySQL 8.4.10. Each path used the same
reader, database and pair of tables. After one warmup, 20 sequential calls per
engine used fresh database connections. Times in milliseconds, nearest rank.

| Path | Startup | Peak RSS KiB | PostgreSQL p50 / p95 | MySQL p50 / p95 | Stalled PG handshake |
| --- | ---: | ---: | ---: | ---: | ---: |
| TypeScript | 396 | 152600 | 34.18 / 37.16 | 9.05 / 10.54 | 5001 |
| Rust release | 37 | 16620 | 18.08 / 19.81 | 13.96 / 15.49 | 5001 |

Use Node with tsx to import both engines and call loadWorkspaceCatalog with the
control config and reader command. Record process uptime after imports and
resourceUsage().maxRSS. Build with cargo build --release --locked and measure
spawn until the first successful HTTP root response, then authenticated GET
through JSON decoding. Read VmHWM from procfs. Point each PostgreSQL port to
a local listener that accepts connections without replying for the timeout
case. The adapter rejects and the API returns an empty 504.

The Node process includes the measurement driver. The adapter does additional
privilege checks and returns richer metadata. The Rust numbers include HTTP.
These observations do not establish overall application throughput. Investigate
MySQL TLS setup cost, pool isolation, active query cancellation after client
disconnect and longer runs before choosing production limits.
