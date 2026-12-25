# Isolated recovery rehearsal

Use this after a successful [local backup](LOCAL_BACKUPS.md). The command
has no production promotion path. Run only on a dedicated Linux host with
trusted inputs and the same pinned image in the local Docker cache. A dump
can contain active database instructions. Never load an untrusted archive.

## Approval and preflight

Have a different operator check the archive ID, sealed manifest scope,
checksum, key access, minimum free space and supported version. Preserve
the matching source image and previous verified recovery point. Supply a
separate private policy with the same UID, project, source container ID,
database, engine, table selection, archive directory and key reference as
the backup. The source does not have to be running. Set these fields for
the rehearsal.

| Field | Required value |
| --- | --- |
| `operation` | `rehearse` |
| `reviewer` | A reviewed identifier different from the backup reviewer |
| `expires` | Short future UTC Unix deadline, at most one day away |
| `point`, `sha256`, `versions` | Exact ID, digest and two-element version array from the private backup receipt |
| `image` | Matching full image reference from [the pinned image list](../scripts/snapshots/runtime.py) |
| `destination` | An unused name consisting of `dbmason-drill-` and 24 random lowercase hexadecimal digits |

Policy custody and separation of duties are host responsibilities. The
reviewer names record the decision and cannot authenticate two human
operators. The utility accepts no existing target, connection URI, SQL,
arbitrary image or password argument.

```sh
python3 -B scripts/snapshots/restore.py /private/rehearsal.json
```

The tool checks identity, encryption, expiry, SHA-256, selected dependencies,
approved versions, free space and collisions before starting a container.
The host must have at least 2 GiB free plus the working reserve. This is a
floor. Budget separately for expansion of the dump and temporary indexes.
The empty target has no external network, host mounts or published ports.
Check the exact server and tool versions again before loading.

PostgreSQL restores under the dedicated owner in a single transaction.
MySQL grants short-lived loading rights only inside the disposable target,
then removes them. Verification compares table names, schema and constraint
definitions, dependency edges, row counts and the restricted owner or
privilege profile. It does not compare every cell or qualify other roles.

## Failure and recovery

Stop on any error. A failed comparison never produces a success receipt.
Normal cleanup removes only the newly created container and its volumes.
After host failure, have the operator verify the exact disposable container
ID, image and name before retiring any leftover test resources. Keep the
source and existing destination untouched. Correct the plan and issue a
new approval with a fresh destination. Never reuse an old receipt.

On success the archive directory receives a private, non-overwriting
receipt containing the point ID, reviewers, duration, checks and cleanup
status. This evidence belongs only to this rehearsal. Actual cutover needs
a separate approval, target-specific backup and a tested rollback path.

Run `python3 -B tests/snapshots/test_restore.py -v` for full and selective
rehearsals on both engines, including negative preflight and cleanup cases.
