# Replaying both database suites in WSL

Use a Linux checkout in WSL with a local Unix Docker socket. Install Git,
Node.js 22.22.1, pnpm 11.10.0, Docker Engine and Compose v2. The recorded
Ubuntu 26.04 run used Docker 29.1.3 and Compose 2.40.3. Chromium build 1208
came from Playwright 1.58.2. Install the matching browser and its system
libraries on a supported Linux distribution before running the tests.
CI browser jobs use Ubuntu 24.04.

From the repository root, with the trusted revisions available locally, run

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
node scripts/test-wsl.mjs v0.2.1
node scripts/test-wsl.mjs ce664e60308884a2c959c95ce42ac55e8e0f9088
node scripts/test-wsl.mjs HEAD
node scripts/test-wsl.mjs HEAD
```

The runner checks out committed files only. Run serially. Reserve 55432 and
53306 for loopback PostgreSQL and MySQL, and 39112 and 39116 for the two
browser applications. Unset MYSQL_TEST_* and POSTGRES_TEST_* in the shell.
If a port, project, network or volume is already in use, leave it intact
and select a clean WSL environment. A dedicated local Docker socket can be
selected with DOCKER_HOST. Do not run untrusted revisions.

Each invocation creates an isolated checkout, local SQLite store and fresh
control secrets. The fixed project names match the existing harnesses.
Each project starts from an empty named volume and network. PostgreSQL gets
a unique administrator. MySQL uses the container's own root login with a fresh
password. Each test database has a per-run suffix. The runner calls

```sh
pnpm check
pnpm postgres:test:up
pnpm mysql:test:up
pnpm test:postgres
pnpm test:mysql
pnpm test:e2e:mvp
pnpm test:e2e:mysql
```

Before each suite and teardown, check the container ID, Compose project and
working directory, service, test label, database name, loopback mapping,
mounted volume and network. If identity changes, stop and inspect the project.
The cleanup only requests volume removal after verification. An interrupted
setup can leave resources that block the next run. See the
[PostgreSQL](POSTGRES_TEST_HARNESS.md) and [MySQL](MYSQL_TEST_HARNESS.md)
guides for the expected resources.

## Baseline on 2026-12-22

Both revisions used PostgreSQL 17.10 and MySQL 8.4.10. Counts are passed
tests in the order above, with integration and Chromium separated.

| Revision | Unit | PG | MySQL | PG Chromium | MySQL Chromium |
| --- | ---: | ---: | ---: | ---: | ---: |
| v0.2.1 at 6d956d8ce0535cac6be69ad8312f28db5972ebe1 | 154 | 40 | 11 | 7 | 7 |
| main at ce664e60308884a2c959c95ce42ac55e8e0f9088 | 233 | 44 | 13 | 9 | 7 |

Browser coverage includes a successful workspace operation and denied
operations for each engine. No prerequisites were skipped on either run.
Initial failures included a conflicting fixture name and an early MySQL
post-revocation assertion. Use distinct administrator and database names,
and wait for the refreshed access state. With the newer driver a fresh
MySQL login required TLS. The fixture uses the local server certificate.
A separate negative run with a pre-existing volume stopped before checkout
and left that volume in place. The unit tests reject a remote Docker endpoint
and inherited database overrides before invoking external commands.

Two additional runs of the runner on the catalog branch (581ef18 plus
the runner and three guard tests) each passed 236 unit, 44 PostgreSQL,
13 MySQL, 9 PostgreSQL Chromium and 7 MySQL Chromium tests. Both runs
removed their test volumes and networks. Two independent fixture servers
retained the same container IDs. Their original reader logins still returned
the expected single visible object per engine after both runs. The local
installation and its data directory were outside this dedicated daemon.
