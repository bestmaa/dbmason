# Reading through a saved server

In native account mode, choose **Saved connections**, select a server and
choose **Read data**. Owners, administrators and operators can open the reader.
Viewers cannot. Supply the database, restricted login and temporary password
for each request. On MySQL enter the host exactly as stored on the account.
The management endpoint, port and TLS policy come from the saved server.
There is no fallback password. Leaving the form cancels the request. Changing
identity clears the previous result and password.

![Restricted query form with empty login fields](images/native-restricted-read.png)

## Column policy and upgrade

The native reader requires direct, non-grantable column SELECT privileges
for data, structure and relationship columns. An existing table or database
grant can make an object discoverable. It cannot opt its columns into the
reader. Configure a separate non-owner account for each access level.
Review its effective grants outside the application before enabling it.
Remove wider grants at their source. Never switch to a management login
when the reader denies access.

For example, a database owner can approve just two fields for a dedicated
reporting login on an isolated database. Adapt the relation and principal
after review. These are engine administration commands.

```sql
-- PostgreSQL
GRANT USAGE ON SCHEMA reporting TO report_reader;
GRANT SELECT (id, label) ON reporting.items TO report_reader;

-- MySQL
GRANT SELECT (id, label) ON reporting.items TO 'report_reader'@'localhost';
```

The service checks [PostgreSQL column privileges](https://www.postgresql.org/docs/17/catalog-pg-attribute.html)
or [MySQL column privileges](https://dev.mysql.com/doc/refman/8.4/en/information-schema-column-privileges-table.html)
on the transient session. New fields receive no implicit approval. Keep
private data, credentials and derived values out of granted columns.
Review JSON and other compound fields as a whole. The reader additionally
excludes common password, hash, key, token and private-field names, even
with an explicit grant. It cannot classify arbitrary values or undo earlier
disclosure. Review the data behind every grant.

Browse, previews and SELECT * return only the approved projection. Naming
an excluded field in a projection, filter or sort denies the request.
The browser receives only those cells and discards results on a login
change. Ordinary selection can copy visible text. The grid supports bounded
cell reads. The record drawer supports individual field copies. Owner and
admin accounts can separately confirm bounded exports from a filtered grid
or typed report. Responses use no-store. Grant changes
take effect on the next request. Clear any displayed result before sharing
a browser and treat copied data as independent of the session.

For reviewed views, grant only the approved result columns and restrict
the underlying login to the required source columns. On PostgreSQL use
[security_invoker and security_barrier](https://www.postgresql.org/docs/17/sql-createview.html)
set to true. Use simple projections from heap tables with the required row
policies enabled. On MySQL use SQL SECURITY INVOKER and grant SHOW VIEW
on that view for verification. Keep view definitions, dependencies and
schema changes under trusted administration. Review aliases and derived
fields again when the definition or its sources change. Never use a
definer view to elevate access.

## Supported reads

| Mode | Scope |
| --- | --- |
| Explore objects | Search one level at a time, 100 names per page, with 50-row table and view pages |
| Visible tables | Up to 500 base tables visible to the supplied login |
| Browse rows | A table or reviewed view, 1–200 rows, offset up to 100,000 |
| Structure | Up to 200 columns on a readable table |
| Relationships | Up to 200 visible outgoing foreign key column pairs |
| SQL query | One simple SELECT on an approved table or view, at most 32,768 characters |

### Explore objects

On the Data tab select **Explore objects**. Enter a starting database that the
restricted login can access, then choose **Load databases**. PostgreSQL lists
connectable databases and opens schemas before relations. MySQL opens a
database directly. Each request connects only to the database being used for
that step. A listed database can still reject the login on connection.

Follow the path buttons to move up. Each button represents a single name,
including any spaces, dots or quotes. Select a table or a reviewed view to
open its first page.
Enter the temporary password again for each step, including **Refresh**.

Search matches literal text in names at the current level. It covers entries
beyond the current page. Use up to 128 characters and narrow the search at
offset 100,000. Pages reflect live permissions and names. After a rename or
grant change, refresh to discard the preview and restart the list. Changes
between pages can shift positions. An inaccessible path resets the explorer.
Switching the login or connection clears the path and cancels pending reads.

### Browse rows

Enter the schema and relation name and choose **Run read**. Start with 50 rows
or adjust **Row limit**. Enter the temporary password again for every request.
**Refresh page** replaces a pending read. Switching the server, database,
login, schema or relation discards the current page and its column selection.

The grid starts with the first 32 approved columns or fewer. Open **Columns**,
select up to 32 and choose **Apply columns** to return to the first page.
Drag a header divider or focus it and use the arrow keys to resize a column.
Scroll within the grid to render rows near the viewport. A page may contain
fewer rows than requested to fit the 1 MiB response limit. **Next page**
advances by the actual number returned and stops at the last page or the
offset limit. **Previous page** retraces the last 64 steps, then moves back
by the requested page size.

Select a cell to inspect its text. **Preview** marks a value shortened to
1,024 characters. Include an approved single-column signed integer primary
key in the selection to enable **Load cell** on a
preview. PostgreSQL requires a valid immediate primary key. Views and tables
without a supported visible key have no guaranteed order or separate cell read.

Each segment request rechecks the login, key and column grants. Read up to
four segments of 32,768 characters each. Text beyond this limit stays marked
incomplete. **Back to page** fetches the page again. These reads are independent.
Changes to rows between requests can shift offsets or change a value between
segments. Refresh the page if the source changes.

### Inspect a record

In a page of rows or referenced records, choose **View** beside a row.
Enter the same restricted login’s password and choose **View record**.
This starts a one-minute check. The drawer holds that password in memory
only during this check and clears the input immediately. Closing the drawer,
changing selection or leaving the page stops the checks. **Close record**
and Escape return focus to the row.

The **Form** and **JSON** views show the same approved projection. JSON
keeps non-null values as strings, including decimals, large integers and
nested JSON text. This preserves the database representation without
rounding or parsing numbers in the browser. Timestamps keep the offset
returned by the engine. Timestamp sessions use UTC. SQL NULL maps to JSON
null. An empty string stays empty. The drawer omits clipped values and
lists their names in `truncated`. Use the separate grid cell reader when
a supported key is available.

The browser rechecks the account and the visible values when opening,
five seconds after each successful check and before **Copy**. Copy applies
to one complete non-null field. A denied, failed or expired check clears
the drawer and grid. Changes can take effect between checks. Clipboard
contents already written remain independent of the session.

The `confirm` read compares the projected text, NULLs and clipping flags
under the restricted login. It returns no row data. A relationship must
still match its source. Without a visible unique key, two rows can have
identical projections. The check confirms that a matching projection is
visible. It never fetches a replacement by position. This check can scan
the table and is subject to the normal read limits.

### Filter and sort

After the first read, open **Filter and sort**. Add up to six conditions
and three sort columns. Changes clear the displayed rows and return to the
first page. Enter the temporary password and choose **Apply filters**.
The database applies all conditions together before ordering and paging.
**Clear all** removes the conditions and sorts. Apply again to reload.

For an activity log, select **started_at** and **On day (UTC)**, enter
`2024-02-29`, then add **exercise** with **Equals** and `run`. Sort
**score** in descending order. The day includes midnight through the last
microsecond before March 1 in UTC. Timestamps without a timezone are
interpreted as UTC. Use the source's actual timezone when converting a local
day to a pair of UTC bounds. Use **At least** for its start and **Less than**
for the start of the next day.

| Field | Conditions |
| --- | --- |
| All approved types | Is NULL, Is not NULL |
| Text | Equals, Does not equal, literal Contains. Leave Equals empty to match an empty string. Text comparisons use the database collation. |
| Integers and exact decimals | Equality, inequalities and inclusive Between. Enter plain decimal values with up to 35 integer and 30 fractional digits. |
| Dates and timestamps | Equality, inequalities and inclusive Between. Enter YYYY-MM-DD or YYYY-MM-DD HH:mm:ss with optional microseconds. Timestamps also support On day (UTC). |

A value may use up to 256 UTF-8 bytes. Only text, integers, exact decimals,
dates and timestamps are sortable. NULL sorts last in either direction.
The service resolves field IDs against the current approved columns, binds
values and rejects unsupported operations. It never requests a total count.

The grid appends missing parts of a complete, approved primary key of up
to four supported fields to break ties. **Next by cursor** continues after
the last returned sort values when all ordering fields are in the projection
and fit the input limits. **Next by offset** skips the displayed row count
instead. Views, partial keys and unsupported keys show a warning because equal
values may change order. Concurrent changes can affect either paging method.
Cursor values are returned to this browser and sent with the next read.
Switching identities, servers or relations discards them.

### Structure and relationships

Open **Structure** for native column types, position, nullability, default
status and ordered keys. Included columns are separate from key columns.
Only the presence or category of a default is shown. A nullable MySQL column
may have no explicit default or a default of NULL. Approved views show
their security mode. Definitions, expressions and literal defaults stay hidden.

**Relationships** groups each outgoing foreign key by constraint. Review
each source and target pair, enter the temporary password and choose
**Show referenced rows**. The reader returns a target row once when any
visible source row matches every pair. A NULL in a key does not match.
Results are ordered by the referenced key and show up to 50 rows per page
and the first 32 approved columns. Data may change between reads.
Enter the password again to change pages or return to the inspection.

The workspace contract adds `inspect` and `related`. The latter takes the
source schema, table, relationship ID and offset. Each read resolves the
mapping again and checks both sides. The ID grants no access. The inspector
limits columns, index parts and foreign key pairs to 200 each and considers
up to 32 complete relationships. Unsupported, incomplete and clipped groups
are omitted with a notice. An empty list describes only the visible catalog.
For example, expression indexes, prefix indexes and partial indexes are
unavailable. A hidden column can make the entire relationship unavailable.

### Table metadata and SQL

The [workspace](WORKSPACE_SHELL.md) also accepts structure and relationships
operations with schema and table fields under the same reader session rules.
PostgreSQL requires schema usage and column SELECT for each side of a
relationship. MySQL limits both sides to the selected database and checks
visible column privileges. These operations return metadata only.

```sql
SELECT id, label FROM read_items WHERE id = 19 ORDER BY id LIMIT 20
```

The native reader parses a narrow grammar. Select a comma-separated list of
columns or a star. An optional equality filter takes one signed integer. One
order column can have ASC or DESC. LIMIT and OFFSET accept unsigned integers.
Use unquoted simple identifiers with exact case. The default schema is public
on PostgreSQL and the selected database on MySQL. One trailing semicolon is
allowed. Unsupported grammar is rejected before connecting. This includes
joins, CTEs, calls, comments, variables, DDL and stacked statements. The
existing application remains available for its broader SQL dialect.

Adapters resolve columns from the live catalog and build one prepared
statement from the validated plan. User SQL is never forwarded. Supported relations include
ordinary PostgreSQL heap tables, MySQL InnoDB tables and reviewed invoker
views. Foreign tables, generated base columns and unsupported types are
excluded.
A star requires at most 32 supported columns. Choose named columns for wider
tables. The reader returns text or null. A missing or truncated row is
insufficient evidence of absence.

SQL query tabs keep separate statements, selected targets, results and
running jobs within the active saved connection. A tab can read a different
database using its exact restricted login. Open up to six tabs with **New
query tab**. Choose **Use target** when a tab opens or its identity changes.
Enter the temporary password for each query or suggestion request. Changing
tabs, changing the target or submitting a request clears that password. The
editor holds the statement and result only while the workspace is open.
Closing a tab or leaving the workspace interrupts its pending work and
clears its data. Use the arrow keys and Home or End to move between tabs.

The editor offers local formatting, syntax highlighting and query completion.
Highlighting loads separately from the main workspace, with a plain textarea
available during loading or if the highlighting module fails. **Format SQL**
and **Apply row limit** change the SQL draft explicitly. The server still caps
each result at 200 rows. The result shows elapsed time and limit status.
Choose **Clear results** to discard the selected tab's result.
Completion uses the selected login and the live column policy. Enter a schema
and optional relation search, then choose **Load suggestions** to see the
approved relation and column names. Select a name to insert it in the draft.
The snapshots expire after one minute. Access changes take effect when
reading suggestions or running the statement again. Query execution checks
the same native permissions independently. The editor never sends SQL or
completion requests outside DBMason.

Each query streams rows as they arrive. Choose **Cancel query** to stop
its job, including while waiting for a slot. Other tabs have independent
running jobs. Rows received before a cancellation or failure are cleared.
A completed result can still be marked truncated at the usual limits.

### Private query library

Open **Query library** to save the active SQL draft deliberately. Enter a
name and select a retention period, or keep the item until deletion. The
native control store encrypts the name, SQL and exact target reference with
an authenticated envelope derived from the installation's encryption key.
The library lists private item metadata for the signed-in account. It opens
SQL only on an explicit request by that owner. Other accounts, including
administrators, cannot enumerate or open those items.

Opening a saved item creates an unconfirmed draft in a new tab. Select
**Use target** and enter the temporary password before running it. A changed
or removed saved connection requires an explicit retarget. Use **Update saved
query** to save the revised target or **Save as new** to retain both drafts.
Query execution resolves live grants again.

Query history starts disabled. To opt in, select **Record successful queries**,
choose a retention period of one to thirty days and apply the setting.
Only completed query text and its target are encrypted in history. Failed or
cancelled reads, metadata requests, result rows and passwords are excluded.
Turning recording off or clearing history prevents pending queries from
adding a later entry. **Clear history** removes history entries for this
account. Saved items have their own deletion and retention controls.

An expired library item is omitted and pruned from the live control store.
The offline recovery procedure and encrypted backups retain their own
retention schedule. Unsaved drafts remain only in the open browser workspace
when history recording is disabled. The service reports a history recording
failure independently of a completed query result.

### Read-only report previews

The report builder uses approved field metadata for each selected relation.
It accepts up to three sources, two reviewed equality joins, sixteen output
fields, six filters and a 100-row preview. Every projected, grouped, summed,
counted, joined and filtered field must have a current direct column grant.
Sensitive columns are excluded from field discovery and all report expressions.
PostgreSQL relations may be in different schemas of the selected database.
MySQL relations may be in different databases of the selected server.

The transient read-only session compiles the typed expressions, binds filter
values, uses UTC dates, and bounds the output by row, cell and byte limits.
The same five-second statement, one-second lock and seven-second operation
deadlines constrain work. Grouping and joining can be expensive even when the
preview is small. A join with duplicate matches can multiply the input rows,
so the builder displays that warning beside the chosen relationships.

The server buffers only the bounded report preview and rechecks source metadata
before publishing it. Cancellation terminates the dedicated database session.
Changing or losing an approved source grant denies the preview. The browser
displays the result only after successful completion and clears it when the
target or report definition changes. Reports and their results are ephemeral.

### Explicit CSV and JSON exports

An export is bound to the exact saved connection revision. Its review displays
the target connection, restricted database login, relation or report sources,
selected columns, filters, current page scope, format and row/byte limits.
Export permission is separate from ordinary
browsing. Owners and administrators receive the `canExport` capability;
operators can continue browsing without that capability. A fresh restricted
login password is required for each export.

An export reuses the authorized page/search or report operation, with limits
up to 200 rows (100 for a report) and 1 MiB. Its reader repeats the account
and source grant checks after buffering, then streams the file content with
the same job cancellation path. Grid cells that reach the clipping boundary
are identified and the export stops before an incomplete row. No server-side
file or public download link is created. The browser offers the bounded file
only after validating a successful terminal frame and the exact byte count.
Files from a limited result have a `-truncated` filename suffix.

CSV escapes embedded quotes and preserves newlines and Unicode. Text or
header cells that could begin a spreadsheet formula receive a leading
apostrophe. Genuine numeric cells retain their numeric value. SQL nulls
have an empty CSV field. JSON preserves native null, boolean, JSON and exact
numeric values, including large integers. Dates and text remain strings;
database-specific non-finite numbers are represented as strings.

The same sensitive-column exclusion applies to projections, filters, join
keys and report aggregates. Audit entries retain actor, scope fingerprint,
outcome and completed export row/byte counts without file content or literals.

## Session boundaries

The saved login performs fixed preflight checks and disconnects. The requested
login opens a new session on the same validated address. Identity and grants
are checked again there. PostgreSQL retains row security, limits the search
path to pg_catalog and denies privileged roles, memberships, database and
relation owners. MySQL requires the exact authenticated account and accepts
only direct data grants and SHOW VIEW. Roles, proxy paths, routine execution
and grant options are refused. Database administrators must still control
policies, extensions, external grants and concurrent schema changes.

A read-only transaction ends in rollback. A dropped request or hard timeout
discards the connection. No per-server pool is retained. The workspace allows
two active operations and eight waiters for up to three seconds. Inventory
and management each have separate capacity. Statements are bounded at five
seconds and lock waits at one second. A seven-second operation deadline covers
resolution, preflight, login, reads and rollback after queue admission.

For streamed queries, a second transient connection using the same restricted
login verifies the dedicated read session. PostgreSQL checks the backend's
random application name and identity before terminating the session. MySQL
checks a private named lock and the connection ID before terminating it.
Both connections are discarded on completion or cancellation. No public
request accepts an engine session ID or sends arbitrary cancellation SQL.
The random markers bind cancellation to a live connection held by the job.
Native termination uses the engine's session ID, so an external privileged
termination and rapid ID reuse between proof and signal remain an engine-level
race. A same-account control connection limits that authority.
The seven-second deadline signals cancellation, followed by up to 900 ms of
remote cleanup. If termination cannot be confirmed, the read reports a remote
failure and closes the socket; server limits remain in effect. The same
cleanup starts if the browser disconnects. At most two streamed queries may
be active, with up to two transient connections per active query.

SQL requests, result rows and passwords are excluded from audit records.
An interrupted request may leave a requested event without a terminal event.
A stale connection revision requires reloading the saved connection.

## Size and memory checks

The request limit is 256 KiB. The database returns up to 1,025 characters
per grid cell and 32,769 for a segment or standard query cell. The extra
character lets the service flag truncation. Row streaming stops on the first excess row or
the response byte budget. The final serialized response must fit in 1 MiB.
The source datum can still require server memory. The response limit is
independent of process memory, driver buffers and concurrent requests.

Run `node scripts/test-catalog.mjs` after the native builds in Linux or WSL.
It creates disposable databases and reports the API process high-water
mark before and after fetching an 8 MiB source cell. During one local run
the PostgreSQL check recorded 83,872 to 83,920 KiB and the MySQL check
recorded 88,668 to 88,704 KiB. These process-wide peaks can vary with concurrent work and prior allocations. The harness also runs the two explicitly
isolated driver tests. Each verifies a stacked statement rejection, a denied
write with UPDATE rights and a real five-second statement timeout. Independent
connections check row contents and session cleanup.
