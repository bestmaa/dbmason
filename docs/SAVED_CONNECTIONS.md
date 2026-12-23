# Saved connections in the local workspace

Use [account mode](NATIVE_ACCOUNTS.md) with an isolated v3 store. Open **Saved
connections** on the account screen. See the [workspace guide](WORKSPACE_SHELL.md) for navigation and environment labels. The launch-key pilot still uses its two
fixed readers. The native editor does not switch an installed service or
redirect the catalog to a management login.

## Startup after migration

Before opening the listener, the native service checks each saved credential
against its public ID and management endpoint. This uses the local control
store without contacting the database servers. A wrong encryption key,
missing credential or mismatched endpoint stops startup with a generic
configuration error. Check that the store and original key belong together.
Keep the source intact and repeat the offline migration from a verified copy
if necessary. A store without encrypted credentials or enrolled factors
cannot confirm that a well-formed key belongs to an earlier installation.

## Editing or replacing a password

1. Select an entry and choose **Edit connection**. The engine and public ID
   stay fixed. For a different engine, add another connection.
2. Review the management host, port, TLS mode, database and login. Enter an
   existing password for a new connection or any change to these fields.
   Leave the field empty to retain the saved password when only changing the
   name or external template. To replace a password after rotating it on the
   server, supply the new one. The editor never executes a password change.
3. Choose **Review changes**. Compare both columns. The browser shows only
   the decision to keep or replace a password. Cancel discards the proposal.
4. Choose **Verify and save** to contact the proposed server. On a conflict,
   refresh and review the latest values. After a network interruption,
   refresh and use **Check login** to confirm the stored result.
5. **Remove locally** requires confirmation. It deletes the saved entry and
   its encrypted credential. It leaves remote databases, logins and grants
   intact.

The external address is template metadata. Saving or checking a connection
only contacts its management address. An empty external host removes the
external template. Use **Connection URLs** to select an eligible standard
login and database. Templates use a PASSWORD placeholder. Complete URLs
require a separately supplied password, which stays in the browser. Copying
clears the field. Changing servers, login, database or destination discards
the previous input. Clear the clipboard after use, including any clipboard
history. A login filter is not proof of effective database privileges.

## Authorization and protocol

POST /api/v1/connections accepts a JSON object up to 8 KiB with the exact
local origin and an account session. Actions use the following inputs.

| Action | Access | Input and result |
| --- | --- | --- |
| list | All roles | Up to 200 entries with an opaque revision and truncation flag. Operator and viewer receive ID, revision, name, engine, environment and application capabilities |
| activity | All roles | id and revision. Returns sessions, capacity and uptime in seconds using a fixed statistics query |
| save | Owner and admin. Operator can add a new internal entry | profile, previous and replacement. Returns the saved entry with a new revision |
| check | Owner, admin and operator | id and revision. Opens a short-lived connection and verifies the login and database |
| privileges | Owner and admin | connection reference plus [PostgreSQL role and objects](WORKSPACE_SHELL.md#postgresql-privileges) or [MySQL user, host and objects](WORKSPACE_SHELL.md#mysql-privileges) for one database |
| grantPlan | Owner and admin | connection reference, change with user, host, database, schema, table, operation and right, plus optional confirm. Returns a [read-only difference](WORKSPACE_SHELL.md#preview-a-table-grant) with status preview, noop or validated |
| matrix | All roles | targets with one to eight distinct privilege inputs for a single connection revision and object scope. Returns [comparison rows](WORKSPACE_SHELL.md#compare-permissions) with direct patterns and per-action evidence |
| checkAction | Owner, admin and operator | operation and target containing the connection reference and engine-specific privilege input. Returns a [single decision](WORKSPACE_SHELL.md#check-one-action), identity, prerequisite evidence, missing rights, observation time and application capabilities |
| principals | Owner and admin | id and revision. Returns up to 200 candidate standard login names. Requires catalog visibility on the server |
| remove | Owner and admin | id and revision. Returns deleted and remoteServerChanged flags |

A profile has a name, engine, target and optional external address. The target
contains host, port, sslMode, database and username. The external address
contains only host, port and sslMode. Set previous to null for creation or
supply the selected id and revision for an edit. A null replacement reuses
the saved secret only for an identical target. Credentials never appear in
a response. The versioned envelope uses the installation key and existing
public ID binding.

Verification runs outside the SQLite write transaction. The service checks
the actor and revision before contacting the server and again inside the
commit transaction. A stale revision returns 409. A disallowed host or role
returns 403. Lookup or login timeout returns 504. Connection and TLS failures
return 502. No failed check replaces the saved record.

## Network checks

Set DATABASE_HOST_ALLOWLIST to a comma-separated list of exact hosts or
wildcard subdomains. A wildcard excludes its base domain. DNS has a two-second
deadline. All answers must pass the address policy. The driver dials a checked
IP and verifies the original hostname in verify-full mode. The connection
and identity checks share a five-second deadline. Prefer verify-full. The
other compatibility modes lack verified server identity. For a private CA,
set DBMASON_DATABASE_CA to a PEM file readable by the service.

The [local rehearsal](RUST_WORKSPACE.md) requires the OpenSSL executable.
It creates a temporary CA and a certificate for localhost on the isolated
servers. It checks the accepted name and rejects the same certificate when
addressed by IP. It also covers stale writes, login failure, timeouts, URL
copying with an in-memory clipboard, removal and re-opening each remote
database. The host lookup deadline has separate deterministic unit tests.

For remote management, see [Databases and logins](DATABASE_LIFECYCLE.md).
