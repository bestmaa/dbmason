# Project access evaluation

![Temporary membership request awaiting a second reviewer](images/local-project-access.png)

## Scope

Run this isolated review exercise on a trusted local machine with Node.js
22.18 or later. The protected action creates a temporary membership that
gates a sample project report or the ability to review another request.
The service has no connection to the native runtime, application accounts,
saved servers, control store or database drivers. Existing roles and native
privileges stay unchanged. The release image does not start this service.

From the repository root on Linux or WSL, run

```sh
node scripts/project-access/start.mjs --evaluate
```

Open the printed loopback URL. The second printed path is a private temporary
directory. Each filename is a synthetic account ID and the contents are
its login key. Use separate tabs and sign in with one ID and key per tab.
Only use keys created by this run. Keep the directory and browser private.
The machine operator controls all keys, so this exercise tests distinct
account identities and cannot prove that different people hold those keys.
Do not expose the service through a proxy or forward its port.

## Permissions and review

| Project | Request and apply | Review and read | Initially outside both projects |
| --- | --- | --- | --- |
| orchard | p1 | p2, p3 | p5, p6 |
| harbor | p1 | p2, p4 | p5, p6 |

1. As p1, choose orchard, p5, **Read report** and a duration. Submit the
   request. This creates a pending plan. Signing in as p5 gives no access yet.
2. As p2 and p3, verify the project, member, duration, emergency flag and
   capability before choosing **Approve**. Either reviewer can reject a
   pending request. The requester and beneficiary cannot approve it.
3. Refresh as p1 and choose **Apply membership** within five minutes of
   submission. This checks both reviewer identities and current authority,
   the exact plan, the beneficiary's project membership revision and the
   deadline in the same synchronous operation that installs the membership.
   Edits replace the plan and discard its approvals. Competing plans for
   the same membership become invalid when one takes effect.
4. Sign in again as p5. Read the orchard report. Repeat with harbor and
   its reviewers to check that removing one membership leaves the other
   in place. Temporary **Review requests** access allows independent review
   and revocation in that project without report access.
5. For an emergency drill, choose a duration of three minutes. After two
   minutes, access suspends until another authorized reviewer chooses
   **Retain access** or **Revoke access**. Retaining access preserves the
   original expiry. Emergency requests still require both approvals.

Normal access lasts one to 240 minutes with hourly reviews. Emergency
access lasts one to 15 minutes with reviews every two minutes. Expiry
takes precedence when a grant ends on or before its next review. A timer
checks deadlines every second, and each API command checks again before
authorization. A membership change, suspension or expiry ends all of the
member's sessions, including other open tabs and CLI sessions. Fresh login
restores only the remaining rights. Each session expires after 15 minutes.
The visible browser refreshes every five seconds and on return to the tab.

## CLI and HTTP

Set `URL` and `KEYS` to the two values printed at startup. The CLI reads one
JSON command per line, signs in using the named file and signs out on exit.
For example, after p5 receives access, run

```sh
printf '%s\n' '{"action":"status"}' '{"action":"read","project":"orchard"}' |
  node scripts/project-access/client.mjs "$URL" "$KEYS/p5"
```

The browser and CLI both send JSON to `POST /api`. Login accepts `action`
set to `login`, `actor` and `key`. Other commands use the returned token
in the Authorization header with the Bearer scheme. Keys and tokens stay
out of URLs, decision records and browser storage.

| Action | Additional fields |
| --- | --- |
| status, logout | None |
| read | project |
| propose | project, target, capability (read or review), minutes, emergency (boolean) |
| replace | Same fields as propose plus the current plan id |
| approve, reject, execute | id of the immutable request |
| review, revoke | id of the executed request |

The server rejects extra fields and refuses execution after rejection,
replacement, loss of reviewer authority, membership changes, expiry or
earlier execution. A 401 response requires login. Check a 403 against
current project rights and a 409 against the latest request state.

## Recovery and evidence

Revoke a membership immediately from an independent reviewer session.
On an uncertain response, refresh the request and membership status before
retrying. **Recent decisions** shows up to 100 authorized events, each
with a time, project, request reference, decision and reviewer or system
indicator. The service keeps up to 1,000 events, 500 requests and 100
concurrent sessions in memory. Stop and restart to reset the exercise.
Ctrl+C removes the generated keys. A forced termination may leave the
temporary files behind, but a new run generates unrelated keys. There is
no persistent audit archive, external scheduler or production role mapping.

Run the HTTP, CLI and browser tests from the repository root with the
repository dependencies and Playwright Chromium installed.

```sh
node --test tests/project-access/*.test.mjs
```

The tests launch a loopback server with a controllable clock. They cover
independent approval, changed requests, revocation of a reviewer, scoped
report reads, session invalidation, emergency review and expiry. No live
database credentials are needed or accepted.
