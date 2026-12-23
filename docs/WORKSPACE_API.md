# Workspace API v1

The [OpenAPI 3.1 document](../contracts/workspace-v1.json) describes the local
HTTP surface. See [setup and constraints](RUST_WORKSPACE.md) before use.
The two fixed readers on disposable servers are available with a one-time
operator session or an authorized [native account](NATIVE_ACCOUNTS.md).
Each server accepts only the session type for its configured mode.
The GET catalog route accepts no remote credentials, SQL or connection ID.
Account mode also supports POST /api/v1/workspace/{engine}/read with a saved
connection reference, transient database login and a typed operation.
For SQL queries, POST /api/v1/workspace/{engine}/stream accepts the same
envelope with `operation.kind` equal to `query`. It returns newline-delimited
JSON with `application/x-ndjson` and no-store headers.
See [restricted reads](RESTRICTED_READS.md) for SQL scope and limits.
Account mode has a separate [saved connection API](SAVED_CONNECTIONS.md).
The production application keeps its own session, access checks and audit.

## Compatibility

The old route prefix below is `/api/db-manager/v1/connections`. A colon
denotes a path parameter. Unmapped routes continue on the existing server.
Never redirect a saved credential or a session cookie across these boundaries.

| Current method and suffix | Native support |
| --- | --- |
| GET or POST on collection, DELETE /:id | Native account mode has separate list, save and remove actions |
| PATCH /:id/endpoint, POST /:id/test | Native save and check actions include endpoint settings and verification |
| GET /:id/snapshot, GET /:id/observability | Saved connection activity command for aggregate sessions, capacity and uptime. Full dashboard remains in the current application |
| POST /:id/workspace/catalog | GET /api/v1/workspace/{engine}/catalog for a preconfigured reader or POST read with catalog |
| POST /:id/workspace/rows or /query | POST read with rows or query |
| POST /:id/databases, POST /:id/principals | [Native lifecycle](DATABASE_LIFECYCLE.md) |
| GET, POST or DELETE /:id/principals/:principal/access | Current grant workflows only |
| PATCH /:id/principals/:principal/login, POST /:id/principals/:principal/password | Native lifecycle |
| DELETE /:id/principals/:principal | Native lifecycle |

The original pilot GET /api/v1/catalog/{engine} keeps its tuple format.
New clients use named fields and the current manager's relation kinds.
Row estimates and sizes are nullable decimal strings. Preserve them as strings
even for small values. The pilot returns at most 100 relations, compared with
500 on the current application. A truncated inventory cannot prove absence.

## Dispatch and limits

Only a resolved engine and operation can enter the catalog service. Authentication
is checked before registry lookup and again before returning rows. Each adapter
owns its driver, TLS options and SQL. Driver failures are reduced to a domain
failure before crossing the adapter boundary. An unknown engine returns 404
and an unsupported operation returns 422. HTTP methods outside the route
contract return 405. No request can delegate arbitrary management SQL.

The transport bounds streamed bodies at 64 KiB for ordinary requests, 256 KiB
for workspace requests, 8 KiB for identity commands and 1 KiB for launch-key login.
Catalog reads and launch-key logout accept no body. Query strings are rejected. Clients must use the exact origin.
Auth failures on the older tuple route retain their empty response.

## Restricted object discovery

The workspace read operation accepts this example for PostgreSQL.

```json
{
  "kind": "explore",
  "level": "relations",
  "schema": "Sales West",
  "search": "order",
  "offset": 0
}
```

Use the ordinary read envelope with a saved connection reference, database
and restricted credentials. The level is `databases`, `schemas` or `relations`.
Use an empty schema except for PostgreSQL relations. MySQL skips `schemas`.
The result columns are `name` and `kind`. Request the next 100 entries only
when `truncated` is true, keeping the same parent and search. Wildcard
characters are literal. No parent discovery comes from management inventory.

## Streaming queries

The first event contains `kind: "job"` and an opaque `id`. A successful
query emits `columns` with the column names, then `rows` with bounded batches
of strings and nulls. The final `complete` event contains `truncated`.
An `error` event contains a sanitized string HTTP status or `cancelled`.
A disconnected or otherwise incomplete response must discard partial rows.
Clients may POST `{"id":"<job id>"}` to
`/api/v1/workspace/{engine}/cancel` with the same session and exact origin.
An accepted cancellation returns 204; await the stream's terminal event to
know whether cleanup completed. Unknown, finished and foreign jobs return 409.

Job references are in-memory only and bound to the requesting actor, session,
engine and saved connection. The service retains at most ten references.
It rechecks access and revision before publishing each frame of data. The
one-frame channel applies backpressure to engine reads. Existing query and
response limits apply. A complete response follows rollback and audit.

## Query completion

Use the ordinary restricted read envelope with a `completion` operation,
the selected schema and a case-insensitive literal relation search. The MySQL
schema must match the database selected in the envelope. For example:

```json
{
  "kind": "completion",
  "schema": "public",
  "search": "order"
}
```

The response columns are `schema`, `table` and `column`. The service resolves
only query-compatible names and directly approved columns under the transient
login. It verifies up to 25 candidate relations using bounded, zero-row reads.
It returns up to 200 suggestions and indicates clipped coverage with
`truncated`. Narrow the search if the response is limited. A suggestion grants
no permission, and each query run resolves its projection and access again.

## Private saved queries and history

POST `/api/v1/query-library` is a same-origin, account-session endpoint with
the workspace request limit. The JSON `action` selects `list`, `open`,
`save`, `delete`, `settings`, `setHistory` or `clearHistory`. Library items
are addressed by an opaque ID and belong to one account. Lists page at 25
items and return metadata. An explicit `open` returns the encrypted item's
SQL after ownership verification. Saving or updating an item requires a
current saved connection reference and exact target. A stale item is marked
`requiresRetarget` and remains a draft when opened.

History preferences default to disabled. `setHistory` changes recording and
its retention period. `clearHistory` removes that account's history. The
server rechecks the opt-in revision at completion so a pending query cannot
restore history after clearing or disabling it. Saved queries have independent
retention and deletion. The audit trail records only action metadata and
opaque item fingerprints.

| Action | Additional input |
| --- | --- |
| `list` | `kind` (`saved` or `history`), `offset` |
| `open` | `kind`, `id` |
| `save` | `previous` (null or ID and version), `name`, `target`, `sql`, `retentionDays` (null or 1–365) |
| `delete` | `kind`, `id`, `version` |
| `settings` | none |
| `setHistory` | `enabled`, `retentionDays` (1–30) |
| `clearHistory` | none |

The saved target contains the connection ID and revision, engine, database,
restricted user, and nullable MySQL account host. It contains no password.

For a successful streamed query, the optional terminal field
`historyWarning: true` reports that an enabled history write failed. The
query's completion and truncation result remain valid.

## Typed read-only reports

Use `reportFields` in the restricted read envelope to discover the authorized
columns of one exact schema and table. The result has `column` and `type`
columns, with types `text`, `number`, `date`, `instant` and `other`. The
response is limited to 200 approved fields. Discovery uses the transient
login and does not confer permission to execute a report.

Submit `report` through the same read envelope or its streaming endpoint.
The report contains one to three sources from the selected connection, up
to two equality joins, one to sixteen output fields, up to six AND filters
and a preview limit of 1–100 rows. Source indices are zero-based. Each join
connects the next source to an earlier source, and is either `inner` or `left`.
PostgreSQL schemas belong to the selected database. MySQL schemas may be
different databases on the selected server.

```json
{
  "kind": "report",
  "sources": [
    { "schema": "sales", "table": "orders" },
    { "schema": "lookup", "table": "customers" }
  ],
  "joins": [
    { "kind": "inner", "left": { "source": 0, "column": "customer_id" }, "right": { "source": 1, "column": "id" } }
  ],
  "fields": [
    { "kind": "day", "field": { "source": 0, "column": "ordered_at" } },
    { "kind": "count", "field": { "source": 0, "column": "id" } },
    { "kind": "sum", "field": { "source": 0, "column": "amount" } }
  ],
  "filters": [
    { "field": { "source": 0, "column": "amount" }, "op": "gte", "value": "10" }
  ],
  "limit": 100
}
```

`value` projects a field, `day` derives its UTC date, `count` counts
non-null values, and `sum` adds exact numeric values. When any aggregate is
selected, `value` and `day` fields are grouping keys. Joins can multiply rows,
which affects both counts and sums. The result column labels identify their
source and operation, such as `sum(s1.amount)`. Null values are retained.

Filters support `eq`, `ne`, `lt`, `lte`, `gt`, `gte`, `isNull` and `notNull`.
Use strings for scalar values and null for the two null operators. The engine
validates compatible field types and binds values as parameters.

Report execution rechecks every referenced field and each source's approved
column metadata. The same bounded reader, cancellation job, and read-only
database session apply. The preview is withheld until the data and source
checks succeed. Results use the usual read or NDJSON response shapes. An
incomplete stream must be discarded. Reports do not create query-history
entries. Audit records retain the action and its opaque target fingerprint.

## Explicit bounded exports

Send the `export` operation through the restricted streaming endpoint using
the same saved connection, target and transient login envelope. Only an actor
with the `canExport` capability is authorized. The `source` is a `page`,
`search` or `report` operation with explicit output fields. Its limit must
equal `maxRows`. Current filtered page offsets and cursor values are honored.

```json
{
  "kind": "export",
  "format": "csv",
  "maxRows": 50,
  "maxBytes": 1048576,
  "source": {
    "kind": "page",
    "schema": "public",
    "table": "orders",
    "columns": ["id", "name"],
    "describe": false,
    "limit": 50,
    "offset": 0
  }
}
```

Export streams return `job`, one or more `chunk` events containing UTF-8
`text`, and a `complete` event with `rows`, `bytes` and `truncated`, or an
`error` event. Each chunk is at most 16 KiB of file content. Assemble the
chunks in order and accept the file only after the terminal byte count
matches. `maxBytes` must be between 1,024 and 1,048,576. A limited file is
identified by the terminal truncation flag. JSON additionally contains
`columns`, `rows` and `truncated` in its document. Cancel by the same job ID
used for read streams. Buffered `/read` requests do not support `export`.

No download link or temporary file is stored. Server validation and source
authorization run again at execution, with an additional grant recheck
before the file is released. The audit review reports completed export
row and byte counts alongside its scope fingerprint and outcome.

## Private workspace locations

POST `/api/v1/locations` requires a current catalog account session and
the same-origin JSON request policy. `list` returns the account's favorites
and recent databases, with bounds of fifty and twenty respectively.
Each item contains the saved connection reference (`id` and `revision`),
database name, favorite flag and nullable `recentAt` timestamp in Unix
milliseconds.

To change a favorite use the `setFavorite` action with `location` containing
the connection reference and database, and `enabled` set to true or false.
Adding a favorite requires a previously verified location owned by the
current account. `clearRecent` clears recent references and preserves
favorites. Each operation returns the updated lists.

The server updates recent references only after successful restricted reads
or exports, and invalidates pending updates when an account clears its
recents. The list discards connections whose saved revision is stale or
missing. Opening a reference requires a fresh target and live access checks
on the ordinary workspace read endpoint. No location conveys database
permission or holds a login password, query or result.

## Regeneration and testing

From the repository root run `node scripts/generate-workspace.mjs` after a
contract change. The catalog and reader API modules and the HTTP error mapping are
replaced. The logic, state, connector and engine implementations are handwritten.
Use `node scripts/generate-workspace.mjs --check` in CI to detect drift. The
generator supports the schema subset used here. Adding operations requires
extending the generator and the dispatch tests together.

The browser command in the setup guide also calls the existing catalog endpoint
handler through its real validation, authorization, vault and engine services.
Only the control record lookup and audit sink are in memory. It compares visible
rows with the live native response on each fixture, checks the tuple route,
compares error codes and validates synthetic decimal counters beyond the
JavaScript safe integer range. No user records or production secrets are needed.
