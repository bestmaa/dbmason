# Local display groups rehearsal

This opt-in rehearsal covers [issue #101](https://github.com/bestmaa/dbmason/issues/101). It runs a separate loopback workspace with disposable MySQL and PostgreSQL servers. It has its own sessions, in-memory group store and fixture access model.

## Run the rehearsal

Use Node.js 22 or later with a local Docker daemon and the pinned images.

```sh
node scripts/display-groups/start.mjs --evaluate
```

The PostgreSQL and MySQL image references are the same as those in [the diagnostics fixture](../tests/diagnostics/servers.py). Load both images into Docker before starting. The launcher uses `--pull=never`, isolated containers with networking disabled, and no published database ports. It prints a browser URL and a directory containing private `owner` and `reader` login key files.

1. Sign in as **Owner**. Choose **New group**, name the group, and add databases or schemas using the resources available in the group view. Mix same-named resources from East and West and across engines.
2. Select a resource to see its exact environment, database and schema. Search by group name, environment, database or schema. Use the arrow buttons to reorder groups or their members. Rename a group, remove an individual reference or delete a group.
3. Choose **Switch account** and sign in as **Restricted reader**. The reader can browse a filtered view of shared groups and use the same search and navigation. A group without visible resources is absent. The reader sees no unavailable members, placeholder rows, positions or totals.

## Access and identity

The Owner can change group metadata. The Restricted reader can browse groups. Native fixture identities are separate from the browser login keys. A fresh catalog read with that actor's fixture identity governs every view, selection and group command. PostgreSQL requires CONNECT for database visibility and USAGE for schema visibility. MySQL uses the account's own schema listing and reads a fixture identifier only from a schema the account can query. An unavailable server's entries are omitted. APIs use same-origin POSTs, opaque bearer sessions held in browser memory and no-store responses.

Each reference binds an engine, server, environment, resource type and exact name. PostgreSQL adds the native database and schema identifiers. The MySQL fixture adds a random identity row to each seeded database to distinguish a new same-named database from a deleted one. This identity row is specific to the disposable rehearsal. Browsers receive opaque actor-specific references and authorized display fields. Shared group labels are owner-authored and should contain text intended for all group viewers.

Group edits update local references exclusively. They provide no credential, native permission, effective authority or ability to run SQL. The native setup code runs only when provisioning the disposable servers. The HTTP application receives only the read-only catalog function and has no fixture control endpoint.

## Direct API

Send an `application/json` POST to `/api` with the exact printed URL as the `Origin` header. Send `{"action":"login","actor":"reader","key":"…"}` with the local key, then use the returned token in `Authorization: Bearer …` for subsequent requests.

| Action           | Additional fields                                                               |
| ---------------- | ------------------------------------------------------------------------------- |
| `view`, `logout` | None                                                                            |
| `open`           | `target` uses the resource ID from the current view                             |
| `create`         | `name` and an array of resource IDs in `entries`                                |
| `rename`         | `group`, `revision` and `name`                                                  |
| `members`        | `group`, `revision` and the replacement `entries` array in display order        |
| `move`           | `group`, `revision`, the current view's `order`, and `direction` of `-1` or `1` |
| `delete`         | `group` and `revision`                                                          |

The data returned by `view` includes the visible catalog and groups. `open` includes that refreshed view and returns the exact selected resource in `entry`. Owner changes return the refreshed view. Stale revisions return HTTP 409. Unknown or unavailable resources return HTTP 404 with a generic response.

## Recovery and limits

If a native target is renamed, deleted, or unavailable, the next catalog read omits it and a stale selection gets the same unavailable response as an unknown target. Select the current entry to add a renamed or recreated target again. A temporary loss of access hides the corresponding reference. Replacing a group's member list saves only the currently visible references supplied by that request. Concurrent group edits require the current group revision and group moves also require the current list order.

The rehearsal holds up to 20 groups with 32 references each. It checks up to 32 databases per server and 64 schemas per PostgreSQL database. A server error or overflow can make some resources unavailable. Browser sessions expire after one hour. Press Ctrl+C to discard sessions and groups and remove the key directory and containers. If interrupted before cleanup, inspect Docker for the leftover `dbmason-groups-*` containers from that run and remove them by exact name, including their anonymous volumes with `docker rm -v`. Remove the printed temporary key directory. A restart creates a fresh fixture and group store.

## Verify

Install the project dependencies and Chromium before running the test.

```sh
node --test tests/display-groups/real.test.mjs
```

The test drives Chromium and the direct API, checks resource identity across the four disposable servers, snapshots native permissions and fixture contents before and after group edits, and probes actual native access as the reader. It also exercises native access revocation, schema rename, and same-named database recreation as fixture-side changes to verify stale references.
