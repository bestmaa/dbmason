#!/usr/bin/env bash
# Run from the repository root with a dedicated local development engine.
set -euo pipefail
umask 077
case "$(uname -m)" in
  x86_64) arch=amd64 ;;
  aarch64) arch=arm64 ;;
  *) exit 1 ;;
esac
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ -z ${DOCKER_CONTEXT:-} && "$endpoint" == unix:///* ]]
revision=$(git rev-parse HEAD)
git diff --exit-code --quiet HEAD
test -z "$(git ls-files --others --exclude-standard)"
work=$(mktemp -d)
cleanup() {
  if [[ -s "$work/id.tag" ]]; then
    docker image rm "$(cat "$work/id.tag")" >/dev/null
  fi
  rm -f -- "$work"/{native.tar,id,id.tag,id.digest,first,result}
  rmdir -- "$work"
}
trap cleanup EXIT

scanner=docker/buildkit-syft-scanner:stable-1@sha256:a190379321cf51fba8c284a1834555b55e7bf58d577d574db23370461defc430
build() {
  docker buildx build --progress plain --platform "linux/$arch" \
    --build-arg REVISION="$revision" --build-arg SOURCE_DATE_EPOCH=0 \
    --provenance=mode=max --sbom="generator=$scanner" \
    --output "type=oci,dest=$work/native.tar,rewrite-timestamp=true" \
    -t dbmason-native:check -f Dockerfile.native "$@" .
  python3 scripts/native/verify.py "$work/native.tar" "$arch" "$revision" "$work/id" | tee "$work/result"
  rm -- "$work/native.tar"
}
build
cp "$work/id.digest" "$work/first"
build --no-cache
cmp "$work/first" "$work/id.digest"
node --import tsx scripts/native/smoke.mjs "$(cat "$work/id")"
if [[ "$arch" == amd64 ]]; then
  bash tests/recovery/check.sh "$(cat "$work/id")"
fi
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  grep '^Verified linux/' "$work/result" >> "$GITHUB_STEP_SUMMARY"
fi
