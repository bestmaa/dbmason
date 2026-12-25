# Local workload diagnostics review

This opt-in evaluation for [#94](https://github.com/bestmaa/dbmason/issues/94)
takes one read-only sample through a local database client. It leaves the
existing browser snapshots and native service unchanged. It has no scheduler,
network listener, external alert destination or access to the credential vault.

## Scope and permissions

Use an isolated test database and a dedicated local login named
`dbmason_observer`. Review the definition for the engine with the database
owner before provisioning a fixture. The command never installs objects
or changes grants.

- [PostgreSQL 17](../scripts/diagnostics/infrastructure/postgresql/definition.py)
  uses a fixed security-definer function with a trusted search path. Its
  non-login owner reads statistics. The observer receives execute permission
  only. Keep the public schema locked against untrusted object creation.
- [MySQL 8.4](../scripts/diagnostics/infrastructure/mysql/definition.py)
  uses a definer view and size function. The locked owner reads selected
  Performance Schema columns and has REFERENCES on the fixture schema to
  see table metadata. The observer receives SELECT on the aggregate view only.
  The definition targets the `dbmason` schema. Review both the schema grant
  and size filter together if adapting it. Keep the definer account locked.

Use trusted client executables and socket directories. Authenticate the
dedicated identity locally. Protect the operating system account, client
environment, database logs and files. Supply `DBMASON_OBSERVER_PASSWORD`
from a secret provider in the process environment, outside shell history.
The probe passes it to the client through its environment.

## Take a sample

Use Python 3.11 or later on Linux with the matching `psql` or `mysql` client.
Choose the PostgreSQL socket directory or MySQL socket file. The database
name must start with a lowercase letter and use only lowercase ASCII letters,
digits and underscores, up to 63 characters. Use a private state directory
separate from both the database and the DBMason control store.

```sh
python3 -B scripts/diagnostics/sample.py postgresql /var/run/postgresql dbmason /private/pg.history
python3 -B scripts/diagnostics/sample.py mysql /var/run/mysqld/mysqld.sock dbmason /private/mysql.history
```

Each command writes one JSON report. Inspect `sample`, `tracking`, `limits`,
`thresholds`, `alerts`, `trends` and `history`. Time is in Unix seconds.
`sampledAt` marks the start of the read. Sampling takes one local connection
with a three-second client deadline, a 1.5-second statement timeout or hint,
and a short lock wait. Server work can outlive a client timeout.

A single SQLite writer rejects overlap without queuing. Each completed
attempt, including an unavailable result, starts a ten-second minimum
interval measured from the attempt's start. The file keeps the latest 60
points and prunes points at least one hour old on the next attempt.
No process removes files while sampling is stopped. Use one local state
file per target. Separate files cannot coordinate capacity.

## Reading the signals

| Signal | PostgreSQL | MySQL |
| --- | --- | --- |
| Connected and capacity | Client backends excluding this probe, relative to non-reserved slots | Connected threads minus this probe, relative to max connections |
| Active and slow | Active client sessions with a five-second query age threshold | Foreground commands outside Sleep and Daemon, with at least five seconds in the current state |
| Blocked | Clients waiting on a Lock event | Distinct threads requesting InnoDB data locks |
| Bytes | Current database size | Estimated base table data plus indexes in the fixture schema, up to 500 tables |
| Counter | Commits plus rollbacks in this database | Server-wide Questions |

Activity and locks cover the server. A blocked command can also count as slow.
PostgreSQL requires activity tracking and count tracking for the respective
signals. Statistics can lag by a second or longer. MySQL requires Performance
Schema. Current-state age can undercount commands that change states.
Metadata locks fall outside the MySQL data lock count. Table size estimates
may be cached. A sample can miss short waits and spikes between reads.

A null signal is unavailable. A measured zero is a number. Neither engine
provides a dedicated failed-login counter here. MySQL aborted connections
include other failures. No database counter represents host CPU or memory.
The report contains only aggregate values and fixed labels. Queries, private
identifiers, bind values, row contents and client error output are excluded.

Growth is a signed byte difference between adjacent retained measurements.
A falling counter, changed PostgreSQL reset time or changed server start
suppresses the counter delta for that interval. MySQL uptime estimates allow
two seconds of clock jitter. Resets hidden between samples can be missed.
Large integer counters require a lossless JSON reader.

An alert fires when slow or blocked reaches one, or utilization reaches 85%.
Only transitions appear. A known value below threshold produces a recovery.
Missing evidence keeps the previous alert state. Alerts and history commit
together. A lost stdout response can lose a notification.

## Recovery

On a nonzero exit, inspect the fixed error category. For `busy` or
`rate-limited`, wait for the next interval. For `unavailable`, check the
socket, client version, observer access, configuration and tracking. No
failed read inserts a zero. For `wrong-store`, `wrong-target` or `storage`,
stop callers and verify the local file before resuming. Preserve it privately
for investigation. A new dedicated file starts fresh history and alert state.

To retire the evaluation, stop invoking the command and revoke aggregate
access. Remove only the dedicated objects and identities created for this
fixture, after checking dependencies. Dispose of history under local policy.
The disposable rehearsal removes its containers and volumes automatically.

## Rehearsal

```sh
python3 -B tests/diagnostics/unit.py
python3 -B tests/diagnostics/real.py
```

The real test requires Docker with the two repository-pinned image digests
already available. It runs fresh PostgreSQL and MySQL containers with
networking disabled and no published ports. A temporary client wrapper
forwards the fixed probe over Docker exec to each local socket. The test
checks denied private-table reads, long reads, a row lock wait, redaction,
recovery and revoked aggregate access.

One local run timed 120 foreground reads with a five-millisecond delay each,
first without and then with a concurrent sample, under the same synthetic
workload. Both engines detected three long sessions and one blocked session.
PostgreSQL took 797 ms and 843 ms respectively, MySQL 790 ms and 821 ms.
Wall time includes client startup and local scheduling noise. Repeat the
measurement on the target hardware before setting a performance budget.
