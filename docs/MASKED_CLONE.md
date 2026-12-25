# Rehearse a masked development dataset

The local privacy review for [#97](https://github.com/bestmaa/dbmason/issues/97)
uses a built-in synthetic SQLite source in memory. It has no input path,
database client or production destination. The destination label must be
`development` or `staging`. Both produce a new private local SQLite file.
Run on Linux with Python 3.11 or later and the distribution's
`python3-cryptography` package.

## Review and approve

```sh
/usr/bin/python3 -B scripts/masked-clone/clone.py preview staging
/usr/bin/python3 -B scripts/masked-clone/clone.py review staging privacy > privacy.json
```

Inspect the exact projections, exclusion list, destination and counts. The
total cap is 64 rows. Every column must have a policy, including hidden and
generated fields. Only keys, relationships and the presence of an email are
read for transformation. The source is query-only during the clone. Each
run generates fresh random aliases. References share a single mapping within
that run. A missing email or parent remains null. Relationship patterns and
counts survive masking, so this exercise cannot authorize use of real data.

Independently review the `source`, `destination` and `privacy` roles. For each
role, generate its exact review bytes with the command above, substituting
the role and filename. Have the authorized holder of that role sign those
bytes with their own Ed25519 key. For example, with a protected signing key
on the reviewer's machine

```sh
openssl pkeyutl -sign -rawin -inkey /private/privacy.pem -in privacy.json -out privacy.sig
```

The trusted launcher fixes `DBMASON_CLONE_TRUST` to a separate canonical
directory with independently provisioned raw 32-byte public keys named
`source.pub`, `destination.pub` and `privacy.pub`. Keep the launcher,
directories, trust store and environment under operator control. A local
user who can replace that policy controls the rehearsal. The three raw
64-byte signatures belong in a fresh mode 0700 output directory under
trusted parents. Never put private keys there. Signatures authorize the
specified synthetic plan until rotated and can be reused for that plan.
Remove a trusted key to withdraw its approval.

## Verify and recover

```sh
/usr/bin/python3 -B scripts/masked-clone/clone.py clone staging /private/rehearsal
/usr/bin/python3 -B tests/masked-clone/test_clone.py -v
```

The process checks counts, uniqueness, foreign keys and integrity before
writing even a temporary copy. It publishes the verified file as
`masked.sqlite` with a no-replace hard link and returns its digest. A
failure withholds the result. If interrupted near publication, inspect
the output before retrying. A forced stop can leave a private
`.quarantine-*` file containing masked data only. Discard it after
confirming the process has stopped. Review the plan again and use a fresh
directory. Do not overwrite or promote an existing destination.
