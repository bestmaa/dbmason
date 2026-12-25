# Estimated read plans

This opt-in [#102 evaluation](https://github.com/bestmaa/dbmason/issues/102)
compares two fixed equality filters on disposable data. Open the resulting
HTML file locally. The report is static and makes no network requests.
There is no endpoint, saved-server mode, SQL input or execution analysis.

## Run locally

Use Linux or WSL with Python 3.11 or later and a trusted local Docker daemon.
Preload the pinned images from the [fixture harness](../tests/diagnostics/servers.py).
The harness disables pulls and networking, publishes no ports and removes the
container and anonymous volumes when the run finishes.

```sh
docker pull postgres:17-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193
docker pull mysql:8.4.10@sha256:c592c15aaf4a1961e15d82eb31ea5987dda862d1c4b1e93424438c0e91dc1f8d
python3 -B scripts/estimated-plans/review.py postgresql compare > /tmp/pg-plans.html
python3 -B scripts/estimated-plans/review.py mysql compare > /tmp/mysql-plans.html
```

Replace `compare` with `indexed` or `unindexed` to inspect just one read.
The command writes one audit event to standard error. A failed run exits
with status 1 and emits no report. Only open a report after a successful run.

## Read the estimates

Each filter selects the same identifier with a 50-row limit. One filter
column has a secondary index. The other contains identical values without
an index. The fixture owner gathers statistics before inspection.

| Engine | Indexed example | Unindexed example | Meaning |
| --- | --- | --- | --- |
| PostgreSQL 17 JSON | Index Scan | Seq Scan | Rows emitted per node and cumulative total cost including child nodes |
| MySQL 8.4 JSON v1 | ref | ALL | Rows examined per scan and cost for the query block |

These are estimates. No timing or observed row count is available. Cost units
are specific to each engine. Statistics and data distribution affect the
optimizer's choice. An absent estimate displays as unavailable. An unsupported
shape or malformed value fails the entire comparison.

## Safety boundary

Only trusted fixture setup uses the owner. Each inspection runs in a new
read-only transaction as the same temporary non-owner, with direct column
grants on the projection and both filter columns. Before sending the fixed
plan request, the client checks the database, identity, engine version,
base table and grants in that session. MySQL also requires the exact local
account and expected grant listing. PostgreSQL checks role attributes and
membership. No fallback uses the owner. Live servers remain out of scope.

Each command runs one inspection at a time. Each inspection allows one
second for locks, five seconds for supported server statement limits and
seven seconds for the client including authentication. Docker startup and
teardown are separate. A client timeout kills the local Docker client.
Server work may continue until the engine timeout or container removal.
The reader rejects plans over 64 KiB or more than eight PostgreSQL nodes.
MySQL accepts only one table access. Filters, object names, raw plans,
credentials and database errors stay out of reports and audit events.
Protect the local host and Docker daemon. Independent commands do not share
a concurrency limit or the installed service's identity and audit systems.

## Verify

```sh
python3 -B tests/estimated-plans/unit.py
python3 -B tests/estimated-plans/real.py
```

The tests cover unsupported input, redaction, malformed and oversized plans,
client deadlines, blocked tables, denied objects and revoked column access.
The real fixtures compare all target rows before and after inspection.
