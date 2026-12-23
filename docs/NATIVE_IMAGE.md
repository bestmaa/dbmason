# Native image candidate

The Rust API and the production web assets share one origin. Publishing a candidate
requires an approved manual run. Existing stable tags and installed volumes
remain unchanged.
Public rollout and recovery approval are tracked separately in #73.

The runtime asset allowlist includes the hashed main web bundle and the
separately loaded SQL editor's JavaScript and stylesheet.

## Verification

On a clean Linux checkout use Node 24.18.0, pnpm 11.10.0, Python 3.11+,
a private local Docker engine and a buildx container builder with the
BuildKit digest in [CI](../.github/workflows/ci.yml). Reserve loopback
ports 39156 and 39157. The amd64 job needs full Git history for the
[recovery drill](RECOVERY_DRILL.md). Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
bash scripts/native/check.sh
```

The two native CI jobs exercise Linux amd64 and arm64 independently.
Each builds twice, once without cache, with locked dependencies and a
fixed source epoch. Compare the runnable manifest SHA-256 across runs
of the same revision on the same architecture. The encompassing OCI
index also covers timestamped build evidence and can differ. Each job
records both exact digests and the checkout revision in its summary.
Use the **main** run for a merged revision. A pull request can build a
temporary merge commit. These digests identify local verification outputs.
CI uploads only to a temporary registry on loopback. It pulls by digest
without credentials and removes the registry after testing. Signing and
public uploads are separate release steps.

The verifier checks layer hashes, platform, revision, labels, file inventory,
source and license links, lockfiles and the two in-toto subjects. It checks
SLSA build inputs and compares the attached SPDX packages against the
bundled inventory. This tests consistency. Publisher identity still needs
verification at release. A disposable registry on a random host loopback port stores the verified
layers for an anonymous pull and browser test. The checks remove the
temporary tag, registry and archive. Test volumes, containers
and the network have unique ownership labels. The fixture databases live
in memory. Use a disposable builder to reclaim the build cache afterwards.

## Runtime contents

The final stage starts empty. The API uses bundled SQLite. The build
collects the architecture-specific loader, glibc, libm when linked,
libgcc_s, libssl and libcrypto from the pinned Debian build, plus the
certificate bundle and OpenSSL configuration. Unexpected dependencies
fail assembly. The package metadata in /var/lib/dpkg/status covers the
four runtime packages. No package manager or shell is installed.

Under /app/licenses the image carries project notices, lockfiles, system
copyrights, Rust crate license texts, web production license texts and
sbom.spdx.json. This inventory includes build crates from the resolved
target graph. The browser links to source and license at the image
revision. The image input whitelist excludes operator environment files,
control stores, backups, test harnesses and local build outputs.

## Startup contract

- Run one process as UID and GID 1001 with a read-only root, all capabilities
  dropped and privilege escalation disabled. Give it a single private local
  volume at /app/data owned by 1001 with mode 0700. Use a filesystem with
  working hard links, advisory locks and synchronous writes. Avoid shared
  network volumes. The service holds a file lock until it exits.
- For an empty volume only, run the image command `init` once. It creates
  control.sqlite privately and refuses to replace a file. For an upgrade,
  follow the [offline copy procedure](CONTROL_STORE.md) and put only the
  verified candidate in a separate volume. Keep the original store,
  backups and keys independent. Never run init against an installation.
- Supply CONNECTION_ENCRYPTION_KEY externally, preserving the existing
  64-hex key for upgrades. A fresh store needs a separate random 64-hex
  DBMASON_SETUP_KEY until the first owner is created. Remove the setup
  key on restart. Restrict DATABASE_HOST_ALLOWLIST to required hosts.
  Keep these settings and keys out of image layers and build arguments.
- The default command `serve` binds 127.0.0.1 on port 39150. Set
  DBMASON_BIND=0.0.0.0 only inside an isolated container network when
  publishing on host loopback, for example `-p 127.0.0.1:39156:39150`.
  Set DBMASON_PUBLIC_URL to the exact browser origin, such as
  `http://127.0.0.1:39156` for rehearsal or the lowercase HTTPS origin
  behind a trusted TLS proxy preserving Host. Omit paths and trailing
  slashes. The proxy must preserve Origin and restrict ingress.
- The health command probes /api/health over loopback. No listener opens
  before startup validation of schema, migration history, owner state,
  encrypted records and configuration. A probe checks the local store.
  Remote database availability is independent.
- The rehearsal enforces one CPU, 192 MiB and 96 processes for the service.
  These are test constraints. Measure capacity on representative workloads
  before deployment. Send SIGTERM and allow at least 20 seconds for the
  15-second drain deadline. Verify exit status and closed connections
  before restarting. Stop and retain the original installation if any
  candidate check fails.
