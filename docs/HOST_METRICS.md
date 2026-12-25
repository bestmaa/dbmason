# Optional host and container measurements

The local review for [#95](https://github.com/bestmaa/dbmason/issues/95)
complements the [database counters](DIAGNOSTICS.md). No provider is installed
or contacted by the application. Run one foreground sample on Linux with
Python 3.11 or later. Running without arguments reports `disabled` and opens
no socket. There is no polling, discovery, network fallback or history.

## Provision one mapping

A trusted operator owns a private directory per target, mode 0700, below
trusted parent directories. Use a canonical absolute path. Run the provider
under the same dedicated OS account. Use a dedicated read-only metrics
service that accepts the protocol below on `metrics.sock`. Never point it at
a runtime control socket. Keep public source aliases free of private labels.
Create an owner-controlled `mapping.json` there, without group or other write
access. A mapping for a host might contain

```json
{"server":"sales","resource":"node7","scope":"host","source":"local"}
```

Aliases use lowercase letters, digits, underscore or hyphen and begin with
a letter, up to 40 characters. Select `container` only for a container-specific
resource and token. Bind a separate short-lived read token at the provider
to this exact four-field mapping and action. Inject it into the one-shot
process as `DBMASON_METRICS_READ_TOKEN` through a secret manager. Use 24–256
URL-safe alphanumeric, underscore or hyphen characters. Keep secrets out of
arguments, mapping files, diagnostics and provider logs.

```sh
python3 -B scripts/host-metrics/sample.py /private/metrics/sales sales
python3 -B tests/host-metrics/test_sample.py -v
```

## Provider contract and recovery

The client checks the local peer UID before sending one newline-terminated
JSON object with the mapping, `action` set to `metrics.read.v1` and `bearer`
set to the token. Reject unauthorized reads. Return one JSON line within
4096 bytes and two seconds. Echo only the four mapping fields and add

- `collectedAt` in Unix seconds, no more than 60 seconds old and never future
- `cpuPercent` from 0 to 100 relative to the mapped scope's total CPU capacity
- `memoryBytes` as a nonnegative integer below 2^53 for that same scope

The output includes the public source, scope, measurements, collection time,
age and freshness limit. Failures return `unavailable` with null measurements
and exit 1. Verify the clock, scope, socket ownership, token and provider
before retrying manually. Stop invoking the command and revoke the token
to retire the mapping. The tests run an isolated provider on a private socket.
