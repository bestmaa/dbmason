# Upgrade and recovery rehearsal

This is a rehearsal on isolated copies. Keep each installation on its
existing image and storage until its own review. Release owners must
withhold upgrade instructions for a deployment class until a successful
rehearsal covers that class and the candidate under review.

## Private inventory

The installation owner names a recovery operator with access to the
old image, storage and secret manager. A release reviewer checks the
evidence before publication. Keep an individual [record](recovery.example.json)
in a private directory outside the checkout with mode 0600. Use internal
aliases for the installation, operator, volumes and evidence. Never put
credentials, account details, customer names, URLs, hostnames, backup paths
or keys into records, logs or issues.

- Confirm the original Git revision, immutable image digest, architecture,
  ordered migration history and schema on a closed copy. Record architecture
  and the verified child manifest in the private evidence alongside the
  release index. Package versions alone are insufficient.
- Record the candidate revision and image digest, separate storage and
  backup aliases, file locking, available space and key availability.
  Identify each engine by its actual version and TLS mode. Record the
  ingress as `https` or `isolated-loopback`. Include only engines in use.
- For each failure record the trigger, elapsed milliseconds and exact
  original image restored. Measure from recognition of a failure through
  successful login, comparison of records and verification of remote grants.
  Keep real measurements separate from synthetic CI results.
- Run `node scripts/check-recovery.mjs "$PRIVATE_RECORD"` from the frozen
  source checkout. A rejected record blocks publication. The check validates
  completeness and matching identities. The reviewer must still compare the
  referenced evidence with the actual installation, verify session policy
  and sign off on the recovery time. Repeat after changes to either image,
  schema, keys, storage or engine environment.

## Checks per deployment class

| Source | Operator and required checks |
| --- | --- |
| Published v0.2.1 | The installation recovery operator verifies the index and revision from the example, one initial migration, the password login and an unsupported factor state. Check the same login after both restores. |
| Source build ce664e6 | The build owner supplies the actual image digest for revision `ce664e60308884a2c959c95ce42ac55e8e0f9088`. The recovery operator checks three migrations through `20260728_173241_add_external_connection_endpoint`, the external endpoint fields and factor status. Record `verified` for a tested enrolled user or `disabled` when no one is enrolled. Exercise the challenge on every restore for enrolled users. |
| Native v1 candidate | Verify the exact native v1 schema and encryption key. Migrate a new offline copy to v3, then compare durable records and original setup provenance, verify that query and workspace location tables start empty and require fresh authentication. Restore a separate v1 snapshot with the matching previous native image. |
| Native v2 candidate | Verify the exact native v2 schema and encryption key, including encrypted query envelopes. Migrate a new offline copy to v3, then compare durable records, saved queries, history, query preferences and original setup provenance. Verify that workspace location tables start empty and require fresh authentication. Restore a separate v2 snapshot with the matching previous native image. |
| Custom, unknown or changed | The release reviewer holds publication. Preserve the source, identify the exact image, code, migrations and key model, then add a separately reviewed fixture and recovery test. Do not relabel a build as a known baseline. |

For each recognized source, the operator stops writers, takes an independent
consistent backup with the [offline utility](CONTROL_STORE.md) and verifies
a separate working copy. Use only isolated test databases with synthetic
grants in the rehearsal. Do not point the rehearsal at production endpoints.
The following checks are mandatory for each recognized class.

1. Confirm an unknown migration produces no candidate. Migrate the known
   copy once and verify that a second attempt at the same destination is
   rejected. Compare account IDs, roles, factor state, saved public IDs,
   credential envelopes, audit history and direct engine permission snapshots.
2. Before cutover, missing or wrong keys, failed readiness or any mismatch
   triggers recovery. Verify that the old image starts with a new copy of
   its matching snapshot. Confirm login and closed first-owner setup.
3. After switching the isolated address, validate candidate login, saved
   IDs and audit continuity. Simulate an outage. Stop the candidate, restore
   the original image and matching data on the same address, then repeat
   login, migration, account and grant checks. Keep the original snapshot
   untouched. A changed grant or unexpected write requires investigation
   before reopening access. SQLite recovery cannot reverse remote changes.
4. Retain the approved recovery copy and reconcile active sessions and
   writes separately. Remove disposable test images, stores and logs.
   Require the named operator to document both recovery times and triggers.

## Repeatable evidence

Use the [native image checks](NATIVE_IMAGE.md) from a full Linux amd64
checkout with loopback ports 39156 and 39157 free. The test builds the
historical source using its own Dockerfile, pulls the published release
by digest and exercises the verified candidate. The native amd64 job
runs the same drill. Its summary records both recovery times for both
legacy baselines. These rehearsals verify the v3 destination. The migration
test suite independently exercises populated native v1 and v2 snapshots,
their v3 copies, and their preserved rollback records. Installations still
need image-specific native recovery rehearsals before rollout. The synthetic
recovery operator is the test runner. The
before-cutover trigger is a rejected encryption key. The after-cutover
trigger is loss of service following successful login. The fixture setup
creates restricted readers before capturing grants. No grant commands
run during migration, cutover or recovery.
