# DBMason native release candidate

Version 0.3.0-rc.2 is prepared for evaluation. Stable installations remain
on v0.2.1. This guide records the checks required before use. Publication,
staging and each live installation require [separate decisions](RELEASE_PROCESS.md).

## Compatibility

| Component | Candidate scope | What to check |
| --- | --- | --- |
| API and browser | Linux amd64 and arm64 image, Chromium | The Rust service serves both the API and static client on port 39150. Open the root page. The legacy /admin routes are absent. |
| PostgreSQL | 17 | Use a restricted database login. Check schema visibility, role membership and effective access. |
| MySQL | 8.4 LTS | Use the exact account host with the username. Review direct grants and roles separately. |
| Control store | SQLite v3, one writer | Use private local storage with file locks and hard links. Verify the candidate with the matching key. Keep the original volume offline during the drill. |
| Published source | v0.2.1 at 6d956d8 | One legacy migration, password sign-in, no existing second factor. |
| Source build | ce664e6 | Three legacy migrations, external connection fields and optional second factors. |
| Earlier native store | Exact v1 or v2 schema | Migrate an offline copy. Check fresh sign-in, setup provenance and encrypted query state where present. Retain the original snapshot for its matching image. |
| Current native store | Exact v3 schema | Verify an isolated copy. The migration utility rejects a second migration of v3. |
| Other installations | Hold for review | Reproduce their actual image, schema and keys on an isolated copy before approval. |

The amd64 job rehearses both historical images. Both native architectures
boot fresh and migrated volumes. Other engine versions and custom source
builds need separate evidence. The client has bounded reads. Review the [column policy](RESTRICTED_READS.md#column-policy-and-upgrade)
and grant approved columns explicitly to the restricted login before
allowing access. Table-level grants alone cannot display data. Do not rely on display masking to protect confidential fields.

## Check the staging workspace

1. Obtain staging approval and use a separate volume and synthetic data.
   Follow the [image startup contract](NATIVE_IMAGE.md#startup-contract).
   Verify the approved digest, version, origin and a successful
   `/api/health` response. Check each managed database independently.
   Keep keys, account details, credentials and query results private.
2. A fresh store asks for the one-time setup key and owner details.
   An upgraded store must show sign-in. Stop if it offers a new owner.
   Sign in with the existing account and complete its second factor.
   Old sessions do not transfer.
3. Choose **Saved connections**. Confirm the server, environment and
   engine before selecting a section. Open **Read data** with a restricted
   login, database, temporary password and the MySQL account host when
   applicable. Check that allowed tables appear and excluded tables stay
   hidden. Start with **Visible tables** and a small row limit.
4. Repeat the [reporting checks](REPORT_QUALIFICATION.md) in English and
   Hindi at both screen sizes. Filter by date and exercise, follow a
   relationship, preview a joined report and compare the permitted export.
   Test denied access, cancellation and retry. With a second account, check
   that saved queries and favorites stay private. Verify history starts off
   for a new account. Compare observed timings and memory with approved limits.
5. Inspect effective permissions before any management change. The
   [workspace](WORKSPACE_SHELL.md), [connection checks](SAVED_CONNECTIONS.md)
   and [read limits](RESTRICTED_READS.md) describe the available controls.
   A rehearsal must leave grants unchanged. Never apply a plan as a probe.
6. Leave `DBMASON_RECORD_GRANTS` unset for the standard rehearsal.
   Verify that PostgreSQL edits and imports are denied. Evaluate
   [record changes](RECORD_CHANGES.md) only in a separately approved
   disposable database with a restricted writer, verified TLS and an
   engine recovery plan. MySQL record changes are unsupported.
7. Open **My account** and **Audit trail** with an authorized account.
   Verify the login and completed activity. Investigate missing completions
   against the server before retrying. Sign out and confirm that reopening
   the workspace asks for credentials.

## Operator decision

Keep a private record of the target alias, approved maintenance window,
operator, reviewer, backup restore check, candidate digest and rollback
choice. Use the [migration checks](CONTROL_STORE.md) and
[recovery drill](RECOVERY_DRILL.md). Compare both restore results with the
approved recovery time. After staging passes, obtain explicit approval for
one installation. Repeat the health, login, permissions, read and audit
checks on that installation using its approved read-only scope. Review the
outcome before requesting another target. Keep synthetic write tests isolated.

Stop on failed health, sign-in or factor checks, newly visible data,
permission expansion or audit mismatch. Isolate the candidate, keep its
evidence private and use the original immutable image with matching storage
and keys. Reconcile sessions and any later writes before reopening access.
An SQLite rollback cannot undo a remote database operation.
