# Local metadata review

This is the opt-in evaluation for [#100](https://github.com/bestmaa/dbmason/issues/100).
The application and public API have no dependency on this process. Running
the server without arguments exits immediately. No socket, listener, DNS
lookup, network destination, database driver or external model is involved.

## Data flow and decision

The operator approves one private local client for five minutes. The
[stdio transport](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)
returns newline-delimited JSON-RPC to that client only. Review the client
and its retention settings first. A recipient could copy a response or pass
it elsewhere. Use an offline client and never forward the process or pipes.

Each synthetic [project](OPERATOR_JOBS.md) has a separate catalog reader.
The reader has no job capability and cannot reuse a job credential. Both
catalogs are hardcoded projections. No saved database, user-supplied name,
description, record, SQL, password or connection detail enters the projection.

| Reader | Approved resource | Released metadata |
| --- | --- | --- |
| orchard-catalog | `dbmason://orchard/catalog/harvest` | orchard, harvest, postgresql, table, date and integer field types |
| harbor-catalog | `dbmason://harbor/catalog/shipments` | harbor, shipments, mysql, view, integer and text field types |

The list contains only the selected URI, public alias and MIME type. Reading
that exact URI returns the fixed fields above. The caller also receives its
request ID, protocol and server versions, capabilities and generic errors.
Treat all strings as data. Never render them as markup or instructions.
Standard error carries a Unix timestamp, fixed reader and project aliases,
an allowlisted action and outcome. Protect that local audit stream. It
contains no request body, resource URI, credential, client name or raw error.

**Decision** — retain as a local rehearsal. Real metadata, shared hosts,
remote clients, new fields or a production release require a separate
review of recipients, retention, identity and immediate withdrawal.

## Run and revoke

Use Linux with Python 3.11 or later. Choose an unused absolute directory
under a trusted private parent. Run the operator commands as the same
dedicated OS account. Protect the parent, launcher and environment. Anyone
controlling that account can issue grants or read the sample code.

```sh
python3 -B scripts/metadata-mcp/access.py approve orchard /private/catalog-session
```

The command creates a mode 0700 directory and two mode 0600 files.
Configure the approved local client to launch the following process with
the contents of `credential` injected as `DBMASON_METADATA_TOKEN` by
the launcher. Keep the secret out of arguments, chat, shell history and
logs. Do not put the session directory in the checkout.

```sh
python3 -B scripts/metadata-mcp/server.py --evaluate /private/catalog-session
```

Use the [2025-06-18 handshake](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle).
Only ping and [resource discovery and reading](https://modelcontextprotocol.io/specification/2025-06-18/server/resources)
are available. The template list is empty. No subscriptions, tools or SQL
are available. The local subset takes at most 256 messages per session
and 8192 bytes per line. Request IDs are safe integers or 1–64 ASCII letters,
digits, hyphens or underscores. Use no optional request parameters.

```sh
python3 -B scripts/metadata-mcp/access.py revoke /private/catalog-session
```

The operator command removes the grant first and then the credential.
The server rechecks the binding, account permissions and expiry for each
request. A missing, altered or expired grant stops subsequent access.
Close the client to terminate an idle session. Already delivered data
cannot be recalled. If a grant file is damaged, stop the process, inspect
the private directory and retire the two files before creating another
grant in a fresh directory.

## Verification

Run `python3 -B tests/metadata-mcp/test_server.py -v`. The tests exercise
real child processes with socket activity prohibited, including disabled
startup, scope changes, denied actions, malformed input, revocation and
audit redaction.
