# Local operator jobs evaluation

The evaluation runs an opt-in IPv4 loopback API and CLI with synthetic project
identities and a sample membership ledger. It uses the same target eligibility,
two-reviewer policy, membership revision checks and review deadlines as the
[Project Access evaluation](PROJECT_ACCESS.md). Its single effect is temporary
access to a sample report or temporary review authority. The service accepts
only fixed synthetic projects and actions. The native runtime, saved targets,
database drivers and external services are outside this evaluation.

## Start and credentials

From the repository root, use Node.js 22.18 or later on a trusted machine.

```sh
node scripts/operator-jobs/start.mjs --evaluate
```

The launcher prints the loopback origin and the path to a private temporary
directory. Each file contains one bearer credential. The CLI receives the
file path and reads the command as one JSON document on standard input.
Keep tokens in their files and send them only in the Authorization header.
On Linux or WSL the directory and files use owner-only permissions. On
Windows use a user-private temporary directory with restricted ACLs.
Keep the listener on loopback and avoid forwarding its port.

| Credential files                      | Allowed operations                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `p1`                                  | Propose or replace membership plans for either project, view plans and audit, revoke service identities |
| `p2`, `p3`, `p4`                      | Review plans, view project audit, retain or revoke grants as permitted by Project Access                |
| `p5`, `p6`                            | Read synthetic reports or review plans only with a current grant                                        |
| `orchard-runner`, `orchard-secondary` | Submit and manage own jobs in orchard, view the plans assigned to that service and its audit events     |
| `harbor-runner`                       | Submit and manage own jobs in harbor, view the plans assigned to that service and its audit events      |

Orchard has p2 and p3 as standing reviewers. Harbor has p2 and p4. Both
require two distinct eligible reviewers. Human evaluation credentials expire
after 15 minutes. Version 1 service credentials expire five minutes after
startup and can be revoked immediately by p1. Restart the evaluation for
fresh credentials and state. The local machine operator controls the
credential files, so the exercise can prove distinct account identities only.

## Submit and inspect an approved job

Set `URL` to the printed API origin and `KEYS` to the printed directory.
This proposes an orchard report membership for p5. The response includes the
plan ID, the reviewed fields, current reviewers and the review deadline.

```sh
printf '%s\n' '{"action":"propose","project":"orchard","service":"orchard-runner","target":"p5","capability":"read","minutes":15,"emergency":false}' |
  node scripts/operator-jobs/cli.mjs "$URL" "$KEYS/p1"
```

As p2 and then p3, send `plan` with the `planId` to inspect the review fields.
Each reviewer can send `approve` with the same plan ID and project. `reject`
ends the review. `replace` creates a new ID and requires both reviews again.
The immutable ID binds the reviewed project, service, member, capability,
duration and emergency flag. Submit it with the assigned service file and a
caller-generated UUIDv4 idempotency key. In this example `PLAN_ID` and
`REQUEST_ID` carry those two values.

```sh
printf '{"action":"submit","project":"orchard","planId":"%s","idempotencyKey":"%s"}\n' "$PLAN_ID" "$REQUEST_ID" |
  node scripts/operator-jobs/cli.mjs "$URL" "$KEYS/orchard-runner"
```

A queued job becomes eligible after one second. The worker verifies the active
service credential and current approvals again at execution. A successful
job applies one temporary membership. Status has a job ID, project, plan ID,
state and optional error code. The states are `queued`, `succeeded`,
`cancelled` and `failed`. If a submission response is lost, repeat with
the same service, plan ID and idempotency key to recover the existing job.
The same key with a different plan returns `idempotency_conflict`. A
different key for an already submitted plan returns `plan_submitted`.
To retry a failed or cancelled job, review and approve a fresh plan.

Supply the job ID from the response in `status` or `cancel` using the same
service credential. Only that service can cancel a queued job. Cancellation
is repeatable, and a job that has finished returns `job_final`. Revoking the
identity blocks queued work, and an authorized independent reviewer can send
`revokeGrant` to end a membership that was already applied. A reviewer can
send `reviewGrant` to retain a suspended membership through its original
expiry. All project membership deadlines use the Project Access rules.

## Version 1 contract

Send JSON to `POST /operator-jobs/v1` with `Content-Type: application/json`
and `Authorization: Bearer <credential>`. The shared typed client is exported
from `scripts/operator-jobs/contract.mjs` and served at
`/operator-jobs/v1/client.mjs` for same-origin browser callers. The listener
checks the exact loopback Host and accepts browser requests from its own
origin. There is no credential cookie, browser storage or cross-origin grant.
The CLI connects directly to the loopback origin and reads its credential
from the supplied file. It writes one JSON result to stdout and exits with
0 on success or 1 on failure.

Each command has `action` and `project`. The table lists its other fields.

| Action                                                    | Additional fields                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `propose`                                                 | `service`, `target`, `capability` (read or review), `minutes`, `emergency` (boolean) |
| `replace`                                                 | Same fields as propose plus current `planId`                                         |
| `plan`, `approve`, `reject`, `reviewGrant`, `revokeGrant` | `planId`                                                                             |
| `submit`                                                  | `planId`, `idempotencyKey` (UUIDv4)                                                  |
| `status`, `cancel`                                        | `jobId`                                                                              |
| `read`                                                    | None                                                                                 |
| `audit`                                                   | `limit` (1 through 25), `after` (null or the previous page's `next`)                 |
| `revokeIdentity`                                          | `service`                                                                            |

Successful replies have `version` and `data`. Failures have `version` and
`error` with a stable `code` and numeric `status`. Authentication errors
distinguish an invalid, expired or revoked credential. A wrong project or
missing permission returns `forbidden`. A job or plan outside the service's
ownership is indistinguishable from a missing one. Unapproved or rejected
plans return `approval_required`. Expired, superseded and invalidated
plans return `plan_changed`. The complete status mapping is in the shared
contract. The client reports `unavailable` for a failed transport.

## Audit and recover

The audit command returns the time, project, plan reference or null,
job reference or null, actor, decision and safe error code or null. Reviewers
and p1 see events in projects they can currently manage. A service sees
only its own records in its assigned project. Continue with `next` until
it is null. A cursor outside the caller's authorized view or beyond the
retained events returns `invalid_cursor`. Exports are returned on demand as
JSON and remain local unless the operator explicitly moves them.

The ledger keeps up to 500 plans and 1,000 audit events in memory. Jobs
and their idempotency keys last for that process. A restart clears the ledger,
queued jobs and service identities. Export required records while access
is current. Ctrl+C removes the temporary credential files. A forced
termination can leave files on disk, and a new run uses unrelated credentials.

Run the API, CLI, network and Chromium checks from the repository root with
the project dependencies and Playwright Chromium installed. Set
`DBMASON_TEST_CHROMIUM` to an installed Chromium executable when using an
existing browser installation.

```sh
node --test tests/operator-jobs/*.test.mjs
```
