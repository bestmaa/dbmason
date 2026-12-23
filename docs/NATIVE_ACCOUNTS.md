# Local account verification

## Run the full rehearsal

Follow the [local workspace instructions](RUST_WORKSPACE.md). The final
command, `node scripts/test-catalog.mjs`, runs the launch-key pilot first,
stops it and then starts separate account-mode processes with fresh and
migrated SQLite fixtures. It reuses only the two disposable reader targets.
The test covers simultaneous setup, account creation, all four application
roles, reauthentication, replay, lockout, revocation and browser navigation.
The shipped application and deployment entrypoint are unchanged.

For manual local verification, prepare an isolated [v2 candidate](CONTROL_STORE.md)
and verify it before starting the binary. Use disposable accounts and catalogs.
Set DBMASON_CONTROL_STORE to the existing candidate filename and supply the
matching CONNECTION_ENCRYPTION_KEY privately. Omit DBMASON_LAUNCH_KEY.
A fresh candidate also requires DBMASON_SETUP_KEY, an independent random
32-byte value encoded as 64 hex characters. Enter it once in the setup form.
Remove it from the environment after setup. A single immediate transaction
checks the fresh marker and empty user table, creates the owner, records
completion and issues a session. Losing the owner cannot reopen setup.

Use the exact loopback origin from the rehearsal. A browser must accept
Secure cookies on that origin. Keep this service private. Public deployments
still require HTTPS, configured public origin handling, connection scoping,
[audit review](AUDIT_TRAIL.md) and a separate cutover review.

## Identity boundary

The native service owns the SQLite writer and session lifecycle. Use the
same boundary for any future managed provider or generated route.

| Responsibility | Runtime binding |
| --- | --- |
| Principal lookup | Verify the cookie digest and expiry, join an active user, reload roles from the candidate |
| Provider authentication | Verify password and any enrolled factor in one transaction before session issuance |
| Application policy | Resolve the actor in shared identity policy, then dispatch only authorized actions |
| Catalog handlers | Both compatibility and workspace routes call the same check before and after an engine read |
| Client | Render server capabilities and validate response shapes. Every mutation repeats authorization on the server |

GET /api/v1/identity returns the mode, setup state and current public actor
when available. POST accepts one JSON object up to 8 KiB with an action.
Writes require the exact origin. Never send credentials in URL parameters.
The account cookie is host-only, Secure, HttpOnly and SameSite Strict.
It expires after 15 minutes. SQLite holds only a SHA-256 digest of the
random token. Logout deletes that session immediately.

| Action | Required inputs and effect |
| --- | --- |
| setup | Name, email, password of at least 12 characters and private setup key |
| login | Email and password plus code for an enrolled user |
| logout | Clear the current session |
| members | Owner or admin, with an after cursor starting at zero. Returns up to 50 accounts |
| create | Owner or admin supplies name, email and initialPassword. New users start as viewers |
| access | Owner or admin supplies id, roles and suspended. Revoke all sessions of that user |
| prepare | Issue a secret and a session-bound five-minute enrollment challenge |
| enable | Confirm the challenge and authenticator code. Return eight recovery codes once |
| disable | Remove the factor and remaining recovery hashes |

Create, access and factor changes require the acting user's password.
An enrolled actor must also supply a fresh code for account changes or
disabling the factor. Enabling and disabling revoke all of the actor's
sessions. Only owners can modify owners or assign that role. At least one
active owner must remain. Owners, admins and operators can open the catalog.
Owners and admins also receive the separate `canExport` capability for
explicit bounded data exports. Operators have read access without export
permission. Each export requires a restricted database login that has the
current source grants.
Viewers can manage their own second factor. Application roles confer no
additional privileges on a remote database.

## Upgrade and rollback

Existing Payload accounts retain their salt, hash, lock windows, stable user
ID and enrollment data during migration. The verifier recognizes the legacy
unprefixed PBKDF2-SHA256 format and both versioned variants with 100,000 or
600,000 iterations. A successful full login replaces the old hash with a
salted Argon2id record and clears the old salt. A failed second factor
cannot trigger the upgrade. Existing sessions require a fresh login.

The v1 AES-GCM envelope retains the original user binding and key derivation.
Authenticator checks accept six digits within one 30-second step of the
server clock and advance the stored counter. A recovery code consumes its
keyed digest in the same transaction. Five failed password or second-factor
attempts trigger a ten-minute lock. Keep the server clock synchronized.
No subsequent profile or directory read includes enrollment material.

Stop the native process and follow the [offline restore procedure](CONTROL_STORE.md)
to return to the prior installation. Candidate-only account changes do not
flow back to the earlier snapshot.
