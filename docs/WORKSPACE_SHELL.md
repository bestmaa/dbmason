# Saved server workspace

Sign in to the [local account workspace](NATIVE_ACCOUNTS.md) and choose
**Saved connections**. Check your application account and roles at the top.
**My account** returns to personal settings. Choose a server from **Connection**
or search by name, engine or environment. The active panel shows the server
name, engine, environment and login context. Expanding a server shows the
sections available to your account.

Use Tab to reach the selector, search field, tree and active section.
Up and Down move through visible tree items. Right opens a server and then
enters its sections. Left returns to the parent or closes it. Enter or Space
selects an item. In the tab strip, Left and Right select adjacent sections.
Home and End reach the first and last entries in either control.

## Sections

| Section | Purpose |
| --- | --- |
| Overview | Check the endpoint and use authorized [connection](SAVED_CONNECTIONS.md) or [database and login](DATABASE_LIFECYCLE.md) commands. |
| Data | Use a [temporary reader](RESTRICTED_READS.md) for visible tables, row browsing and limited SQL. |
| Structure | Inspect columns, native types, nullability and ordinal positions on a named table. |
| Relationships | Inspect visible outgoing foreign key column pairs. An empty result cannot prove the absence of other constraints. |
| Permissions | Compare the application actions available to your roles on this server. Database privileges depend on the actual engine login. |
| Activity | Choose **Refresh activity** to request a server-wide snapshot of sessions, connection limit and uptime. |

The saved management login is separate from the temporary reader. Check the
restricted username, database and MySQL account host in the form before each
read. An entered login is a request until the engine verifies it. Changing
server or section clears inputs, results, errors and pending confirmations.
Selecting the active server again preserves the open section. A submitted
management change must finish before switching. Never repeat an uncertain
change without reviewing [the audit trail](AUDIT_TRAIL.md).

## Environment labels

Owners and administrators can expand **Environment configuration** on
Overview to obtain the current opaque revision. Set DBMASON_ENVIRONMENTS
in the native service environment to a JSON object mapping revisions to
one of production, staging, development or test. Restart the service after
updating its configuration.

```json
{
  "<first saved revision>": "production",
  "<second saved revision>": "staging"
}
```

Replace the example keys with the complete revisions. A new or edited
connection needs a fresh assignment. Missing, invalid and stale labels show
an explicit warning to treat the server as production. Labels do not grant
access. This mapping requires no migration or changes on the managed engines.

## Activity scope

The native service uses a fixed query with the saved login and checks the
session and connection revision before and after reading. PostgreSQL counts
client backends. MySQL uses Threads_connected and Uptime from
performance_schema.global_status. If the login cannot see server statistics,
the panel reports unavailability. It never polls in the background. Existing
installations retain the full observability dashboard in the shipped application.

## Verification

Run the [local rehearsal](RUST_WORKSPACE.md) with disposable databases.
The browser checks keyboard selection on wide and narrow displays, real
metadata reads, role visibility and switching between servers with identically
named tables. Direct API calls also check stale revisions, inaccessible
references and denied operations.
