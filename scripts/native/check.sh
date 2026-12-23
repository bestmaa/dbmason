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

build() {
  bash scripts/native/build.sh "$work" "$arch" "$@"
  python3 scripts/native/verify.py "$work/native.tar" "$arch" "$revision" "$work/id" | tee "$work/result"
}
build
rm -- "$work/native.tar"
cp "$work/id.digest" "$work/first"
build --no-cache
cmp "$work/first" "$work/id.digest"
bash scripts/release/stage.sh "$work" "$arch"
if [[ "$arch" == amd64 ]]; then
  bash tests/recovery/check.sh "$(cat "$work/id")"
fi
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
  grep '^Verified linux/' "$work/result" >> "$GITHUB_STEP_SUMMARY"
fi
if [[ -n ${GITHUB_OUTPUT:-} ]]; then
  echo "$arch=$(cat "$work/id.digest")" >> "$GITHUB_OUTPUT"
fi
