# Qualifying another database engine

Every engine needs its own proposal, owner, threat review and release decision.
A compatible client or protocol gives no evidence for a capability. Start with
an empty operation list. Repeat the review for each supported server version,
driver and deployment mode. Keep production registries unchanged during review.

## Review packet

Record the following in the engine's proposal. A reviewer must be able to
repeat the commands from a clean checkout. Link only sanitized evidence.

| Area | Required evidence |
| --- | --- |
| Identity | Exact engine and version, signed or pinned distribution, driver and license, authenticated principal and effective roles. Verify the wrong account and version fail closed. |
| Namespaces | Resolve the full server, database, schema and object identity. Exercise case folding, quoting, same-name objects, deletion and rename. |
| Permissions | Compare observed visibility against native privileges, including inherited access, ownership, revocation and insufficient metadata. Test the API independently of the UI. |
| Safe browsing | Prove each catalog or row projection with an isolated, least-privilege principal. Cover restricted rows and columns, untrusted identifiers, redaction, ordering and size limits. |
| Cancellation | Bound connection, queue, statement and response time. Prove ownership of cancellation, disconnect cleanup and no residual sessions. |
| Transport | Test TLS certificate chain, hostname, expiry and rotation. Record approved destinations and fail closed on downgrade. |
| Recovery | Document backup scope, encryption, restore compatibility, integrity checks, interruption and rollback on disposable targets. |
| Monitoring | Define counter units, reset behavior, privilege requirements and unavailable states. Verify no statement text, credentials or row data in telemetry. |
| Integration | Isolate dependencies, native SQL and fixtures by engine. Exercise the candidate in a real server and a browser, then rerun PostgreSQL and MySQL regressions. |
| Operations | Document prerequisites, configuration, supported versions, limits, failure categories, credential rotation, disablement and cleanup. |

For each operation record **unavailable**, **demonstrated in isolation** or
**approved for release**. Missing, skipped or expired evidence leaves the
operation unavailable. Only expose a demonstrated operation in its isolated
preview. Every other control stays absent and its direct route denies access.

## Separate MariaDB evaluation

The test-only [adapter](../scripts/engine-review/infrastructure/mariadb.mjs)
uses the MariaDB client inside one pinned Linux amd64 container. It does not
reuse the MySQL driver. The [contract](../scripts/engine-review/contract.mjs)
requires the exact version, principal, namespace, read-only session and
expected synthetic catalog. The only demonstration is listing one visible
table name. Each call repeats the check. It has no production connection path.

On a trusted disposable Linux host, install the repository dependencies and
Chromium. Use a local container runtime. The image reference is pinned to
the reviewed amd64 manifest. Run the following from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
docker pull mariadb:11.4@sha256:2d8656065c956480df99c4ffb304ecf7e351195bff5b46ab8aefaad644dd36dd
node --test tests/engine-review/*.test.mjs
```

The fixture starts a fresh network-disabled server without published ports.
Bootstrap creates synthetic objects and an account with REFERENCES on one
table only. A fixed catalog read uses the local socket, a two-second
statement limit, a one-second lock limit and at most two names to detect
unexpected visibility. Client output is limited to 4 KiB with an eight-second
process timeout. The authenticated loopback preview is temporary and accepts
one observation at a time. Never forward its port or attach a live data volume.

The browser checks the version and sole visible action. Direct calls check
denied paths, methods and identity. Native probes verify denial of private
and visible row reads and a write. Revocation withdraws the capability and
clears the displayed result on the next request. The test emits the server
version, manifest digest, browser version and a negative support flag.
On failure stop the preview, inspect the fixture ID and remove only the
disposable container and its anonymous volumes if cleanup was interrupted.
Rerun from a fresh fixture. No installed database needs a rollback.

The local run demonstrated this catalog projection on MariaDB
`11.4.14-MariaDB-ubu2404` with Chromium `145.0.7632.6`. No other capability
is established. In particular TLS, remote connections, general browsing,
user cancellation, backups, monitoring and privilege changes remain unavailable.

## Release decision

Attach the exact commit, image digest, platform, server and browser versions,
test run links, expected denials, current limitations, operator guide and
rollback drill to a separate release review. Record the approving reviewer,
date, approved version range and explicit operation list. Require passing
PostgreSQL and MySQL checks on that commit and completion of the applicable
[#73](https://github.com/bestmaa/dbmason/issues/73) and
[#87](https://github.com/bestmaa/dbmason/issues/87) gates. A new version,
driver, privilege model or expanded operation list needs new evidence.
A successful test cannot modify the support registry. MariaDB remains
unapproved for release.
