# Release process

DBMason releases use semantic versions and signed-off, reviewable Git history.
Every release must be reproducible from a Git tag and described in
`CHANGELOG.md`.

## Native candidate gate

The candidate path publishes only a versioned prerelease image. Pushing a
tag alone no longer starts a registry upload. The immutable stable tags
and existing deployments remain unchanged. Release and rollout are
separate decisions.

1. Review the dated changelog, versions, [compatibility matrix](NATIVE_GUIDE.md),
   migrations, original image digests and recovery evidence for each class.
   Withhold upgrade instructions for any class missing that evidence.
2. Require successful push runs of CI and CodeQL on the exact release
   commit on main. Verify a clean tree and review the tracked-file scan.
   The scan catches known markers and file types. Review configuration and
   secrets separately. Confirm the license, sources and open limitations.
3. After explicit release authorization, create a new annotated tag for
   the matching version on the approved commit. Sign when configured.
   Verify the remote tag object and peeled commit. Use the matching
   changelog section to create a draft prerelease with --verify-tag.
   Keep it in draft. Never reuse, move or delete an existing tag.
4. A maintainer dispatches **Publish container** on that exact tag and
   supplies the same tag as the candidate input. The workflow verifies
   the annotated object, ancestry and main checks. It reruns CI
   on the tag. Both native runners compare clean builds and test a
   registry round trip before a publication job can upload by digest.
   Each rebuilt manifest must match the tested manifest. The protected
   environment is ghcr-production. A separate step before upload checks
   the draft with push access, as required by the [release listing](https://docs.github.com/en/rest/releases/releases#list-releases).
   This job has no checkout and only reads releases. Check the approval and repository
   policy independently before dispatch.
5. Require both platform manifests and both corresponding attestation
   manifests in the candidate index. The release job refuses an existing
   version, preserves stable aliases and signs the index provenance.
   Record the index digest and both child digests in the release evidence.
   Inspect the final jobs for anonymous pulls by digest, source archive
   equality, license and documentation links, signed workflow provenance,
   owner setup, restart, migrated login, grants, audit and bounded reads.
   An interrupted publication may already have uploaded content. Inspect
   the registry and keep the draft private on failure.
6. Require an independent review of these results, source license
   detection and the rollback choice before making the draft public.
   Use the [operator checklist](NATIVE_GUIDE.md) for an approved staging
   deployment before the first approved installation. Stop at any failed
   check. Review each subsequent target and each later release separately.

### Verification commands

| Evidence | Candidate gate |
| --- | --- |
| Release metadata | python3 scripts/release/source.py validates the four version declarations, dated changelog and tracked files. |
| Legacy compatibility | CI continues to run the frozen application, runtime boundary, audits, database suites and Chromium tests below. Run bash scripts/release/migrations.sh to confirm all four legacy migrations on disposable SQLite. |
| Production bundle | Native builds run the web checks and compile the locked Rust service. CI checks formatting, lint, unit tests, dependency audits and module boundaries. |
| Image contents | bash scripts/native/check.sh verifies executable layers, allowlisted runtime files, linked libraries, SPDX inventories, source revision, version, license and build inputs. |
| Sign-in and navigation | Chromium loads the root page again after sign-in and checks account access, saved connections and audit activity. Exact-origin requests and server-side session checks replace the legacy server-rendered navigation test for the static client. |
| Upgrade and rollback | The image checks verify a private candidate and one writer. The recovery test measures both failures with original images and matching storage. |
| Public release | Only the manually dispatched tag workflow can provide evidence for a registry candidate. The release owner separately checks the public draft decision and deployment evidence. |

## Legacy application verification

Before publishing any native upgrade procedure, require the [recovery
drill](RECOVERY_DRILL.md) for the exact deployment class and candidate.
Review the private evidence for both recovery paths. Hold unrecognized or
untested installations until the recovery operator and reviewer approve.

1. Start from a clean, up-to-date `main`; release commits must already have
   passed review rather than being assembled directly on the protected branch.
2. Move completed entries from `Unreleased` to a dated version section and set
   exactly the same semantic version in `package.json`.
3. From a frozen install, run `pnpm check`,
   `pnpm audit --prod --audit-level low`,
   `pnpm audit --dev --audit-level low`,
   `pnpm test:postgres`, `pnpm test:mysql`, `pnpm test:e2e:mvp`,
   `pnpm test:e2e:mysql`, `pnpm build`, `pnpm check:runtime`, and
   `pnpm payload migrate:status`. Generate the third-party bundle from the frozen
   non-optional production graph plus the exact standalone trace; the same
   fail-closed command is recorded in the CI workflow.
4. Run `git diff --check`, then require an empty
   `git status --porcelain --untracked-files=all` after generated types so both
   tracked and newly generated files are caught. Record the results,
   production-image smoke test, and any manual browser evidence in
   `docs/VALIDATION_REPORT.md`.
5. Exercise login followed by a top-level product-page navigation in the
   production container. Confirm the read-only server render recognizes the
   session when navigation omits `Origin`, a supplied foreign `Origin` is never
   replaced, and mutation/workspace CSRF checks remain exact-origin.
6. Scan the exact tracked release tree for secrets and generated data. Confirm
   that `.env`, SQLite files, database dumps, traces, passwords, and private keys
   are absent.
7. Review migrations, engine compatibility, security implications,
   corresponding-source behavior, upgrade steps, and rollback guidance.

## Rollback

Do not move or delete a published tag. Stop the new container, restore the
SQLite backup taken before upgrade when a migration is not backward-compatible,
and run the prior immutable GHCR digest. Remote PostgreSQL/MySQL changes are
authoritative server mutations and are not reverted by restoring SQLite; use
the audit trail and engine-native backups/change process for those operations.
Publish a new patch release for the correction.

Release tags are immutable. Corrections are published as a new patch version;
an existing tag is never moved.
