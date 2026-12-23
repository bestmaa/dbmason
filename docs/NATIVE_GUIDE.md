# DBMason native release candidate

Version 0.3.0-rc.1 is for evaluation. The stable installation remains
v0.2.1. Review the release evidence for the exact commit before installing
a candidate. A passing rehearsal alone does not authorize a live switch.

## Compatibility

| Component | Validated scope | What to check |
| --- | --- | --- |
| API and browser | Linux amd64 and arm64 image, Chromium | The Rust service serves both the API and static client on port 39150. Open the root page. The legacy /admin routes are absent. |
| PostgreSQL | 17 | Use a restricted database login. Check schema visibility, role membership and effective access. |
| MySQL | 8.4 LTS | Use the exact account host with the username. Review direct grants and roles separately. |
| Control store | SQLite v1, one writer | Use private local storage with file locks and hard links. Keep the original volume offline during the drill. |
| Published source | v0.2.1 at 6d956d8 | One legacy migration, password sign-in, no existing second factor. |
| Source build | ce664e6 | Three legacy migrations, external connection fields and optional second factors. |
| Other installations | Hold for review | Reproduce their actual image, schema and keys on an isolated copy before approval. |

The amd64 job rehearses both historical images. Both native architectures
boot fresh and migrated volumes. Other engine versions and custom source
builds need separate evidence. The client has bounded reads. Review the [column policy](RESTRICTED_READS.md#column-policy-and-upgrade)
and grant approved columns explicitly to the restricted login before
allowing access. Table-level grants alone cannot display data. Do not rely on display masking to protect confidential fields.

## Use the staging workspace

1. Have the operator follow the [image startup contract](NATIVE_IMAGE.md).
   Use the isolated address they provide. Avoid sharing setup keys, account
   passwords, connection credentials, factor codes or query results.
2. A fresh store asks for the one-time setup key and owner details.
   An upgraded store must show sign-in. Stop if it offers a new owner.
   Sign in with the existing account and complete its second factor.
   Old sessions do not transfer.
3. Choose **Saved connections**. Confirm the server, environment and
   engine before selecting a section. Open **Read data** with a restricted
   login, database, temporary password and the MySQL account host when
   applicable. Check that allowed tables appear and excluded tables stay
   hidden. Start with **Visible tables** and a small row limit.
4. Inspect effective permissions before any management change. The
   [workspace](WORKSPACE_SHELL.md), [connection checks](SAVED_CONNECTIONS.md)
   and [read limits](RESTRICTED_READS.md) describe the available controls.
   A rehearsal must leave grants unchanged. Never apply a plan as a probe.
5. Open **My account** and **Audit trail** with an authorized account.
   Verify the login and completed activity. Investigate missing completions
   against the server before retrying. Sign out and confirm that reopening
   the workspace asks for credentials.

## Operator decision

Record the target alias, window, operator, backup verification and recovery
evidence outside the repository. Use the [migration checks](CONTROL_STORE.md)
and [recovery drill](RECOVERY_DRILL.md). A release reviewer must compare
both restore results and approve the change for the specific installation.
Require separate go-ahead for staging and for each live target.

Stop on failed health, sign-in or factor checks, newly visible data,
permission expansion or audit mismatch. Isolate the candidate, keep its
evidence private and use the original immutable image with matching storage
and keys. Reconcile sessions and any later writes before reopening access.
An SQLite rollback cannot undo a remote database operation.
