#!/usr/bin/env bash
# Run on a fresh hosted runner for each supported architecture.
set -euo pipefail
digest=$1
[[ $digest =~ ^sha256:[a-f0-9]{64}$ ]]
sha=$(git rev-parse HEAD)
[[ "$GITHUB_REF_NAME" == "v$(node -p 'require("./package.json").version')" ]]
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export DOCKER_CONFIG=$work/client
mkdir "$DOCKER_CONFIG"
repo=ghcr.io/bestmaa/dbmason
ref="$repo@$digest"
docker pull "$ref"
id=$(docker image inspect --format '{{.Id}}' "$ref")
test "$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$id")" = "$sha"
test "$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$id")" = "${GITHUB_REF_NAME#v}"
test "$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.licenses"}}' "$id")" = AGPL-3.0-only
gh attestation verify "oci://$ref" --repo bestmaa/dbmason \
  --signer-workflow bestmaa/dbmason/.github/workflows/container.yml \
  --source-digest "$sha" --source-ref "$GITHUB_REF"
curl -fsSL --retry 3 "https://codeload.github.com/bestmaa/dbmason/tar.gz/$sha" -o "$work/source.tgz"
python3 scripts/release/archive.py "$sha" "$work/source.tgz"
for path in LICENSE docs/NATIVE_IMAGE.md docs/NATIVE_GUIDE.md docs/RECOVERY_DRILL.md; do
  curl -fsSL --retry 3 "https://raw.githubusercontent.com/bestmaa/dbmason/$sha/$path" | cmp - "$path"
done
node --import tsx scripts/native/smoke.mjs "$id"
