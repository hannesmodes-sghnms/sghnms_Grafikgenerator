#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_REF:-}" = refs/heads/spike/reel-heic-vendor
ROOT="$(pwd)"
INPUT="$(realpath "$1")"
TMP="$(realpath "$2")"
OUT="$ROOT/third-party/reel-heic/1.23.7"
test ! -e "$OUT"
(
  cd "$INPUT"
  sha256sum -c SHA256SUMS
  printf '%s\n' '48364ebc2d7dcb3961111441a12096c5b8897f339d3796f28a510e6ac67e9460  runtime/decoder.mjs' 'b5ec379c386539a3f01f15d75cd61ec6d44cd7c4341ddb85c60c4149a1413b4a  runtime/decoder.wasm' | sha256sum -c -
)
cmp "$INPUT/runtime/heic-abi.mjs" "$ROOT/scripts/heic-abi.mjs"
cmp "$INPUT/runtime/heic-candidate-worker.mjs" "$ROOT/scripts/heic-candidate-worker.mjs"
mkdir -p "$OUT"
cp -R "$INPUT/." "$OUT/"
mv "$OUT/SHA256SUMS" "$OUT/EVALUATION-SHA256SUMS"
EMS="$TMP/emscripten-source"
git init -q "$EMS"
git -C "$EMS" remote add origin https://github.com/emscripten-core/emscripten.git
git -C "$EMS" fetch --depth=1 origin 6913738ec5371a88c4af5a80db0ab42bad3de681
git -C "$EMS" checkout --detach FETCH_HEAD
test "$(git -C "$EMS" rev-parse HEAD)" = 6913738ec5371a88c4af5a80db0ab42bad3de681
# The SDK release is 4.0.20; the exact pinned upstream commit reports 4.0.20-git.
EMS_VERSION="$(tr -d '[:space:]' < "$EMS/emscripten-version.txt")"
if [[ "$EMS_VERSION" != 4.0.20-git ]]; then
  echo "Unexpected pinned Emscripten source version: $EMS_VERSION" >&2
  exit 1
fi
echo "Pinned Emscripten source version: $EMS_VERSION"
git -C "$EMS" archive --format=tar --prefix=emscripten/ HEAD | gzip -n > "$OUT/source/emscripten-4.0.20-source.tar.gz"
gzip -t "$OUT/source/emscripten-4.0.20-source.tar.gz"
test "$(stat -c %s "$OUT/source/emscripten-4.0.20-source.tar.gz")" -lt 90000000
git -C "$EMS" rev-parse HEAD > "$OUT/source/emscripten.commit"
# Preserve exact upstream permissive runtime/support-library notices, including
# bundled libc, libc++, libc++abi and compiler-rt.
mkdir -p "$OUT/runtime/toolchain-notices"
while IFS= read -r name; do
  mkdir -p "$OUT/runtime/toolchain-notices/$(dirname "$name")"
  cp "$EMS/$name" "$OUT/runtime/toolchain-notices/$name"
done < <(git -C "$EMS" ls-tree -r --name-only HEAD | grep -E '^system/lib/.*(LICENSE|COPYRIGHT|COPYING|NOTICE)(\.[A-Za-z0-9_-]+)?$')
cmp "$EMS/LICENSE" "$OUT/runtime/emscripten-LICENSE"
cp "$ROOT/docs/reelgenerator/HEIC_VENDOR_HANDOFF.md" "$OUT/VENDOR-NOTICE.md"
(
 cd "$OUT"
 find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
 sha256sum -c SHA256SUMS
)
du -sh "$OUT"
echo "VENDOR_PACKAGE verified"
