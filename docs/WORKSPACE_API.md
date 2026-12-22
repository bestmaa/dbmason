# Workspace API v1

The [OpenAPI 3.1 document](../contracts/workspace-v1.json) describes the local
HTTP surface. See [setup and constraints](RUST_WORKSPACE.md) before use.
The two fixed readers on disposable servers are available with a one-time
operator session or an authorized [native account](NATIVE_ACCOUNTS.md).
Each server accepts only the session type for its configured mode.
The catalog route accepts no remote credentials, SQL or connection ID.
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
| GET /:id/snapshot, GET /:id/observability | Current inventory and activity views |
| POST /:id/workspace/catalog | GET /api/v1/workspace/{engine}/catalog for a preconfigured reader |
| POST /:id/workspace/rows or /query | Current restricted workspace only |
| POST /:id/databases, POST /:id/principals | Current management routes only |
| GET, POST or DELETE /:id/principals/:principal/access | Current grant workflows only |
| PATCH /:id/principals/:principal/login, POST /:id/principals/:principal/password | Current account management only |
| DELETE /:id/principals/:principal | Current account deletion only |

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

## Regeneration and testing

From the repository root run `node scripts/generate-workspace.mjs` after a
contract change. Only the catalog API module and the HTTP error mapping are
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
