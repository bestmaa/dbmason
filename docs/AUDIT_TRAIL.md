# Reviewing account workspace activity

Sign in as an owner or administrator and open **Audit trail** from the
account screen. Expand an entry to see its request ID, target fingerprint,
connection number when available, duration and plan fingerprint. Compare
the plan on a successful preview with the matching confirmation and
verification. The fingerprint cannot confirm a change.

Completed `workspace.export` entries also show the exported row and byte
counts and whether the file was limited. The target fingerprint covers the
selected export scope, including the approved projection and filter operators.
It excludes filter literals and exported values. A failed or cancelled
export records its outcome without a completed-file count.

**Missing completion** lists requests that have no later terminal record
for the same action and request ID. A running operation also appears here.
Choose **Refresh latest** after allowing time for the operation to finish.
**Older events** retrieves the next page. Times are in UTC.

## Investigating an interruption

1. Pause changes to the affected target. Record the request ID, actor,
   connection, time, operation and plan from the review screen. If the
   connection API returns HTTP 503 with `AUDIT_INCOMPLETE`, use the request
   ID in the response. A failed intent write prevents dispatch.
2. Compare the saved connection and the live server. Inspect the exact
   PostgreSQL role or MySQL user and host, login state, database owner,
   grants and dependencies as applicable. Compare with the approved plan.
   After a lost password response, verify the identity before considering
   a separately reviewed rotation.
3. Restore the writer if necessary. Preserve the original records. Document
   the observed state alongside the incident. If another change is required,
   start a new preview. There is no replay or edit operation in this view.

| Reason | What the service observed |
| --- | --- |
| denied, stale, blocked | Permission check, revision or plan conflict, or dependencies prevented the requested operation. |
| preview | A new confirmation proof was issued. |
| verified | The engine change and its verification completed. |
| partial | The engine acknowledged independently committed DDL, but verification did not finish successfully. |
| uncertain | Dispatch was authorized and the service cannot confirm the final outcome. This also covers a possible transaction rollback. |
| timeout, remote | A deadline or engine error occurred outside a confirmed write. |

A terminal failure can coexist with changes on the server. SQLite and the
managed engines have independent commit boundaries. The service never
retries a change to repair an audit gap. The original single-use confirmation
is consumed before dispatch. A missing terminal write leaves the intent in
place even when the operation completed.

## Access and storage

- `GET /api/v1/audit/{view}/{cursor}` requires a current account session
  with owner or admin access. Choose `all` or `missing` and start at
  `latest`. Use the last event ID as the exclusive cursor for older entries.
  The response has up to 50 events and a `more` flag. All write methods
  are disabled. Operators and viewers cannot read this endpoint.
- The account service appends to the existing v1 audit table. Setup, sign-in,
  sign-out, account and factor operations use the local transaction. Actor
  zero means no authenticated identity at that step. A successful sign-in
  records the resolved actor at completion. Session checks are omitted.
- Connection operations, lifecycle previews and changes, catalog requests
  and restricted reads record intent before work. Completion uses the
  original actor and survives session revocation. Permission checks still
  gate response data. An interrupted request can leave an open intent.
- The v1 outcomes remain requested, succeeded and failed. The message holds
  a fixed reason, engine and optional plan fingerprint. Target fingerprints
  support correlation without storing raw identifiers in new events.
  SQL, result values, credentials, proof tokens and driver text are omitted.
  Historical free text stays in the original store and is hidden in review.
- Protect the SQLite file, backups and process logs separately. Append-only
  access applies to the product APIs. A host administrator with write access
  to the file can change it. The separate launch-key catalog demonstration
  has no account store. Existing installations keep their current access
  rules until a reviewed cutover.

## Rehearsal

Run the [native checks](RUST_WORKSPACE.md) against isolated fixtures.
The lifecycle tests reject intent and completion inserts separately,
check login behavior on both servers and attempt a consumed confirmation.
The review tests cover read authorization, disabled writes, historical
redaction, page boundaries and the missing records. Unit tests simulate
lost verification and uncertain dispatch with the v1 schema.
