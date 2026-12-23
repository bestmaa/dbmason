# Offline control store migration

The native service uses the [v1 base schema](../apps/api/control/v1.sql)
with the additive [v2](../apps/api/control/v2.sql) and
[v3](../apps/api/control/v3.sql) schemas. The current release
and the local catalog pilot retain their existing startup paths. This utility
prepares a candidate SQLite database and has no cutover step.
Use it from the matching source checkout with Node 22.22.1 or 24.18.0 and
a frozen pnpm install. The migration runs in the existing TypeScript runtime
to reuse the deployed credential and second-factor implementations.

## Before copying

1. Record the installed image digest, configuration, exact source revision,
   current owner and expected counts. Keep the existing encryption key and
   application secret in the deployment secret store. Use the matching
   CONNECTION_ENCRYPTION_KEY, PAYLOAD_SECRET and DATABASE_URL environment.
   Supply the source SQLite filename separately, without a URL prefix.
2. Reserve a private local filesystem with hard links and space for the
   snapshot, candidate and transaction journals. Use a private TMPDIR for
   preflight. The snapshot contains sensitive legacy records, including tokens.
3. Stop writers and take the installation's normal independent backup. Keep
   the source file with its SQLite sidecars. Never combine a database with
   journals from a different copy. Keep one writer during a migration.

Run these commands from the repository root. Choose a new, unused output
directory for every attempt. The first command preflights a temporary copy.

```sh
node --import tsx scripts/control-store.mjs --source "$SOURCE_FILE"
node --import tsx scripts/control-store.mjs --source "$SOURCE_FILE" --output "$NEW_DIRECTORY"
node --import tsx scripts/control-store.mjs --verify "$NEW_DIRECTORY/control.sqlite"
```

For a genuinely new installation only, use a separate empty location.

```sh
node --import tsx scripts/control-store.mjs --fresh --output "$FRESH_DIRECTORY"
```

A missing source or owner cannot trigger fresh setup. A previously
initialized, unclaimed native v1 or v2 store retains that explicit first-owner
state when migrated. A separate dry run
and export each take their own snapshot. Compare the counts again after
export. Credentials are checked locally without connecting to a remote
server. If there are no encrypted values, a well-formed key cannot be
confirmed against the installation. Retain the original key in all cases.

## Data mapping

The utility accepts the ordered legacy migration history from v0.2.1 through
the password request timestamp migration, including the two intervening
layouts, and native stores with the exact committed v1 or v2 layout. It reconstructs
each supported schema from the committed migrations and checks schema,
foreign keys and database integrity before copying. Windows and Linux line
endings in the native schema are equivalent. A development schema
with unrecognized migration history must stop here. Native v3 files are
valid for verification but cannot be migrated again by this utility.

| Legacy source | v3 destination and checks |
| --- | --- |
| users | Same IDs, email, name, password hash and salt. Preserve locks, second-factor binding, counters and recovery hashes. |
| users_roles | Preserve role IDs, order and user IDs. Require a recognized role on every account and an owner. |
| users_sessions | Start with zero sessions. Require fresh authentication and enrolled second factors. Discard pending challenges and password reset tokens. |
| database_connections | Preserve integer and public IDs, creator, engine, internal and optional external endpoint. Health and latency are sampled again. |
| encrypted_secret | Authenticate the envelope with its original public ID and compare endpoint metadata. Keep only the existing ciphertext under the same ID. |
| access_profiles | Retain IDs, codes, levels and built-in flags. |
| audit_events | Retain IDs, request correlations, actor and connection IDs, time and outcome. Read in created_at and id order. Historical IDs survive deletion. |
| payload_migrations | Record the recognized source revision and setup state in migration_history. Protect the target with application_id and user_version. |

For native v1 and v2 sources, the staged candidate starts from the validated SQLite
snapshot. Users, IDs, role membership, credentials, profiles, audit rows and
the original `migration_history` record remain intact. Existing native
sessions are cleared in the candidate, and setup provenance is preserved.
An upgrade from v1 adds an empty private query library and history
preferences, with history disabled until a user's explicit opt-in. An
upgrade from v2 preserves all encrypted saved queries, history items and
preferences, including expired items still present in the source snapshot.
Version 3 adds empty per-account favorite and recent workspace location
tables. Each location identifies a saved connection revision and database,
without storing credentials, SQL or database rows. The original stores and
their same-version rollback snapshots remain available for the previous
native images.

The candidate omits legacy document locks, preferences, key-value caches, temporary
workspace credentials, remote rows and catalogs. The full rollback snapshot
is separate. SQLite backup includes committed WAL pages. A single transaction
builds pending.sqlite. Only a reopened, verified candidate is linked as
control.sqlite. A failure leaves the original in place. Protect incomplete
output like a backup, never serve pending.sqlite and retry in a new directory.
The verification command accepts exact native v1, v2 and v3 layouts and checks
integrity, setup state, roles and encrypted records using the matching key.
The native v3 service also authenticates query envelopes on startup and
expires old query items in its live store. Backups and rollback snapshots
remain independent, including their previously stored ciphertext. Neither
verification command validates a user's password or a remote grant.

## Recovery

For supported deployment classes, complete the [recovery drill](RECOVERY_DRILL.md)
and private installation record before releasing upgrade instructions.

Keep the original stopped until the decision to resume it. For a rehearsal,
copy previous.sqlite into an isolated empty data directory under the original
filename. Keep the backup untouched. Run the previous pinned image against
that directory with the original secrets, no other replica and restricted
network access. Check health, sign in as the existing owner, check permissions
and compare saved IDs and audit history. The previous image can recognize old
sessions in the snapshot. Revoke them before reopening access under the
installation's session policy. All sessions on the native side require login.
A local restore cannot undo remote database changes or merge later writes.

Run the synthetic checks independently of production data.

```sh
node --import tsx --test tests/control-store.test.mjs
node --import tsx tests/control-rollback.mjs
```

The second command needs local Docker on Linux, a non-root user and the
[v0.2.1 release image](https://github.com/bestmaa/dbmason/releases/tag/v0.2.1)
pinned in the test. It starts the release with networking disabled, creates
a synthetic first owner, stops the container, migrates a backup and starts
the same image with a new copy of the previous database. The existing owner
must be able to log in. The test removes its own containers and test files.
