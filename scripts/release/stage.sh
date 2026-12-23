#!/usr/bin/env bash
# The registry and both engine fixtures only hold synthetic staging data.
set -euo pipefail
work=$1
arch=$2
scratch=$(mktemp -d)
cleanup() {
  if [[ -n ${ref:-} ]] && docker image inspect "$ref" >/dev/null 2>&1; then
    docker image rm "$ref" >/dev/null
  fi
  if [[ -n ${server:-} ]]; then docker rm -fv "$server" >/dev/null; fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT
bash scripts/release/oras.sh "$scratch"
server=$(docker run --detach --read-only --cap-drop ALL --security-opt no-new-privileges \
  --tmpfs /var/lib/registry:size=128m --publish 127.0.0.1::5000 registry:3@sha256:5632e29d4a6e320ed59c1a137df0eb5180f5902d27f737f7ff0e337b5c4efa04)
address=$(docker port "$server" 5000/tcp)
[[ $address =~ ^127\.0\.0\.1:[0-9]+$ ]]
repo=$address/dbmason
curl --noproxy '*' --retry 8 --retry-connrefused -fsS "http://$address/v2/" >/dev/null
ln "$work/native.tar" "$scratch/native.tar"
manifest=$(cat "$work/id.digest")
index=$(python3 scripts/release/registry.py upload "$repo" "$scratch" "$arch" "$manifest")
digest=$(python3 scripts/release/registry.py combine "$repo" "$scratch" "$arch" "$index" "$manifest")
ref="$repo@$digest"
mkdir "$scratch/anonymous"
docker --config "$scratch/anonymous" pull "$ref" >/dev/null
id=$(docker image inspect --format '{{.Id}}' "$ref")
for key in RootFS Config.Labels Config.User Config.Healthcheck; do
  test "$(docker image inspect --format "{{json .$key}}" "$id")" = \
    "$(docker image inspect --format "{{json .$key}}" "$(cat "$work/id")")"
done
node --import tsx scripts/native/smoke.mjs "$id"
echo "Staging passed linux/$arch $manifest"
