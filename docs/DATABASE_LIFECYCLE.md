# Databases and logins

Use an owner or administrator session in the [native workspace](NATIVE_ACCOUNTS.md).
Select [a saved connection](SAVED_CONNECTIONS.md) and choose **Databases and logins**.
The operation runs on the management endpoint shown in the panel. Verify the
server, management identity, operation and exact target before confirming.
The catalog and reporting logins remain separate.

![Reviewing a PostgreSQL login in an isolated example](images/native-login-preview.png)

## Operations

| Action | PostgreSQL 17 | MySQL 8.4 |
| --- | --- | --- |
| Create database | Optionally choose an existing eligible owner. Leaving this blank uses the management role. | Creates a database with utf8mb4. There is no owner field. |
| Create login | Creates a LOGIN role with a SCRAM verifier. Optional direct CONNECT grants on up to 12 existing databases share the transaction. | Creates the exact user and host with a server-generated password. A host of % allows any matching address. |
| Disable or enable | Changes LOGIN while preserving the password. | Locks or unlocks the exact account. |
| Rotate password | Replaces the SCRAM verifier. | Asks the server for a new random password. |
| Remove login | Lists dependencies across databases. Only an independent role can be dropped. | Inspects grants and object definers. Resolve dependencies separately before removal. |

Login creation does not install an application access preset. Check existing
defaults, including PostgreSQL PUBLIC grants. A MySQL login has no database
CONNECT grant. The form accepts ASCII letters, digits, underscores, hyphens
and dots within engine length limits. MySQL database names exclude dots.
Use the exact lowercase host, a numeric address or an explicit % for MySQL.
Unsupported names or authentication plugins require separate administration.

**Preview operation** reads the live server without executing DDL. A blocked
removal lists up to 100 dependencies. PostgreSQL entries include the database,
catalog, object identifier and dependency type. Review each affected database.
The service never transfers ownership, cascades or revokes unrelated access.
A login lock does not terminate existing sessions.

**Confirm operation** rechecks the actor, connection revision and live target.
Save the password immediately after creation or rotation. The result is shown
once and cleared on leaving the screen. There is no password retrieval endpoint.

## Request and recovery

POST JSON to `/api/v1/connections` using the same-origin account session.

| Field | Value |
| --- | --- |
| action | lifecycle |
| connection | The saved id and revision |
| change | kind, name, optional host, owner or connect array |
| change.kind | createDatabase, createLogin, enable, disable, rotate or dropLogin |
| confirm | Omit for preview. Send the returned proof with the identical change to confirm. |

A preview returns the normalized change and a single-use proof valid for two
minutes. Up to 256 pending previews share process memory. A blocked response
contains dependencies and cannot be confirmed. Only a verified response can
contain a oneTimePassword. Credentials and proof values stay out of the audit.
A conflict requires a fresh preview. A forbidden response can indicate an
elevated account, a role or proxy edge, or insufficient authority.

The manager needs access to the relevant system catalogs. PostgreSQL checks
role metadata, including the row version in pg_authid, and inspects grant
options in up to 12 referenced databases. Uninspectable or excessive scopes
fail closed. MySQL checks the user and privilege catalogs, requires a standard
caching_sha2_password account and rejects mandatory roles. Coordinate other
administrative clients during changes. Advisory locks coordinate cooperating
sessions only.

PostgreSQL rolls back a failed login transaction, including earlier CONNECT
grants. Database creation and MySQL DDL have independent commit boundaries.
After a timeout, disconnect or [missing terminal audit event](AUDIT_TRAIL.md), inspect live
state before doing anything else. If the account exists but its password
was lost, verify its identity and rotate the password. Never delete an existing
account or database as an automatic retry. Reverting the application leaves
committed remote operations in place. No SQLite migration is needed.

## Checks

Run `node scripts/test-catalog.mjs` after building the client and native API.
The isolated fixtures cover both engines, including interrupted connections,
a failed later grant, duplicate targets, dependency refusal, login checks,
redaction and browser confirmation. Run `node scripts/test-wsl.mjs HEAD`
for the existing integration and browser suites.
