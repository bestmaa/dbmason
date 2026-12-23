#!/usr/bin/env bash
set -euo pipefail
work=$1
arch=$2
shift 2
revision=$(git rev-parse HEAD)
scanner=docker/buildkit-syft-scanner:stable-1@sha256:a190379321cf51fba8c284a1834555b55e7bf58d577d574db23370461defc430
docker buildx build --progress plain --platform "linux/$arch" \
    --build-arg VERSION="$(node -p 'require("./package.json").version')" --build-arg REVISION="$revision" --build-arg SOURCE_DATE_EPOCH=0 \
    --provenance=mode=max --sbom="generator=$scanner" \
    --output "type=oci,dest=$work/native.tar,rewrite-timestamp=true" \
    -t dbmason-native:check -f Dockerfile.native "$@" .
