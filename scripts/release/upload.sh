#!/usr/bin/env bash
set -euo pipefail
arch=$1
expected=$2
[[ $arch == amd64 || $arch == arm64 ]]
[[ $expected =~ ^sha256:[a-f0-9]{64}$ ]]
work=$(mktemp -d)
cleanup() {
  if [[ -s "$work/id.tag" ]]; then
    docker image rm "$(cat "$work/id.tag")" >/dev/null
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
bash scripts/release/oras.sh "$work"
bash scripts/native/build.sh "$work" "$arch"
python3 scripts/native/verify.py "$work/native.tar" "$arch" "$(git rev-parse HEAD)" "$work/id"
test "$(cat "$work/id.digest")" = "$expected"
index=$(python3 scripts/release/registry.py upload ghcr.io/bestmaa/dbmason "$work" "$arch" "$expected")
[[ $index =~ ^sha256:[a-f0-9]{64}$ ]]
echo "$arch=$index" >> "$GITHUB_OUTPUT"
