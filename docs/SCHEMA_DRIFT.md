# Local schema drift review

This opt-in evaluation for [#96](https://github.com/bestmaa/dbmason/issues/96)
compares selected development, staging and production environments. Use it
from a trusted Linux or WSL account with Python 3.11 or later and the matching
`psql` or `mysql` clients. Run the review before approving a deployment. The
command opens a short read-only catalog session per selected environment and
returns a report on stdout.

## Scope and access

Use independently authorized credentials for every selected database. Use a
dedicated local account for each target with permission to connect to that
database. PostgreSQL requires `USAGE` on the chosen schema. MySQL requires a
direct database-level `REFERENCES` grant and `lower_case_table_names=0`. On
MySQL, the authenticated `user@host` must match the configured account exactly.
Use local Unix sockets and keep the clients, configurations and socket paths
under trusted control. Supply separate passwords with a local secret provider
through `DBMASON_DRIFT_DEVELOPMENT_PASSWORD`, `DBMASON_DRIFT_STAGING_PASSWORD`
and `DBMASON_DRIFT_PRODUCTION_PASSWORD` as applicable. The review requires
`--allow-production` for every run that includes production.

Pairs are compared on the same supported server version. The evaluation
supports PostgreSQL 17 and MySQL 8.4. Cross-engine, different patch versions,
unavailable catalogs, restricted visibility and incomplete captures yield
`unknown`. The bounds are one database and schema per environment, 4,096
catalog facts per target, four seconds per catalog statement and six seconds
per client process. A server may still be finishing work after a timeout.

The projection covers ordinary tables, typed columns, simple ordered indexes,
and primary, unique and in-schema foreign key constraints. PostgreSQL keeps
catalog identifier case. MySQL preserves table case and normalizes ASCII
column, index and constraint names to lowercase. Examples of incomplete
coverage include generated columns, defaults, unsupported identifiers,
expression and partial indexes, partitioning, check constraints and visible
out-of-scope object types. Review routines, views, triggers, grants, default
expressions, database settings and other uncovered details independently.
Catalog queries inspect metadata flags and attributes. Their output excludes
application rows, SQL definitions and view text. Equality covers the declared
projection and recorded migration identifiers.

## Prepare a review

Use a private directory and a 32-byte secret encoded as 64 lowercase hex
characters in `DBMASON_DRIFT_KEY`. Keep the key available for rechecks of the
same review. Report references use this key so the report can be shared
without revealing target paths, usernames, object names, migration names or
client errors.

Save `manifest.json` with two or three selected environments and one baseline.
Use a distinct 32-character lowercase hex revision token for each environment.
Bind it to the independently verified deployment and replace it whenever the
deployment target or configuration changes. Use an actual local socket
directory for PostgreSQL and a socket file for MySQL. Set MySQL `port` to
`3306` for the local socket form and use the database name as `schema`.

```json
{
  "baseline": "development",
  "expectedMigrations": ["001_initial", "002_add_index"],
  "intentional": [],
  "environments": {
    "development": {
      "engine": "postgresql", "socket": "/private/dev", "port": 5432,
      "database": "example_dev", "schema": "app", "user": "schema_reader",
      "accountHost": null, "revision": "11111111111111111111111111111111",
      "migrationReceipt": "development.json"
    },
    "staging": {
      "engine": "postgresql", "socket": "/private/staging", "port": 5432,
      "database": "example_staging", "schema": "app", "user": "schema_reader",
      "accountHost": null, "revision": "22222222222222222222222222222222",
      "migrationReceipt": "staging.json"
    }
  }
}
```

Supply one migration receipt from the trusted deployment record for each
environment. The comparator reads these files instead of querying migration
history tables. Receipt paths resolve relative to the manifest. For example,
`staging.json` can record a deployment with one pending migration.

```json
{
  "environment": "staging",
  "revision": "22222222222222222222222222222222",
  "applied": ["001_initial"]
}
```

## Run and interpret the review

```sh
python3 -B scripts/schema-drift/compare.py compare /private/manifest.json > /private/review.json
python3 -B scripts/schema-drift/compare.py recheck /private/manifest.json /private/review.json
```

Each report includes keyed environment revisions and a review reference.
An unavailable receipt appears separately from metadata coverage. A missing
object includes the environment where it is absent. A rename appears as an
object missing on each side. Review the approved migration history to confirm
the relationship. Index column order and the supported properties participate
in comparisons. Proposed remediation is advisory text.

Record an approved intentional difference by adding its `reference` to
`intentional` in the manifest and rerunning the comparison. A reference is
specific to the difference and the selected endpoint revisions. Intentional
findings remain visible. A fully observed review with only approved
differences reports `intentional-differences`.

Exit `0` means the report has complete coverage for the scoped comparison.
Read the `status` field for `identical`, `drift` or `intentional-differences`.
Exit `1` means invalid input or missing production opt-in. Exit `2` means
`unknown`. Exit `3` means a recheck invalidated the review. Recheck captures
fresh evidence and requires an exact match with the complete earlier report.
Changes to observed facts, endpoint configuration, receipts or review policy
invalidate it. Snapshots are taken sequentially. Coordinate the capture with
deployment activity when it must represent a stable window.

If a check is unknown, verify each target and its authorization independently,
refresh the deployment receipts and take a new capture. If a recheck becomes
invalid, put aside the prior review and use the fresh report to decide whether
another review is needed. A confirmed difference can inform a separate
migration review and approval. The comparator only reads metadata and local
files, so its failure needs no database rollback.

## Qualification

```sh
python3 -B tests/schema-drift/unit.py
python3 -B tests/schema-drift/real.py
```

The real test uses the repository-pinned PostgreSQL and MySQL images already
present in Docker. It uses disposable containers with networking disabled
and no published ports. The fixtures verify dedicated catalog access, denied
application reads, reduced metadata visibility and database query logs.
