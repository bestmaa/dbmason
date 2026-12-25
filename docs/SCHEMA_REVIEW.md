# Offline schema review

Use this opt-in design tool to review a proposed migration on a disposable
copy. The CLI reads files and prints a report. It has no connection options,
execution command, saved credentials, or integration with the application API.
Only the isolated qualification test executes generated DDL.

## Scope

Review one PostgreSQL 17 schema or MySQL 8.4 database at a time. Use a complete
catalog from the intended database and identity. The graph lists indexes,
direct dependent views and ordered foreign key pairs, including visible
references across namespaces. The reviewer blocks renames, transfers and drops
on tables with visible view or foreign key dependencies. It checks index names
and ordered column lists, and refuses to drop unique indexes or indexed columns.
There is no automatic cascading drop.

The supported subset uses ordinary, unpartitioned tables, simple indexes,
lowercase ASCII names starting with a letter and at most 63 characters, and
up to 12 steps. Each file is bounded to 1 MiB and each snapshot to 4,096 facts.
Unsupported identifiers and incomplete row counts stop review. Exclude
triggers, check constraints, expressions, inheritance, generated columns,
external code, grants and other dependencies that the graph cannot represent.
Catalog visibility can be partial, especially on MySQL. Review those details
independently. A matching fingerprint only covers captured facts.

| Step                       | Fields beyond `kind`                                                                |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `createTable`              | `table`, `columns` of up to 16 objects with `name` and `type` (`integer` or `text`) |
| `addColumn`                | `table`, `name`, `type` for a nullable column                                       |
| `createIndex`, `addUnique` | `table`, `name`, ordered `columns` of 1–16 names. MySQL requires integer fields     |
| `renameTable`              | `table`, `to`                                                                       |
| `renameSchema`             | PostgreSQL only, `to`                                                               |
| `transferOwner`            | PostgreSQL only, `table`, `to` for the new role                                     |
| `dropColumn`, `dropIndex`  | `table`, `name`                                                                     |
| `dropTable`                | `table`                                                                             |

## Permission review

An independent reviewer supplies a trusted policy file for the exact scope.
Protect that file and all captures with filesystem permissions. The policy
is a local review control. Anyone who can change it can change the review
decision. Database privileges and deployment approvals remain separate.
Check authority for the intended owner, schema creation rights and any
access changes explicitly. Keep backup and restore authority separate.

For example, save the following as `policy.json` for PostgreSQL. For MySQL
set the engine to `mysql` and set both names to the selected database.

```json
{ "engine": "postgresql", "database": "example", "schema": "workshop", "allowDrop": false }
```

Save the proposed changes as `steps.json`.

```json
[
  { "kind": "addColumn", "table": "items", "name": "score", "type": "integer" },
  { "kind": "createIndex", "table": "items", "name": "items_score", "columns": ["score"] }
]
```

## Capture and compare

Install the repository dependencies. In a private directory, use the CLI
from the checkout and your ordinary database client with a configured login.
The following shell examples use the repository root as the working directory.
Choose the command for one engine. Inspect the fixed catalog text before use.

```sh
umask 077
set -o pipefail
review=./scripts/schema-review/cli.mjs
node "$review" catalog postgresql | psql -XqAt -v ON_ERROR_STOP=1 -v schema=workshop -d example > before.jsonl
# MySQL alternative
node "$review" catalog mysql | mysql --batch --raw --skip-column-names workshop > before.jsonl
```

```sh
node "$review" graph before.jsonl
node "$review" preview before.jsonl steps.json policy.json
```

Review the graph, lock warnings, SQL and recovery steps. Every drop requires
`allowDrop` in the policy and a separate acknowledgement from `required`.
Preview withholds destructive SQL until recheck. Enter the exact revision
and the individually approved identifiers, in order, in `proof.json`.

```json
{ "revision": "<64 hexadecimal characters from preview>", "drops": [] }
```

Repeat the capture into `fresh.jsonl` immediately before rechecking.

```sh
node "$review" recheck fresh.jsonl steps.json policy.json proof.json
```

Any change to captured facts, policy or step order invalidates the revision.
A proof identifies a review and can be replayed with identical inputs. It
does not grant live access or hold locks. Stop concurrent schema changes,
verify a backup on a copy, check duplicate data before unique constraints,
and review maintenance windows and lock budgets separately.

## Recovery

After an interruption, roll back any open PostgreSQL transaction and capture
the actual catalog again as `after.jsonl`. Use the new schema name after a
rename. MySQL DDL can commit each step independently.

```sh
node "$review" inspect before.jsonl steps.json policy.json after.jsonl
```

The report includes observed facts. A unique match against an ordered prefix
shows how many steps appear applied and which remain. Ambiguous matches or
drift return `unknown`. Investigate those cases manually. Start a fresh
review for remaining work. Use the verified backup for lost data. Matching
schema metadata cannot prove that table data survived.

## Qualification

Run `node --test tests/schema-review/*.test.mjs` for contract checks.
With the two image digests from the repository test compose files already
available, run `node tests/schema-review/qualify.mjs`. It starts fresh
containers without networking, host ports or mounted data, exercises the
catalog and DDL on fixtures, and removes them on exit.
