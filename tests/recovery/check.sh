#!/usr/bin/env bash
# Run after native image verification, on a dedicated local engine.
set -euo pipefail
umask 077
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ -z ${DOCKER_CONTEXT:-} && "$endpoint" == unix:///* && $EUID -ne 0 ]]
[[ "$1" =~ ^sha256:[0-9a-f]{64}$ ]]
revision=ce664e60308884a2c959c95ce42ac55e8e0f9088
test "$(git rev-parse "$revision^{commit}")" = "$revision"
tag="dbmason-recovery:$(cat /proc/sys/kernel/random/uuid)"
if docker image inspect "$tag" >/dev/null 2>&1; then exit 1; fi
work=$(mktemp -d)
cleanup() {
  if docker image inspect "$tag" >/dev/null 2>&1; then
    docker image rm "$tag" >/dev/null
  fi
  rm -f -- "$work/results"
  rmdir -- "$work"
}
trap cleanup EXIT
release=ghcr.io/bestmaa/dbmason@sha256:5721f21d9460f8691161d43316f3b3a6273b00780870242497aa98e97af729e3
docker pull "$release"
git archive --format=tar "$revision" | docker buildx build --load --progress plain \
  --tag "$tag" --label "org.opencontainers.image.revision=$revision" -
legacy=$(docker image inspect --format '{{.Id}}' "$tag")
echo "Recovery source $revision $legacy"
node --import tsx tests/recovery/run.mjs "$1" "$legacy" | tee "$work/results"
test "$(grep -c '^Recovered ' "$work/results")" = 4
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  grep '^Recovered ' "$work/results" >> "$GITHUB_STEP_SUMMARY"
fi
