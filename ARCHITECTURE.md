# DBMason architecture

The [candidate topology](docs/NATIVE_IMAGE.md) serves the web bundle
and API from one Rust process with a separate offline migration utility.
The following topology describes the stable Payload deployment.

## Goals

DBMason is an open-source, browser-based database access manager with four priorities:

1. Safe user, role, database, and permission management.
2. A small self-hosted footprint and one application container.
3. A replaceable frontend with no business logic inside presentation components.
4. Engine boundaries that allow MySQL and other databases without redesigning the product.

PostgreSQL and MySQL are implemented in v0.2.0. SQLite stores the control plane;
managed servers remain authoritative for databases, principals, and grants.

## Runtime topology

```text
Browser
  |
  | same-origin HTTPS
  v
Next.js + Payload process
  |-- custom product UI
  |-- Payload authentication/RBAC
  |-- custom manager endpoints
  |-- AES-GCM credential vault
  |-- SQLite control plane
  |
  | on-demand engine client (bounded globally)
  v
Managed PostgreSQL and MySQL server(s)
```

There is no Go service, no MongoDB sidecar, no permanent pool per saved server, and no background catalog polling.

## Dependency direction

```text
Presentational UI
        ^ props and callbacks
Connector (only client boundary)
        ^
Controller hook
        ^
Browser API service
        ^ HTTP
Payload endpoint
        ^
Application service/use case
        ^ ports/contracts
Domain
        ^
Infrastructure adapters
  |-- Payload/SQLite
  |-- credential vault
  |-- PostgreSQL
  `-- MySQL
```

Dependencies point inward. Domain contracts do not import React, Next.js,
Payload, `pg`, or `mysql2`. PostgreSQL and MySQL SQL stays inside its own
adapter. The engine registry is the only concrete construction boundary.

## Frontend architecture

The product UI owns first-owner setup, sign-in, optional authenticator
enrollment/disable, and the database workspace. Authenticated setup and ordinary sign-in return to `/`.
The branded `/admin` control center is reserved for application-user
administration, access profiles, connection metadata inspection, account
settings, and audit inspection. It keeps Payload's access-controlled CRUD
views behind DBMason navigation and styling; hiding framework branding is a
product presentation choice, not a security boundary.

```text
DatabaseManagerConnector
  -> useDatabaseManager
      -> useResourceCreation
      -> usePrincipalManagement
      -> useConnectionRemoval
      -> useConnectionDetails
      -> useObservability
      -> useDatabaseWorkspace (engine strategy)
      -> browser API clients
  -> DatabaseManagerView(props)
      -> ConnectionRail(props)
      -> WorkspaceHeader(props)
      -> ResourcePanel(props)
          -> ObservabilityPanel(props)
          -> DataWorkspacePanel(props)
      -> dialogs(props)
```

Rules enforced by ESLint and `scripts/check-source-lines.mjs`:

- Presentational UI imports no hooks, services, Payload, `pg`, `mysql2`, or navigation APIs.
- UI owns no `useState`, `useEffect`, reducer, storage, fetch, or domain validation.
- The connector calls one composed hook and spreads its result into the view.
- Hooks own React state/effects and orchestration.
- Browser services own HTTP and browser APIs such as clipboard.
- Every handwritten frontend TypeScript and stylesheet is at most 250 physical lines.
- Explicit `any` is an error. External values begin as `unknown` and are validated.

## Control-plane data

### `users`

Payload authentication plus application roles:

- `owner`: account and system administration
- `admin`: users and manager configuration
- `operator`: database mutations
- `viewer`: read-only inventory

The first account is promoted to owner. Roles are saved into the Payload JWT to make checks cheap.

### `database-connections`

Stores only connection metadata and a versioned encrypted credential envelope:

- public UUID, display name, engine
- host, port, maintenance database, administrator username
- TLS mode and optional external endpoint display metadata
- status, last health time/latency, server version
- creator relationship
- AES-256-GCM envelope (never readable through collection access)

Remote databases and roles are never mirrored here. Connection passwords are never returned to the browser.

Principal database access is inspected live when an authenticated user opens
an account's access dialog. Viewers and protected principals receive the same
read-only inventory; only owner/admin/operator roles can mutate manageable
principals. It is not inferred from the last DBMason action and is not
persisted in SQLite. The typed inventory separates an exact direct preset
match from immediately effective access and access that may become available
through role switching. `PUBLIC`, inherited membership, ownership, privileged
role attributes, global, and proxy sources remain explicit. Partial,
grant-capable, wildcard, unmodelled ACL classes, privileged, or unreadable
shapes are `custom` or `unknown`, never silently reduced to `read` or `none`.

PostgreSQL inspection is bounded to 64 databases, one short catalog read per
connectable database, a three-second statement timeout, and a ten-second
overall scheduling budget. MySQL inspects at most 128 schemas and 256
database-grant rows in one bounded connection and treats unresolved `%`/`_`
database grant patterns conservatively. Each engine has a separate
single-active, four-waiter
inventory limiter so read-only topology scans cannot consume the manager's
general operation capacity. A capped or inaccessible row is returned as
`unknown`; raw ACLs, grant text, object names, grantors, and engine errors are
never returned.

The native PostgreSQL inspector is separate from the shipped inventory.
Owners and admins can submit one exact target through the saved connection
API. Its fixed query runs in a read-only transaction with the catalog search
path and a three-second statement timeout. It checks the saved identity,
database and revision, returns up to 17 checks and never enumerates object
names. One inspection can run with four callers waiting up to two seconds.
The database phase has a seven-second deadline. Membership discovery stops
after detecting more than 64 roles including the subject. More than 256 ACL
entries on any requested object also makes the result unknown.

Privilege functions supply immediate and grant-option evidence. ACL sources
use the engine defaults for null ACLs. The inspector evaluates candidate roles
reachable via SET without changing the session role. Only scope, privilege,
booleans, source categories and coverage leave the adapter. The audit trail
records the connection reference and outcome without role or object names.
The transient reader and the shipped inventory keep their own access rules.

The native MySQL inspection accepts a user and exact account host separately.
It uses a dedicated one-active, four-waiter limit and a seven-second database
deadline. Fixed queries in a read-only transaction check CURRENT_USER() and
the management database independently of the named grant target. The server
returns direct privileges, scope and role indicators, and the resolved
inspection identity. Object names and raw grant rows stay out of responses.
Only owners and admins have access to this command. One database and up to
256 database grant rows are inspected. An extra row signals incomplete
coverage. Unreadable metadata and unsupported case-folding modes fail closed.
No inspection can enable lifecycle actions or substitute for a reader login.

The checkAction command reuses the bounded inspectors for one named operation.
Owners, admins and operators may request this projection. The service checks
the role and connection revision on both sides of inspection and returns only
the requested identity, relevant evidence and a timestamp with separate
application capabilities. Missing evidence takes precedence over denial.
Only complete evidence with all prerequisites met yields Allowed. No mutation
accepts this result as authorization. The audit event omits the target names.

The matrix command accepts up to eight distinct exact accounts for one saved
revision, database and table. PostgreSQL targets must also share a schema and
optional sequence. It reuses one inspector permit and the per-account budgets
within a ten-second scan deadline. Each account gets its own read-only
inspection and timestamp. A clipped scan leaves unresolved rights unknown.
The browser pages the result locally and expires it after one minute.
All authenticated roles may compare projected evidence. Full grant reports,
management-session details, raw catalog rows and mutation controls stay out of
the comparison. Direct patterns describe scope, never mutation inputs.

The native grantPlan command reviews one explicit table grant or revoke.
It accepts SELECT, INSERT, UPDATE and DELETE as typed values. A fixed catalog
read returns the existing direct privileges, wider grants and dependencies.
The plan reports the exact difference and leaves all other rights alone.
An already satisfied request issues no confirmation. Only the local audit
records are written. No execution endpoint accepts the validated response.

The bounded in-memory confirmation registry holds a random one-use reference
for up to 120 seconds. Its digest binds the session, actor and roles, saved
connection and revision, engine, resolved address, operation, exact scope and
live catalog evidence. A recheck takes the reference before inspecting, checks
its age again after reading and compares the fresh digest. Both requests
check the actor and revision before and after the remote read. Audit events
link preview and rejection by fingerprints without exposing names or proofs.
A restart invalidates outstanding reviews.

PostgreSQL checks the management identity, ownership or superuser authority,
role protection, grant options and catalog revisions. The reviewed table must
be permanent, without inheritance, row security or column ACLs. MySQL requires
an exact account, a visible nonpartitioned InnoDB table, known direct grants,
and direct global authority for the selected right with grant option.
Role links, proxy paths, partial revokes, ambiguous database grants and target
column grants block a review. One inspection permit and a ten-second deadline
bound the read. No transaction or lock is retained between requests.

The native postgresGrants command has a separate review and apply flow.
Owners and admins can review up to twelve distinct direct rights for one
role and one database on PostgreSQL 17 or later. The manager must be able
to inspect protected catalogs and be the object owner or a superuser. The
adapter accepts CONNECT or CREATE on a database, USAGE or CREATE on a schema,
SELECT, INSERT, UPDATE or DELETE on a table, and USAGE, SELECT or UPDATE on
a sequence. Granting database CREATE requires its own review and a separate
confirmation because the role can then create more schemas. No operation
sets CREATEDB. Existing presets and the read-only grantPlan are unchanged.

Each future table or sequence step names one schema and the role that will
create the objects. Choose the role active when DDL runs, including any
role selected by SET ROLE. The manager must be that creator or a superuser.
The creator must have CREATE on the schema. A conflicting global default
blocks the step. PUBLIC access is displayed separately from direct rights.
Removing a default leaves grants on previously created objects intact.

A single-use review binds the ordered request and current catalog revisions
to the actor, session and saved server. Confirmation checks them again under
a transaction advisory lock for the role. Each change runs inside a savepoint
and is checked before the next. A failed change stops the batch and earlier
successful changes can commit. A fresh connection reads rights again to
report applied, skipped, outstanding or unknown outcomes. Reinspect unknown
results before retrying. Each database needs its own review and commit.

The native mysqlGrants command accepts up to twelve distinct steps for one
exact user, host and database. Owners and admins can change SELECT, INSERT,
UPDATE or DELETE at database or table scope, the first three at column scope,
and EXECUTE on one procedure or function. A complete % account host requires
attention because it may match remote clients. Partial host wildcards are
rejected. Database changes escape underscores and require the standard
wildcard mode. Ambiguous grants and conflicting table and column changes
block the whole preview. A table revoke is rejected when the same privilege
exists on a column of that table.

The management account must have the selected global privilege and grant
option. Protected targets include locked accounts, global or grant-option
holders and accounts connected to roles or proxies. Each review binds live
catalog evidence and the ordered changes to the actor, session, connection
revision and server. Confirmation consumes the review, takes a named lock
for the account name and rechecks the batch before each statement. Each
write has a separate audit intent and result linked to the review.

MySQL commits permission statements independently. A failure stops later
writes. There is no compensating grant. After dropping the write connection,
a fresh session acquires the lock and checks the requested rights. The result
distinguishes applied, unchanged, remaining and unknown steps, with wider
access shown separately. If verification fails, inspect the server again.
Every retry requires a new preview.

Per-database URL templates combine this non-secret endpoint metadata with a
selected standard login from the live snapshot. The saved administrator secret
is not decrypted. A restricted account password may be entered transiently in
the browser for a one-time clipboard copy, but the rendered URL keeps a
`PASSWORD` placeholder and the password is never persisted. Only owners and
admins receive the details action; connection-list responses redact external
endpoint metadata for operators and viewers.

The data workspace does not reuse the saved administrator password for user SQL.
Its selected database, restricted engine principal, and password are
request-scoped inputs. The password stays in React state for the active browser
tab, is cleared on disconnect/connection change, and is never written to SQLite
or audit data.

### Connection doctor

In Overview, owners and admins can run a read-only diagnostic against a
saved connection. Use the application login to reproduce the service's
access. The saved management login tests only its own permissions. The
host and port come from the saved revision. MySQL requires the exact
expected account host, including a literal percent sign for a wildcard
account. It is checked against the authenticated session.

The native doctor command requires an explicit DATABASE_HOST_ALLOWLIST.
It rejects prohibited addresses, resolves the endpoint once and uses the
same address for the TCP and database checks. The saved TLS mode applies.
Only verify-full checks the certificate chain and server name. A two-second
queue limit, one active inspection per engine and a ten-second probe
deadline bound the work. Connection details, credentials, object names,
queries and server errors stay out of reports, clipboard text and audit
messages. An application password is request-scoped. The server rechecks
the saved revision and management access before returning the report.

Each check is passed, failed, skipped or unknown. An earlier failure
prevents dependent checks. An unavailable catalog is inconclusive.
A database access denial does not establish whether the database exists.
The doctor reads fixed catalog queries in a read-only transaction. It
never runs migration statements, advances a sequence or applies a grant.

PostgreSQL checks schema existence, USAGE, table creation and database
CREATE independently. Optional sequence access checks permission to obtain
a value. The migration summary covers creating objects in an existing
schema on a writable target. New schemas and ownership of existing objects
are separate concerns. MySQL checks direct global and database rights for
CREATE, ALTER, INSERT and INDEX. Active roles, ambiguous wildcard coverage,
partial revokes, unsupported name matching and oversized inventories leave
coverage unknown. Neither summary guarantees an arbitrary migration.

### Provisioning an application schema

On a saved PostgreSQL 17 or later connection, an owner or administrator can
open Permissions, select PostgreSQL schemas and load an application database.
The native schemas command reads 25 non-system schemas per page. It shows
the owner, the management account's effective USAGE and CREATE rights, and
direct privileges with grantors and grant options. An access list with more
than 32 entries is marked unavailable. MySQL has no separate schema action.

Enter one unused schema name and the exact existing owner role. The saved
manager needs database CREATE and permission to SET ROLE to the owner.
System and privileged owners, reserved namespaces, templates and custom
default schema grants are rejected. The single-use preview expires after
two minutes. Confirmation checks the actor, saved revision, database and
owner again under a transaction lock for the schema name. Creation fails
on a collision. The transaction verifies the owner and owner-only access
list before commit. No existing schema is transferred, dropped or altered.

If the application runs CREATE SCHEMA on every startup, provisioning once
may still leave startup failing its database CREATE check, even with IF NOT
EXISTS. Run schema DDL as a deployment migration with a separately authorized
role and disable startup DDL for the restricted runtime login. Grant that
login only the schema USAGE and object rights it needs. Provisioning changes
neither database CREATE nor the CREATEDB role attribute.

### `access-profiles`

The collection stores engine-specific templates. Upgrading preserves the four
legacy presets and existing grants. In Permissions, expand Change permissions
and choose Load access profiles. The native planner offers three optional
version 1 profiles and up to 64 saved templates for the selected engine.

| Profile | PostgreSQL | MySQL |
| --- | --- | --- |
| Schema maintainer | USAGE and CREATE in one existing schema. Requires existing database access. | CREATE and INDEX on the selected database. |
| Migration | Database CONNECT plus schema USAGE and CREATE. Run migrations as the role that will own newly created objects. | Database CREATE, INSERT, ALTER and INDEX. This includes insertion into existing tables. |
| Runtime | CONNECT, schema USAGE and SELECT, INSERT, UPDATE and DELETE on a named table. A named sequence can receive USAGE. | SELECT, INSERT, UPDATE and DELETE on a named table for one exact account and host. |

PostgreSQL runtime reviews can optionally include defaults for one creator.
This covers all future tables and sequences that creator makes in the selected
schema, including when acting through SET ROLE. Leave the creator empty to
exclude defaults. No profile grants database CREATE on PostgreSQL, changes
ownership or grants CREATEDB. MySQL has no nested schema, sequence grant or
creator scope. Its two DDL profiles affect the entire database and omit DROP.
Existing rights are additive. Inspect wider access before choosing a runtime
identity. A profile cannot restrict an already privileged login.

A saved template's engine and level determine the available scoped steps.
PostgreSQL Connect offers CONNECT. Read and Write offer a named table, with
CONNECT, public schema USAGE and optional sequence access on PostgreSQL.
These are explicit subsets of the legacy presets. MySQL Connect and the broad
Developer presets have no scoped apply action. The original preset workflows
retain their existing behavior.

The server builds the ordered steps from fixed rights. Names, descriptions
and codes never supply SQL. The displayed revision identifies the recipe
version, engine, template contents and timestamps. A review binds the full
revision and target to the live grant evidence. Any field change clears the
local review. Confirmation and each write recheck the stored revision.
Editing or removing a template invalidates outstanding plans and leaves
existing accounts unchanged. Refresh profiles to start another review.
Use the per-step report to reconcile interrupted applications.

### `audit-events`

Append-only intent/result records:

- request ID, actor, connection, action, target
- `requested`, `succeeded`, or `failed`
- duration and a sanitized error code

Passwords, raw DSNs, cookies, SQL statements, stack traces, and raw database-engine errors are forbidden.

## PostgreSQL execution

`PostgresEngine` implements the engine-neutral `DatabaseEngine` contract.

Each operation:

1. Acquires one slot from the global concurrency limiter.
2. Creates a `pg.Client` with connection/query/statement timeouts.
3. Connects to the maintenance or selected database.
4. Executes only a typed, allowlisted operation.
5. Closes the client in `finally` and releases the slot.

Two hundred saved connections therefore create zero idle PostgreSQL sockets.

Server-level actions use the maintenance database. Schema/table grants open a separate connection to the target database. `CREATE DATABASE` deliberately runs outside a transaction because PostgreSQL requires it.

Identifiers cannot be query parameters. The adapter rejects empty/NUL/over-63-byte names and quotes every identifier by doubling embedded quotes. No administration endpoint accepts arbitrary SQL or a client-provided privilege token outside the typed allowlist. The sole SQL-text endpoint is the separately authorized, transient-role, read-only workspace described below.

Generated role passwords use 24 cryptographically random bytes encoded as base64url. They are returned once, held only in transient hook state, and never stored or audited.

Before any existing-role access, login, password-rotation, or drop mutation, the PostgreSQL adapter recursively expands `pg_auth_members`. It rejects the active management role and every target whose membership closure contains that role, a `pg_*` role, or a role with superuser, `CREATEDB`, `CREATEROLE`, replication, or `BYPASSRLS`. All membership edges are treated as unsafe here, including PostgreSQL 17 `SET`-only membership, so lifecycle actions cannot reveal or enable a credential that can assume elevated access.

Role creation compensates earlier grants and drops the new role if a later target fails. Access replacement validates the target before revoking current grants and clears partial new grants on failure. PostgreSQL cannot atomically transact across multiple databases, so these paths deliberately fail closed and are covered against the real test server.

## MySQL execution

`MysqlEngine` implements the same engine-neutral contract under
`infrastructure/mysql/`; it does not import or rewrite PostgreSQL SQL. Accounts
are canonical `user@host` identities throughout transport, inventory,
lifecycle, audit targets, and workspace authentication. MySQL identifiers are
validated against its 64-byte limit, account user names against 32 bytes, and
the account host is always explicit. A whole `%` host is accepted but produces
a network-boundary warning; partial host wildcards are rejected.

MySQL operations use short-lived `mysql2` connections under an eight-active
global limiter, a 20-second hard deadline, five-second connection and lock
waits, `multipleStatements: false`, and UTF-8/big-number-safe decoding. Host
resolution passes through the same SSRF/allowlist policy as PostgreSQL. The
custom socket connects to the vetted resolved address while preserving the
configured hostname for TLS SNI and verification; `verify-full` also performs
an explicit post-handshake identity check, including literal-IP SANs.

MySQL has no PostgreSQL-style database owner and no per-database `CONNECT`
privilege. Database creation therefore takes no owner, and the `connect` preset
leaves an account authentication-only with an explicit warning. Before an
existing-account mutation, the adapter rejects the current/system account,
global privileges, any schema/table/column/routine grant option, either side of
a role edge, and either side of a `PROXY` edge. This prevents password rotation,
unlock, or access changes from exposing an indirectly elevated identity.

Access replacement first inventories direct schema, table, column, and routine
grants for the selected database, validates their shapes against reviewed
allowlists, revokes those direct grants, then applies the requested database
preset. Unsupported grant shapes stop before any change. MySQL cannot wrap DCL
in a rollback transaction, so a mid-reconciliation server failure can leave
less access than before; it must never leave unvalidated extra access. Global,
role-derived, or proxy-derived grants are protected rather than rewritten.

## PostgreSQL observability

Observability is an on-demand, read-only PostgreSQL statistics snapshot. It opens one bounded client, begins a short `READ ONLY` transaction, selects a consistent statistics snapshot, and closes the client. There is no background polling or control-plane metrics history.

The adapter exposes engine-neutral typed data backed by PostgreSQL 17 views and functions:

- connection use and configured/reserved capacity
- active, idle, waiting, lock-blocked, and long-running session counts
- per-database cumulative transactions, cache hits, temporary bytes/files, deadlocks, recovery conflicts, checksums, sessions, and size
- cluster `pg_stat_io` operation counters and optional timing
- server start time, primary/replica state, and tracking settings

The observability UI renders the `pg_stat_io` read, write, cache-hit, eviction, writeback, extend, fsync, and reuse counters. When `track_io_timing` is enabled it also renders cumulative read, write, and fsync timing; otherwise the timing state remains explicitly unavailable.

PostgreSQL counters remain decimal strings at the API boundary so long-running totals are not truncated by JavaScript's safe-integer limit. The sampler connection is removed from displayed connection/activity counts. Statistics can lag by roughly one second, and cumulative counters are not presented as per-second rates.

Full session-state fields require the connected PostgreSQL administrator to be a superuser or inherit `pg_read_all_stats`. Without that remote privilege, DBMason returns an explicit unavailable activity section rather than partial zeroes. I/O timing is likewise marked unavailable when `track_io_timing` is off.

Core PostgreSQL SQL does not expose reliable host/container CPU percentage, RAM utilization, load average, network throughput, or physical-device utilization. The response therefore contains `hostTelemetry: { status: 'unavailable', reason: 'external-provider-required' }`. A future provider/exporter adapter must supply those metrics; DBMason never relabels active time or query duration as CPU.

## MySQL observability

The MySQL adapter returns a different discriminated snapshot with source
`mysql-server-status`. It reads server uptime/read-only state, configured and
observed connections, `Questions`, `Queries`, bytes sent/received, slow queries,
aborted connections, running threads, temporary disk tables, and visible schema
size/charset/collation. It never fabricates PostgreSQL transactions, cache-hit
ratios, or `pg_stat_io` fields.

Cross-session activity and per-schema connection counts require sufficient
MySQL `PROCESS`/statistics visibility. Missing capability is explicit; only
recognized privilege errors become
`remote-stats-privilege-required`, while unrelated server failures propagate.
MySQL SQL also cannot provide trustworthy host/container CPU or RAM, so the
same external-provider boundary applies.

## Guarded data and SQL workspace

The workspace is available to DBMason owners, admins, and operators, never viewers. Every request supplies a transient database, engine-native principal, and password. For PostgreSQL, the saved administrator connection is used only to verify that the selected role exists and is not the active administrator, a superuser, `CREATEDB`, `CREATEROLE`, replication, `BYPASSRLS`, a role inheriting a privileged/`pg_*` membership, or the direct/inherited owner of the selected database or any non-system relation in it. The actual catalog, browse, and SQL operation connects as the selected restricted login and repeats the safety checks inside that session.

The workspace does not attempt to classify PostgreSQL grammar with regexes. It trims the submitted SQL and removes at most one trailing semicolon, then gives the raw text to `pg-cursor` through PostgreSQL's extended query protocol. It does not interpolate the SQL into a parenthesized wrapper. Extended-protocol preparation accepts one statement, so stacked statements are rejected by PostgreSQL, and DBMason rejects statements that return no row fields. Relation browsing uses the same cursor boundary with quoted relation identifiers and parameterized paging values.

Every operation starts `BEGIN READ ONLY`, sets a five-second statement timeout, one-second lock timeout, eight-second idle-in-transaction timeout, 4 MiB `work_mem`, and `row_security = on`, and ends by issuing `ROLLBACK` on both success and failure. The cursor fetches the requested maximum plus one row, allowing DBMason to report truncation without accepting an unbounded result. PostgreSQL's read-only transaction remains the write boundary for writable CTEs, functions, DDL, or other server-parsed paths.

Catalog discovery returns only non-system relations for which the transient role has schema `USAGE` and relation `SELECT`. Relation identifiers use the existing validation/quoting boundary; paging values and row limits are parameters. PostgreSQL permissions and row-level-security policies remain authoritative.

Ordinary manager JSON request bodies are capped at 64 KiB; credential-bearing
workspace bodies have a separate 256 KiB cap. Other fixed bounds are 32,768 SQL
characters, 500 catalog relations, 200 result rows, offset at most 100,000,
32,768 characters per cell, and about 1 MiB of serialized rows. Oversized
cells/results are marked truncated. A dedicated limiter permits two active
workspace operations and eight waiting operations, with a three-second queue
wait; it supplements the global engine limiter. A seven-second hard operation
deadline destroys the workspace socket if the normal engine timeout path does
not finish.

Cell truncation happens after the PostgreSQL driver decodes a datum. Consequently, one exceptionally large PostgreSQL datum can allocate more input memory before its displayed value is reduced to 32,768 characters; the cell and serialized-response limits are not an absolute peak-input-allocation bound. PostgreSQL-side resource policy remains necessary.

Workspace passwords, submitted SQL, and returned data never enter audit records; audits contain only the actor, action, safe principal/database/relation target, outcome, duration, and sanitized code.

### MySQL workspace mapping

The MySQL workspace follows the same request, audit, row, response, concurrency,
and hard-deadline contract, but uses engine-native enforcement. It authenticates
as the selected `user@host`, verifies `CURRENT_USER()`, rechecks the actual
session's `SHOW GRANTS` through a fail-closed allowlist, sets a five-second
`max_execution_time` plus one-second lock waits and 4 MiB temporary-table limits,
then starts `START TRANSACTION READ ONLY`. Multi-statements remain disabled and
only row-returning results are accepted through a one-row-high-water streaming
path.

The MySQL workspace permits only `USAGE` plus directly scoped
`SELECT`/`SHOW VIEW` and data-write grants; the read-only transaction contains
the latter. It rejects global, grant-option, role/proxy-linked, DDL, routine,
trigger, event, temporary-table, and lock-capable accounts across all schemas.
This check runs both through the saved administrator and again after transient
login to narrow the preflight/login race. A later external grant can still
change native authority, so dedicated least-privileged accounts remain the
operational boundary.

MySQL `READ ONLY` does not make stored functions/procedures or plugins a process
sandbox. Routine execution is rejected because external side effects cannot be
rolled back. Temporary tables are also disallowed: MySQL permits some temporary-
table writes in read-only transactions. Catalog browsing is limited to tables
and views in the selected database; native grants can still allow a safe query
to read another explicitly qualified schema, so the selected database is not a
confidentiality boundary.

## Access preset behavior

| Preset      | PostgreSQL                                                              | MySQL                                                                        |
| ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `connect`   | Database `CONNECT`                                                      | Authentication-only; MySQL has no database `CONNECT` grant                   |
| `read`      | `CONNECT`, schema `USAGE`, existing table `SELECT`, sequence read       | `SELECT`, `SHOW VIEW` on the database                                        |
| `write`     | Read plus table insert/update/delete and sequence usage/update          | Read plus `INSERT`, `UPDATE`, `DELETE`                                       |
| `developer` | Schema create plus all existing public-schema table/sequence privileges | `ALL PRIVILEGES` on the database; intentionally ineligible for workspace use |

The adapter attempts future-object grants using `ALTER DEFAULT PRIVILEGES FOR ROLE <database owner>`. If the connected administrator cannot alter that owner's defaults, the operation returns a warning rather than pretending future objects are covered.

The PostgreSQL preset mapper currently targets the `public` schema. MySQL maps
its database directly to a schema-level grant. A later visual access planner
will discover engine-specific object owners/scopes, show a dry-run plan, and
apply per-step results.

## API surface

```text
GET  /api/health
GET  /api/db-manager/v1/connections
POST /api/db-manager/v1/connections
POST /api/db-manager/v1/connections/:id/test
GET  /api/db-manager/v1/connections/:id/snapshot
GET  /api/db-manager/v1/connections/:id/observability
GET  /api/db-manager/v1/connections/:id/principals/:name/access
POST /api/db-manager/v1/connections/:id/databases
POST /api/db-manager/v1/connections/:id/principals
POST /api/db-manager/v1/connections/:id/principals/:name/access
DELETE /api/db-manager/v1/connections/:id/principals/:name/access
PATCH /api/db-manager/v1/connections/:id/principals/:name/login
POST /api/db-manager/v1/connections/:id/principals/:name/password
DELETE /api/db-manager/v1/connections/:id/principals/:name
DELETE /api/db-manager/v1/connections/:id
POST /api/db-manager/v1/connections/:id/workspace/catalog
POST /api/db-manager/v1/connections/:id/workspace/rows
POST /api/db-manager/v1/connections/:id/workspace/query
```

Payload custom endpoints are not authenticated automatically. Every manager
endpoint explicitly authenticates; mutation and workspace endpoints also
enforce their application-role allowlist. Request bodies are parsed from
`unknown` with Zod, ordinary manager bodies are rejected above 64 KiB, and
workspace bodies above 256 KiB. Every response uses `Cache-Control: no-store`,
and infrastructure errors become safe response codes. Observability is
available to every authenticated application role, while workspace endpoints
allow only owner, admin, and operator.

`GET /api/health` is the only unauthenticated operational endpoint. It validates
the runtime environment, initializes Payload and production migrations, and
performs one read against the control-plane user schema. It returns only
detail-free `ok` or `unhealthy` JSON. Concurrent checks share one probe and only
the boolean outcome is cached for five seconds, limiting public probe traffic
without retaining error details. It does not probe target databases or claim
host CPU/RAM health.

Local API calls acting for a user use `overrideAccess: false`. Intentional system writes (encrypted connection records and audits) use privileged Local API only after explicit endpoint authorization and thread `req` through nested operations.

### Origin and server-rendered authentication boundary

`DBMASON_PUBLIC_URL` is mandatory in production and is parsed as one exact
origin. Payload CORS, CSRF, and secure-cookie configuration derive from that
validated value; non-loopback production origins must use HTTPS.

Top-level browser navigations normally omit `Origin`. The read-only product
home Server Component therefore builds a separate authentication-header set
and fills an absent `Origin` with the validated configured origin before its
Payload current-user lookup. It does not overwrite any supplied `Origin`, so a
foreign origin still reaches Payload unchanged and fails its normal trust
check. Mutation and workspace endpoints do not use this navigation fallback:
they continue to require explicit endpoint authentication, role authorization,
and Payload's exact-origin CSRF boundary.

## Adding another database engine

An engine must implement the same domain contract and register in the engine registry:

```text
testConnection
getSnapshot
getObservability
loadWorkspaceCatalog
browseWorkspaceRelation
runWorkspaceReadOnlyQuery
createDatabase
createPrincipal
setPrincipalAccess
revokePrincipalAccess
setPrincipalLogin
rotatePrincipalPassword
dropPrincipal
```

The frontend consumes neutral concepts: connection, database, principal, capability, access level, observability snapshot, and guarded workspace result. Engine adapters map those concepts to PostgreSQL roles, MySQL users, or future terminology. Engine capability flags control which UI actions appear.

The MySQL implementation followed this boundary: its driver, identifiers,
account safety, SQL, grant reconciliation, observability, workspace, limiter,
Docker harness, and real-server tests live in MySQL-owned files. A future engine
must follow the same rule—not change PostgreSQL SQL or bypass Payload auth, UI
boundaries, credential encryption, audits, or endpoint semantics.

## Resource model

- One Node/Payload application replica when using SQLite.
- SQLite on a local persistent volume, never a shared network filesystem.
- Generated migrations are committed and passed through `prodMigrations`, so a production container applies pending schema changes before Payload finishes initializing.
- The Next.js build targets an ignored scratch SQLite file, preventing build-time initialization from touching development or production control-plane data.
- SQLite WAL is enabled with full synchronization, a 16 MiB journal limit, and a five-second busy timeout.
- Manual refresh and post-mutation refresh only; no fleet-wide polling.
- Observability loads only when its tab is opened or manually refreshed; snapshots are not persisted.
- Workspace credentials/results live only in the active browser state and bounded request/response lifecycle.
- Live remote catalog data is not cached in SQLite.
- On-demand PostgreSQL or MySQL clients, with a per-engine global cap of eight concurrent operations.
- Workspace operations also use a dedicated two-active/eight-waiting limiter and a seven-second hard socket deadline.
- Production Next.js standalone output and a non-root container.

If HA or multiple app replicas become necessary, migrate Payload metadata to PostgreSQL before scaling horizontally. Do not share one SQLite file between replicas.

## Security boundaries and known risks

- Saved target hosts create an outbound-network/SSRF surface. The application rejects metadata/link-local, unspecified, multicast, IPv4-mapped, and malformed zone-scoped targets and supports an exact/wildcard `DATABASE_HOST_ALLOWLIST`. Deployment-level egress restrictions remain the final network boundary.
- DNS resolution currently has no independent cancellation deadline. The global eight-operation limiter bounds exposure, but a future resolver timeout should make that bound time-based as well as concurrent.
- TLS `verify-full` is the strongest mode and the default. `require` encrypts without certificate verification. `prefer` tries TLS first and falls back only for the driver's explicit unsupported-TLS response, so it remains a legacy/weaker choice.
- Remote DDL and local audit writes cannot be one atomic transaction. A requested event precedes work and a terminal event follows; interrupted operations may require reconciliation.
- PostgreSQL may grant `CONNECT` to `PUBLIC`. Inventory and revoke results expose this effective access instead of claiming exclusive isolation.
- MySQL account identity includes its host. A `%` account is reachable from any host MySQL/network policy admits; DBMason warns but does not silently rewrite it. Prefer a narrow account host plus TLS, firewall, and server bind policy.
- MySQL has no owner or database `CONNECT` equivalent. Access replacement reconciles only validated direct grants for the selected database; global, role, and proxy paths are protected, and MySQL DCL cannot be rolled back atomically.
- Observability is database-engine telemetry, not host telemetry. Do not grant Docker-socket access to obtain CPU/RAM; use an explicitly scoped external provider.
- A read-only transaction prevents database writes but does not grant confidentiality. The workspace rejects direct and inherited owners of the selected database or its non-system relations, while the transient role's remaining native grants, memberships, and RLS behavior still determine which rows it can see; use a dedicated non-owner, least-privileged login.
- `READ ONLY` is a database-write boundary, not a general-purpose sandbox. Revoke `EXECUTE` on untrusted user functions/extensions because PostgreSQL cannot roll back an external side effect that occurs outside the database.
- Read-only SQL can still consume database resources within the enforced time, concurrency, row, and response limits. In particular, the PostgreSQL driver decodes an individual datum before the 32,768-character display truncation, so the documented cell cap is not an absolute input-allocation ceiling. PostgreSQL-side role/database resource policy remains part of the deployment boundary.
- SQLite supports this single-instance product well, but is not the HA storage option.

See `SECURITY.md` for reporting and operational guidance.

## Near-term roadmap

1. Saved connection editing and administrator credential rotation.
2. Multi-schema/object-owner discovery, dry-run grant plans, and per-step reconciliation.
3. Record the first green hosted CI/CodeQL run for each exact release SHA.
4. Cancellable DNS resolution and configurable CIDR egress policy.
5. Expand MySQL version compatibility and add a real certificate/SAN integration target.
6. Optional Payload PostgreSQL control-plane adapter for HA deployments.
