#!/usr/bin/env bash
set -euo pipefail
case "$(uname -m)" in
  x86_64) arch=amd64; hash=a3f9600ede822fa0eacc1160cb27243c1253f62cf2ddada7bebe203c551e6bb6 ;;
  aarch64) arch=arm64; hash=26a0cc897d9237b828c997b767d096798cdb46184183e20765d623edaf3eba95 ;;
  *) exit 1 ;;
esac
archive="$1/oras.tar.gz"
curl -fsSL --retry 3 --max-time 180 \
  "https://github.com/oras-project/oras/releases/download/v1.5.0/oras_1.5.0_linux_$arch.tar.gz" -o "$archive"
echo "$hash  $archive" | sha256sum -c -
tar -xzf "$archive" -C "$1" oras
rm -- "$archive"
