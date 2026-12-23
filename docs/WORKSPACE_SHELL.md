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
| Permissions | Compare the application actions available to your roles on this server. Operators, owners and administrators can check one action. Owners and administrators can also inspect PostgreSQL and MySQL privileges for one account. |
| Activity | Choose **Refresh activity** to request a server-wide snapshot of sessions, connection limit and uptime. |

The saved management login is separate from the temporary reader. Check the
restricted username, database and MySQL account host in the form before each
read. An entered login is a request until the engine verifies it. Changing
server or section clears inputs, results, errors and pending confirmations.
Selecting the active server again preserves the open section. A submitted
management change must finish before switching. Never repeat an uncertain
change without reviewing [the audit trail](AUDIT_TRAIL.md).

## Favorites and recent databases

Expand **Favorites and recent databases** to revisit authorized database
locations. Each account has its own list of up to twenty recently verified
databases and fifty favorites. Successful restricted reads and exports can
refresh the recent list. Use the favorite control on an approved recent
location to retain it, or remove it when it is no longer needed.

The list identifies the saved server, its environment and the database,
even when database names are identical. Opening a location selects its
current saved connection revision and fills the database name. The workspace
clears the restricted login, temporary password, previous result and draft.
Choose the login and confirm the target again before executing a read.
Removing or revising a saved connection removes its obsolete locations from
the list. Live grants are checked again when a location is used.

**Clear recent databases** removes recent entries for the current account
and keeps favorites. The cleared state survives sign-out. Reads already
pending when the list was cleared cannot repopulate it. Locations hold only
database references and timestamps. They contain no query text, results,
remote login or credentials.

## Language and narrow navigation

Use **Language / भाषा** to switch between English and Hindi. The browser
remembers the display preference. Switching languages keeps the selected
server, database, account and in-progress filter or query text in place.
Permission explanations, environment labels, confirmations, errors and
display-only statistics use the selected language. Database identifiers,
server-supplied role names, SQL and raw cell values keep their exact values.
Dates in workspace actions and filters retain the API's UTC semantics and
numeric filters continue to use their original typed values.

On narrow screens, **Open navigation** opens the saved-server drawer. The
drawer supports keyboard navigation, includes the server selector and private
locations, and restores focus to its opener when closed with Escape or the
close button. The workspace retains accessible table headers, explicit
environment text, and controls that do not rely on color.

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

## Preview a table grant

Owners and admins can open **Permissions → Preview a table grant**. Enter
one login and table, select Grant or Revoke and choose SELECT, INSERT, UPDATE
or DELETE. Use the exact PostgreSQL schema or MySQL account host. Use a plain
name with letters, digits and underscores for each account and object.
A whole `%` host matches a potentially broad set of clients.

**Preview grant plan** compares the request with direct table privileges.
Review the current, added, removed and preserved rights. PUBLIC or database
access can still supply a right after a direct grant is removed. Check the
warnings and dependencies, especially schema access and sequence privileges.
Other accounts and objects are outside the request. If the requested direct
right is already in the desired state, no confirmation is issued.

**Recheck plan** reads the live catalog again and consumes the preview once.
A preview lasts two minutes. A stale, blocked or expired review requires a
fresh preview. Editing the form or leaving the panel discards the local result.
Both actions are read-only. A successful recheck makes no server changes and
cannot be reused to apply privileges.

The review supports regular PostgreSQL tables and MySQL InnoDB tables.
It rejects protected accounts, ambiguous grant patterns, unverified metadata
and unsupported grant sources. Ask the database administrator to inspect
those cases. Never infer that a blocked review means the account has no rights.

## Compare permissions

Open **Permissions → Compare permissions**. Enter a database, one table and
one to eight distinct logins. For PostgreSQL, supply the schema and optionally
a sequence in that schema. For MySQL enter each exact host, including a literal
`%` when appropriate. Two hosts with the same user name produce separate rows.

**Compare logins** reads each account in turn. The table shows three rows per
page. Scroll across the actions and select a cell to see prerequisites, missing
rights and sources. Each timestamp belongs to that row. **Refresh comparison**
reads all rows again. Editing the scope clears the results. A comparison expires
after one minute. Inaccessible objects and clipped inspections show **Unknown**.

**Direct pattern** describes direct grants in the requested scope. On PostgreSQL
the comparison covers the selected objects only. A Read pattern can coexist
with immediate UPDATE from membership, or with rights available only after
SET ROLE. Check the action cells to distinguish those cases. On MySQL a
separate table grant anywhere in the database makes the pattern **Custom**,
even with a matching database grant. Role activation can leave an action
unknown. No pattern can be applied from this view.

Viewers can inspect the comparison. Operators, owners and admins can also
choose **Open single-action check** to fill in a fresh check. Submit it to
read the catalog again. The comparison never changes grants or roles.

## Check one action

Select a saved connection and open **Permissions → Check one action**.
Choose the action and enter the exact target login, database and any requested
object names. MySQL requires the account host as stored, including a literal
`%` where appropriate. Click **Check action**. Use **Refresh decision** after
a grant changes. Changing any field discards the previous result.

- **Allowed** means every listed catalog prerequisite was observed.
- **Denied** lists the missing prerequisites.
- **Unknown** identifies gaps such as unreadable grants or an invisible object.
  Stop until the missing evidence can be checked.

For PostgreSQL, check LOGIN, CONNECT, database CREATE for a new schema and
schema CREATE for a new table separately. For a serial insert, choose the
combined check and supply the actual sequence in the same schema. Plain
INSERT checks the table privilege only after login, connection and schema
access. The sequence check looks for USAGE or UPDATE without advancing it.

For MySQL, login checks the account lock and password expiration flags.
Table checks cover direct global, database and table grants. Use the full
inspection with an administrator to review ambiguous grants or role paths.
Both engines check table-wide privileges. A particular query may also depend
on column grants, row policies, triggers and other objects.

Each result shows the requested identity, time and evidence separately from
your DBMason access. The saved login reads metadata without trying the target
password, switching roles or executing the selected action. The result grants
no permission and cannot authorize a change.

## PostgreSQL privileges

On **Permissions**, enter the exact role, database and schema. To inspect a
table and a sequence, supply their individual names in the same schema. Leave
optional fields empty to skip those objects. Use names as stored, without SQL
quoting or schema prefixes. **Check privileges** runs a catalog query with the
saved management login. **Refresh privileges** reads the current grants again.

| Question | Evidence to check |
| --- | --- |
| Can this role start a session? | Check LOGIN and database CONNECT. Authentication and connection policy still apply. |
| Can it create a database? | Inspect the cluster CREATEDB attribute separately from object grants. |
| Can it create a schema here? | Check CREATE on the database. |
| Can it create objects in public? | Enter public as the schema and check schema CREATE. |
| Can it insert using a serial default? | Check schema USAGE, relation INSERT and USAGE or UPDATE on the sequence used by the default. |

The **Now** column reports each individual engine check. **Can grant** shows
the separate grant option. The source column distinguishes direct access,
PUBLIC, inherited privileges and access requiring SET ROLE. Ownership is
reported separately even when an owner has revoked an ordinary privilege.
A role attribute describes the catalog flag. The panel never attempts a login
as that role, switches roles, executes a trial statement or enables changes.
Column grants, row policies, triggers and other prerequisites can affect an
actual operation. No preset supplies missing evidence.

The report covers PostgreSQL 17 and newer. A missing or unsupported named
object leaves that scope unknown. Other verified scopes remain visible.
An inaccessible database, unknown role, unsupported server, unreadable catalog
or exceeded budget returns no decisions. An empty result always means
unknown. Changing a field or leaving the panel discards the current result.
Read-only inspection of a protected role leaves its management guards intact.

## MySQL privileges

In **Permissions** enter the exact user and account host in separate fields.
For example, inspect `reports` at `localhost` separately from `reports` at
`%`. A broad host can match multiple clients. The server may choose a more
specific account when someone connects. **Grant target** identifies the
selected account. **Inspection session** shows CURRENT_USER() for the saved
management connection. Neither value proves that the selected login works.

A database and a schema are the same scope here. Enter the literal database
name without grant-pattern escapes. Optionally supply a table, a column
within that table or a routine name and its type. The panel reports direct
rights at each scope. Without object names it shows whether grants of that
kind exist anywhere in the selected database. A table grant option can apply
to column grants. Global and database grant options are shown separately.

**Connect** is authentication only. **Developer** denotes ALL PRIVILEGES on
one database without the grant option. A database preset describes that
scope alone. Table, column, routine or global rights can differ. Role edges,
proxy relationships, dynamic privileges and partial revokes require separate
review. The panel distinguishes default roles and activation settings from
the roles active in the inspection session. A different login's active
session roles remain unknown.

Escaped underscores and percent signs are literal. With partial revokes on,
database grant names are treated literally. A matching wildcard or overlapping
pattern leaves the database grant unknown. Inaccessible grant tables, an
unverified target, case-folding server modes and an exceeded inspection
budget also return unknown. The panel is inspection-only. It never issues
grants, impersonates an account or recommends a change from incomplete data.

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
