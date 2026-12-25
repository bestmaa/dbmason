# PostgreSQL record changes and imports

This evaluation feature is disabled by default. The read-only workspace,
its SQL editor and its browser permissions never enable writes. The only
write path here is the typed `recordChange` command on
`POST /api/v1/connections`. It uses a new PostgreSQL connection and the
temporary writer password supplied for each request. The saved management
password is never decrypted for this operation.

## Before enabling a test

Use an isolated PostgreSQL 17 restore, verified TLS (`verify-full`) and a
dedicated non-owner login. Verify the backup and practice recovery before
assigning access. An operator must review the DBMason actor ID, connection
ID and revision, database, schema, table, login and each allowed operation.
Keep all schema changes, schema swaps and maintenance jobs paused throughout
the evaluation. Relation locks alone cannot prevent a schema rename. If the
operator cannot guarantee this maintenance window, leave writes disabled.
The application account must also be an owner or admin. Replacing a saved
connection invalidates grants for the old revision.

Set `DBMASON_RECORD_GRANTS` to a JSON array in the server environment.
This example uses placeholders and authorizes only an update. Never put
passwords in a grant. Remove the grant and restart the service to revoke it.
Review the native privileges separately.

```json
[
  {
    "actor": 123,
    "connection": { "id": "example-id", "revision": "reviewed-revision" },
    "database": "example",
    "schema": "public",
    "table": "labels",
    "user": "example_writer",
    "operations": ["update"]
  }
]
```

- The four independent operations are `insert`, `update`, `delete` and
  `import`. Import only inserts. It never merges or replaces a conflicting row.
- The login needs schema usage, table SELECT for row versions, direct
  non-grantable SELECT on **each** column and the matching native table
  privilege. Import requires INSERT. Do not give the login schema creation,
  role memberships, ownership, grant options or administrative privileges.
- For an existing exact match, PostgreSQL requires UPDATE on at least one
  column to use a [shared row lock](https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE).
  DBMason refuses this skip if the login lacks that permission. Keep an
  insert-only login restricted. Verify existing rows independently and
  submit only missing keys for a fresh preview. A repeated identical input
  within a new batch does not require this additional privilege.
- Use a plain permanent heap table with one simple primary key, possibly
  composite. Every column must be an approved integer (int4) or text field.
  The adapter rejects views, partitions, inheritance, RLS, triggers,
  generated fields, defaults, extra indexes, foreign keys and check constraints.
  Sensitive column names and missing explicit grants block the whole operation.
  Unsupported targets, including MySQL, stay unavailable.

## Review and apply

![Import form with example identifiers and duplicate rejection enabled](images/native-record-import.png)

Open **Saved connections**, choose the PostgreSQL connection and expand
**Record changes** on Overview. Check the environment and account. Enter
the schema, table and writer login. For insert or update supply all fields,
including the complete primary key. Update changes the non-key fields only.
For delete supply just the key. Use canonical signed decimal strings for
integers and JSON null for SQL NULL.

```json
{ "id": "42", "label": "परीक्षण" }
```

For imports, use a UTF-8 JSON array or CSV with exact target column names
as its first row. CSV uses an unquoted `\N` for NULL. A quoted value remains
text. The file stays in the browser. Only parsed values are sent. Use 1–25
records, at most 16 columns, at most 1,024 bytes per value and an 8 KiB
total request including credentials and confirmation. Split larger inputs
into separately reviewed batches. Never share previews or uploaded data.

Preview runs in a read-only transaction. Review every row, the before and
proposed values, the key and expected count. Invalid rows or conflicting
keys block the entire batch. **Skip exact** accepts a repeated key only when
all values match, including NULL. Re-enter the password and explicitly
confirm within 120 seconds. Cancel discards the draft and stops a pending
preview. The browser clears an idle review after two minutes and limits
each request to 15 seconds. The server retains only a bounded in-memory
digest and one-use proof until expiry or restart.

Apply rechecks the application session, target, writer, metadata, row version
and values while holding a table lock. A stale plan needs a new preview.
The transaction uses READ COMMITTED, locks existing exact matches through
commit and checks the relation and column grants again before writing and
before commit. Coordinate permission changes with the operator.
A count other than one per intended change or a post-write mismatch stops
the transaction. One batch commits atomically. Other writers can be blocked
briefly. The audit records an intent and outcome without row values or
credentials.

## Recovery

Import progress follows the file's record order, excluding the CSV header.
Each summary covers one batch. During preview, failed counts include invalid
records and key conflicts. Ready and skipped counts describe the proposed
operation. Nothing has been inserted yet. Use **Choose another file** to
discard a blocked preview and select corrected input.

After a confirmed rejection or rollback, the summary marks the whole batch
as **Batch not applied**. Inserted and skipped counts are zero. A batch
failure alone cannot identify the row that caused it. Verify the current
data and schema, then choose the file again and enter the password for a
fresh preview. Check the target and duplicate rule before confirming.
After a verified commit, compare the inserted and skipped counts with the
source count before choosing the next batch. **Skip exact matches** can
identify rows still present with identical values. It cannot establish who
inserted them.

The retry form keeps the last target and duplicate rule in memory alongside
the row statuses. It drops the file, submitted values, password and proof.
Cancel or close the panel to clear the summary. There is no durable job
ledger or automatic cross-restart resume.

After a lost apply response, apply timeout, missing audit completion or
uncertain commit, stop. The panel disables new submissions even if closed
and reopened. Compare the live keys and values, the audit request and the reviewed
input privately before deciding which rows remain. Never automatically
resubmit an uncertain batch. A rollback of the DBMason SQLite file cannot
undo a committed PostgreSQL change. Use the approved database recovery
plan or a separately reviewed correction.

The [release matrix](REPORT_QUALIFICATION.md) uses disposable grants and
fixtures. Live write access requires a separate target-specific review.
