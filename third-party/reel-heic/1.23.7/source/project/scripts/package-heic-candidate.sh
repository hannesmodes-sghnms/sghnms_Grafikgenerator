#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
WORK="$(realpath "$1")"
OUT="$WORK/verified-package"
test -s "$WORK/decoder/decoder.wasm"
test -s "$WORK/decoder/decoder.mjs"
mkdir -p "$OUT/runtime" "$OUT/source/project/scripts" "$OUT/source/project/docs"
for file in decoder.mjs decoder.wasm heic-abi.mjs libheif-COPYING libde265-COPYING; do
  cp "$WORK/decoder/$file" "$OUT/runtime/$file"
done
cp "$SCRIPT_DIR/heic-candidate-worker.mjs" "$OUT/runtime/"
for file in build-heic-candidate.sh heic-bridge.cpp heic-abi.mjs heic-candidate-worker.mjs smoke-heic-wasm.mjs probe-heic-candidate.cjs package-heic-candidate.sh; do
  cp "$SCRIPT_DIR/$file" "$OUT/source/project/scripts/"
done
cp "$ROOT/docs/reelgenerator/POC_HEIC_UPDATE.md" "$OUT/source/project/docs/"
cp "$ROOT/docs/reelgenerator/HEIC_PACKAGE.md" "$OUT/source/project/docs/"
for name in libheif libde265 emsdk; do
  git -C "$WORK/$name" rev-parse HEAD > "$OUT/source/$name.commit"
  git -C "$WORK/$name" archive --format=tar --prefix="$name/" HEAD | gzip -n > "$OUT/source/$name-source.tar.gz"
  gzip -t "$OUT/source/$name-source.tar.gz"
  tar -tzf "$OUT/source/$name-source.tar.gz" > "$WORK/$name-source-list.txt"
  test -s "$WORK/$name-source-list.txt"
done
# Actual linked toolchain's license plus package metadata and build command.
cp "$WORK/emsdk/upstream/emscripten/LICENSE" "$OUT/runtime/emscripten-LICENSE"
cp "$WORK/emsdk/emsdk_manifest.json" "$OUT/source/emsdk_manifest.json"
cp "$ROOT/docs/reelgenerator/HEIC_PACKAGE.md" "$OUT/README.md"
{
  echo "Project commit: $(git -C "$ROOT" rev-parse HEAD)"
  echo "libheif: $(cat "$OUT/source/libheif.commit")"
  echo "libde265: $(cat "$OUT/source/libde265.commit")"
  echo "emsdk: $(cat "$OUT/source/emsdk.commit")"
  echo "Emscripten SDK version: 4.0.20"
  echo "Evaluation package. Not an approved public runtime."
} > "$OUT/PROVENANCE.txt"
(
 cd "$OUT"
 find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
 sha256sum -c SHA256SUMS
)
echo "PACKAGE_RESULT verified"
