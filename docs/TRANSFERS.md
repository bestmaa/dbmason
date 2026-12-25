# Rehearse a table transfer

This opt-in Linux command moves synthetic rows between two disposable servers.
It covers PostgreSQL 17 to PostgreSQL 17, MySQL 8.4 to MySQL 8.4 and each
cross-engine direction. It uses no saved connections, workspace session,
joins or management API. Production use and cutover need separate review.

## Scope and recovery review

Before a rehearsal, have the operator and reviewer check the following.

1. Use a trusted local Docker host and Python 3 with the same `cryptography`
   dependency as [local backups](LOCAL_BACKUPS.md). Cache the
   [pinned images](../scripts/snapshots/runtime.py) locally. Both containers
   must have distinct full IDs, network mode `none`, names beginning with
   `dbmason-transfer-test-` followed by 16 lowercase hex digits, and only
   disposable volumes. Use fresh, unprivileged containers. Never attach an
   existing data volume or mount host files. Docker access is privileged.
2. Create a source table and an **empty, disposable destination** with a
   plain primary key. Keep the definition used to recreate the stage.
   Check both tables for triggers, rules, dependencies, other writers and
   side effects. In particular, a restricted MySQL login cannot enumerate
   all triggers. Freeze data and schema changes for the entire run.
3. Provision `transfer_reader` with SELECT on the source and
   `transfer_writer` with SELECT and INSERT on the destination. Use only
   schema usage and login access beyond those rights. Use PostgreSQL TCP
   password authentication on loopback, or MySQL socket accounts with the
   exact host `localhost`. Review effective rights, including inherited
   access, separately. The client checks the active identity and table
   grants. It never issues grants or creates objects.
4. Supply different passwords of 16 to 256 characters through
   `TRANSFER_READER_PASSWORD` and `TRANSFER_WRITER_PASSWORD` from a trusted
   secret source. The command forwards only the corresponding password to
   each database client. Restrict access to the host, process environment
   and database logs. Use a private directory owned by the operator with
   mode 0700 and regular files with mode 0600.
5. The recovery point records the pristine empty stage and its mapped
   schema. No existing rows can be overwritten. Recovery means discarding
   the exact disposable stage after confirming the ID and provisioning a
   new empty one from the reviewed definition. The receipt contains no
   row data and cannot restore a populated database.

## Prepare the request

Save a private file such as `/private/transfer/request.json`. Replace both
placeholders with full container IDs. Select the PostgreSQL `public` schema
or the MySQL schema matching its database. Use lowercase ASCII identifiers
of up to 48 characters starting with a letter, then letters, digits or
underscores. Map every column once, with the single signed bigint primary
key first. The adapters check the existing schema and never infer DDL.

```json
{
  "source": {
    "engine": "postgresql", "container": "<source-id>",
    "database": "dbmason", "schema": "public", "table": "items"
  },
  "destination": {
    "engine": "mysql", "container": "<destination-id>",
    "database": "dbmason", "schema": "dbmason", "table": "stage"
  },
  "columns": [
    ["id", "item_key"], ["amount", "amount"], ["label", "label"],
    ["raw", "raw"], ["happened", "happened"]
  ],
  "quiesced": true,
  "batchSize": 2
}
```

| PostgreSQL | MySQL | Rule |
| --- | --- | --- |
| bigint | signed bigint | Copy generated identity or auto-increment values into a plain key. Never advance a generator. |
| numeric(p,s) | decimal(p,s) | Require matching precision and scale. Preserve exact decimal strings. |
| varchar(n) | utf8mb4 varchar(n) | Match declared lengths. Preserve UTF-8 bytes and review changes in collation and comparison semantics. |
| bytea | blob | Preserve raw bytes, including empty values and zero bytes. |
| timestamp(6) with time zone | timestamp(6) | Normalize to UTC microseconds from 1970-01-01 00:00:01 through 2038-01-19 03:14:07. Original offsets are unavailable. |

Apply the rules in either direction and within each engine. Match nullability
exactly. Unsupported types, computed columns, incompatible declarations,
text containing NUL and values outside the portable bounds block the copy.
Each snapshot holds at most 256 rows, eight columns and 4096 bytes per
cell in memory. One extra row detects overflow. Each transaction writes
one to 32 rows. The command uses the same bounded local Docker transport
as backups and a 12-second client deadline.

## Review and run

```sh
request=/private/transfer/request.json
python3 -B scripts/transfers/transfer.py preview "$request"
```

Preview reads both servers without changing them. Review the IDs, table
mapping, source count, schema details, warning list and ordered batch
checksums. The private receipt lasts 30 minutes. Its approval digest binds
the complete review including warnings. Proceed only when the reviewer
accepts the changes in semantics and confirms the empty destination.
Set `point` and `approval` from that preview, and independently check
`destination` against the intended full container ID. Host controls govern
who can approve. A digest alone cannot authenticate a reviewer.

```sh
python3 -B scripts/transfers/transfer.py copy "$request" "$point" \
  --approve-destination "$destination" --accept-review "$approval"
python3 -B scripts/transfers/transfer.py verify "$request" "$point"
```

Each table read uses one ordered snapshot. The two servers have independent
transactions. Keep both quiesced. The source snapshot must match the
review before copying. Committed stage rows are the durable checkpoint.
After interruption, repeat the same approved copy. It rechecks every
existing batch before appending. A partial, reordered or altered batch
blocks the operation. No retry overwrites a row or skips a conflicting key.

Verification compares counts and SHA-256 over ordered JSON arrays of
lowercase hex values and distinct JSON nulls. A fresh source and stage
read must match before `ready` becomes true. Errors exit nonzero. A data
mismatch identifies the first affected one-based batch and blocks readiness.
For an uncertain write, inspect with `verify` before resuming. On drift,
expiry or failed verification, keep the stage isolated and follow the
recovery procedure above. No command promotes the stage.

## Tests

```sh
python3 -B tests/transfers/unit.py -v
TRANSFER_ISOLATED_TESTS=1 python3 -B tests/transfers/real.py
```

The real suite provisions and retires four isolated containers. Its
[fixture definitions](../tests/transfers/infrastructure) show the tested
tables and grants. It interrupts a process after commit, verifies recovery
and idempotent retries, rejects changed source rows and widened rights,
compares unchanged grants and source data, and detects corruption in the
second batch. All four directions must produce the same checksum.
