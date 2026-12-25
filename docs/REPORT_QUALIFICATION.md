# Reporting qualification

**Release status remains on hold.** The release reviewer needs measurements
on the exact candidate, approved performance limits for the target environment,
artifact verification, recovery evidence and a separate staging decision.
A successful local test alone cannot authorize rollout.

## Local results on 25 December 2026

All 13 stages passed for each of the three baselines on the uncommitted
0.3.0-rc.2 working tree based on `58e5bee`. The first baseline was repeated
after adding row locks for existing matches and checking column grants
again before commit. The table uses that repeat and the two subsequent
baseline results from the same build. Each run included fixture cleanup.

These observations predate the import recovery display and the additional
tests for a removed record, a rejected confirmation from another account
and cleanup after a timeout. Repeat the full matrix on the release commit.

The local WSL environment used x86-64 Linux, Node 22.22.1, Chromium
145.0.7632.6, PostgreSQL 17.10 and MySQL 8.4.10. Each timing below is
one observation in milliseconds. Peak memory is the API process high-water
mark in KiB. The four browser columns group the desktop and mobile results
by language. These measurements have no approved pass thresholds.

| Upgrade from | Engine | First row | Complete | Cancel | Cleanup | Peak KiB | EN desktop | EN mobile | HI desktop | HI mobile |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `v0.2.1` | PostgreSQL | 271 | 306 | 123 | 125 | 124612 | 849 | 838 | 846 | 844 |
| `v0.2.1` | MySQL | 88 | 118 | 19 | 20 | 167512 | 255 | 237 | 239 | 232 |
| `ce664e6` | PostgreSQL | 276 | 308 | 119 | 121 | 125428 | 843 | 342 | 837 | 342 |
| `ce664e6` | MySQL | 84 | 121 | 19 | 20 | 148912 | 239 | 231 | 247 | 247 |
| `current` | PostgreSQL | 275 | 310 | 120 | 122 | 106916 | 840 | 851 | 842 | 856 |
| `current` | MySQL | 157 | 184 | 19 | 20 | 153840 | 234 | 236 | 243 | 233 |

## Run the matrix

Use the [Linux or WSL build steps](RUST_WORKSPACE.md#reproduce-on-linux-or-wsl)
with a local Docker socket, disposable storage and the pinned browser. From
the clean candidate checkout, record the commit, browser and database versions,
architecture, CPU and memory limits privately. Run `node scripts/test-release.mjs`.
It starts fresh isolated fixtures for `v0.2.1`, `ce664e6` and `current`.
Appending one of these names runs a single diagnostic baseline. Require all
13 ordered stages for each baseline, including cleanup, and successful exits.
A missing or skipped case, unreadable payload or failed assertion blocks release.

The release runner suppresses raw child output. It prints fixed stage names,
numeric measurements and, on failure, selected test file locations. Keep
direct catalog diagnostics, API responses, records, SQL, screenshots, traces,
downloaded files, credentials and operator evidence private.

## What must pass

- The same restricted login browses 5,000 visible activity rows on PostgreSQL
  and MySQL. A 40,000-character value exercises truncation. A random marker
  appears in both an ungranted and an application-restricted column.
  PostgreSQL row-level security hides an extra matching activity containing
  that marker. MySQL uses column grants and a separate account isolation test.
- The API and Chromium filter by exercise and date, follow a foreign key,
  and compare a count and sum across two schemas or databases. The report
  source and permitted JSON export must agree. Returning the extra matching
  row changes the totals and fails the check. The browser checks API bodies,
  clipboard contents, rendered results and the downloaded file. The direct
  client checks ordinary responses and streamed frames before use.
- The workspace suite also exercises forbidden SQL, denied viewer access,
  role and grant changes, tenant isolation, private drafts and history,
  record rechecks before copying, export permissions and interrupted
  downloads. The restricted operation must fail without disclosing data.
  Restoring the grant must allow the original report again.

## Read the measurements

The test rounds wall-clock durations up to whole milliseconds using a
monotonic timer. Each engine and baseline produces one observation per
metric. Repeat on comparable hardware to characterize variance.

| Output | Measurement |
| --- | --- |
| `firstRowMs`, `completeMs` | An administrator starts a streamed report while a separate operator is confirmed waiting on a database lock. Measure from HTTP dispatch to the first nonempty row frame and through the terminal frame and stream end. |
| `cancelMs`, `cleanupMs` | After rejecting cancellation by the wrong actor, confirm the operator is still blocked when the report job is acknowledged. Cancel that reader while consuming the report independently. Measure from the cancellation request through the cancelled stream end and then until the database observer sees zero blocked readers. Also require zero fixture sessions after releasing the lock. |
| `peakKiB` | Linux `VmHWM` for the native API process through this test. The process serves both engines in order, so the second observation includes earlier work. Browser and database memory are outside this figure. |
| `desktopEnMs`, `mobileEnMs`, `desktopHiMs`, `mobileHiMs` | Chromium preview click through a visible completed result cell, including browser automation and response inspection. The browser test buffers and checks each API body before forwarding it. The separate direct client measures streaming. Exercise English and Hindi at 1150 × 860 and 375 × 820 and check for horizontal page overflow. |

[Enforced reader limits](RESTRICTED_READS.md) include two active reads,
eight waiters, a seven-second active deadline, a 100-row report ceiling and
a 1 MiB result limit. The workload checks these controls separately.
No approved targets for browser latency, first row, cancellation or process
peak memory were supplied. The release reviewer must record the approved
limits, approver, machine class and comparison with every measured baseline
before promotion. A missing budget or an overrun keeps the candidate on hold.

## Verify the same revision before rollout

1. Run `bash scripts/release/migrations.sh`. Check the offline upgrade of a
   separate copy with the [control-store procedure](CONTROL_STORE.md).
   Compare identities, factors, saved connections, encrypted query state,
   grants and audit results. Keep the original offline with its matching keys.
2. Follow the [image checks](NATIVE_IMAGE.md#verification) for both native
   architectures. Match the source revision and platform digests. Follow
   the [release process](RELEASE_PROCESS.md#native-candidate-gate) for
   approved publication, signed provenance and anonymous pulls by digest.
   Retain a pending status until the corresponding signed artifact exists.
3. Repeat both [recovery scenarios](RECOVERY_DRILL.md) for each supported
   source and the exact candidate. Verify the old immutable image with its
   matching storage, login, factors, grants and recorded recovery time.
4. Obtain the [operator decision](NATIVE_GUIDE.md#operator-decision) for
   isolated staging. Repeat the synthetic path on the staged artifact and
   check sign-out, audit and cleanup. Stop on any visibility change,
   missing check, budget overrun or failed restore. Require separate review
   before each live target. A changed revision needs fresh evidence.
