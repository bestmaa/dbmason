# Encrypted local recovery points

This optional operator workflow is separate from the control store and
the browser. Run it on a dedicated Linux evaluation host with Python 3.11+,
the distribution's `python3-cryptography` package and a local Docker socket.
Docker access is privileged. Provision policies, the archive and keys using a
trusted operator account. A policy file describes an approved operation.
It cannot protect against the host administrator changing that file.

## Supported scope

Use only an offline, network-isolated container with the exact image
reference in [runtime.py](../scripts/snapshots/runtime.py). Pause all writes
and DDL until the copy finishes. Confirm the inventory independently.
Full means **all supported tables in one approved database**. A selection
must include every referenced parent table. Fixture coverage is limited to
64 ordinary tables with simple lowercase identifiers, basic columns, keys
and indexes. The dump must fit within 32 MiB. Use separate tools and a
separate approval for larger or different sources.

- PostgreSQL 17 uses a local socket, the non-administrative table owner
  `dbm_snapshot`, the public schema, no additional grants, and a single
  consistent custom-format dump. Check local authentication beforehand.
- MySQL 8.4 uses InnoDB and a single-transaction dump. The local
  `dbm_snapshot` login needs only SELECT on the named database. Provision
  the container privately with its matching `MYSQL_PASSWORD` environment
  value. The tool reads it inside the container. Docker administrators can
  inspect container environments. Use a disposable credential.
- Exclude user-defined routines, triggers, custom types, sequences, other
  schemas, cross-database references, replication, additional owners, access
  policies and special storage. A limited login may not see every object.
  An operator must rule out unsupported objects before capture. Engine-wide
  users, roles, grants and server settings are outside the archive.

## Private policy and key

Use a dedicated private directory outside the checkout. Keep the key and
policy outside the archive directory. Restrict directories to mode 0700
and files to 0600. Use absolute canonical paths and a separately backed-up,
random 32-byte key supplied by your key custodian. Never paste the key or
database credentials into the policy, a command line or a report.

Replace these placeholders locally. Choose a UTC Unix expiry within the
next 24 hours. Use the full immutable container ID and the operator's numeric
UID. Set `tables` to `"*"` for a full copy or an explicit list for a selection.

```json
{
  "operation": "backup",
  "reviewer": "backup_reviewer",
  "uid": 1000,
  "expires": 0,
  "engine": "postgresql",
  "project": "training",
  "source": "replace-with-reviewed-container-id",
  "database": "example",
  "tables": ["parent", "child"],
  "directory": "/private/archive",
  "key": "/private/material",
  "quiesced": true,
  "retentionDays": 30
}
```

```sh
python3 -B scripts/snapshots/backup.py /private/backup.json
python3 -B scripts/snapshots/backup.py /private/backup.json "$POINT"
```

The first command reports inventory, copy and sealing progress. Retain the
point ID and checksum privately. The second authenticates the recovery
point and reports its age, expiry, size, tool versions and counts. Names,
dependencies, schema digest, ownership profile, counts and payload are in
the AES-256-GCM envelope. A fresh nonce is generated per archive. SHA-256
checks the recovered dump. Compare the scope and checksum before rehearsal.

Retention accepts 1 to 365 days. Expiry is advisory for preservation.
Nothing deletes the last good copy or replaces an earlier point. Stop after
an interruption or capacity warning. Ignore incomplete `.pending-*` files.
Recheck the archive before retrying with a new point. A sealed artifact
does not prove restorability. Keep the last verified point and key until a
new rehearsal succeeds and a retention review permits retirement.

## Verify in isolation

With the two pinned test images available locally, run
`python3 -B tests/snapshots/test_backup.py -v`. It creates private disposable
containers, verifies both scopes and exercises denials, corruption and
interruption. It uses no saved connections.
