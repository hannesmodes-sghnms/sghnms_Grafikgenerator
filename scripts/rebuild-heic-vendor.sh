#!/usr/bin/env bash
set -euo pipefail
# Evaluation only. Source archives from the verified Git tree, SDK from pinned release.
PACKAGE="$(realpath "$1")"
WORK="$(realpath "$2")"
test -d "$WORK"
test -z "$(ls -A "$WORK")"
(cd "$PACKAGE" && sha256sum --strict -c SHA256SUMS)
for lib in libheif libde265 emsdk; do
  tar -xzf "$PACKAGE/source/$lib-source.tar.gz" -C "$WORK"
done
tar -xzf "$PACKAGE/source/emscripten-4.0.20-source.tar.gz" -C "$WORK"
test "$(cat "$PACKAGE/source/libheif.commit")" = 12a259a5882dd99d45ec5fc77e296a3b620d1e2e
test "$(cat "$PACKAGE/source/libde265.commit")" = ba62bf4cfb3242f3bf0a45617ff09e35236e4d82
test "$(cat "$PACKAGE/source/emsdk.commit")" = e4fe26ef59168ff44f4c23c466e497bf60b3411e
test "$(cat "$PACKAGE/source/emscripten.commit")" = 6913738ec5371a88c4af5a80db0ab42bad3de681
test "$(tr -d '[:space:]' < "$WORK/emscripten/emscripten-version.txt")" = 4.0.20-git
cmp "$WORK/emscripten/LICENSE" "$PACKAGE/runtime/emscripten-LICENSE"
cmp "$WORK/emsdk/emsdk_manifest.json" "$PACKAGE/source/emsdk_manifest.json"
SCRIPT_DIR="$PACKAGE/source/project/scripts"
cd "$WORK"
"$WORK/emsdk/emsdk" install 4.0.20
"$WORK/emsdk/emsdk" activate 4.0.20
set +u
source "$WORK/emsdk/emsdk_env.sh"
set -u
emcc --version
cmp "$WORK/emsdk/upstream/emscripten/LICENSE" "$PACKAGE/runtime/emscripten-LICENSE"
emcmake cmake -S "$WORK/libde265" -B "$WORK/de265-build" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DENABLE_SIMD=OFF -DENABLE_SDL=OFF -DENABLE_DECODER=OFF -DENABLE_ENCODER=OFF -DCMAKE_INSTALL_PREFIX="$WORK/de265-install" -DCMAKE_INSTALL_LIBDIR=lib
cmake --build "$WORK/de265-build" --parallel 4
cmake --install "$WORK/de265-build"
DE265="$WORK/de265-install/lib/libde265.a"
test -s "$DE265"
emcmake cmake -S "$WORK/libheif" -B "$WORK/heif-build" -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS=-D__EMSCRIPTEN_STANDALONE_WASM__=1 -DCMAKE_CXX_FLAGS=-D__EMSCRIPTEN_STANDALONE_WASM__=1 -DBUILD_SHARED_LIBS=OFF -DENABLE_PLUGIN_LOADING=OFF -DENABLE_MULTITHREADING_SUPPORT=OFF -DBUILD_TESTING=OFF -DWITH_EXAMPLES=OFF -DWITH_GDK_PIXBUF=OFF -DBUILD_DOCUMENTATION=OFF -DWITH_LIBDE265=ON -DLIBDE265_INCLUDE_DIR="$WORK/de265-install/include" -DLIBDE265_LIBRARY="$DE265" -DWITH_X265=OFF -DWITH_X264=OFF -DWITH_OpenH264_DECODER=OFF -DWITH_AOM_DECODER=OFF -DWITH_AOM_ENCODER=OFF -DWITH_LIBSHARPYUV=OFF -DWITH_HEADER_COMPRESSION=OFF -DWITH_WEBCODECS=OFF -DWITH_UNCOMPRESSED_CODEC=OFF
cmake --build "$WORK/heif-build" --parallel 4
HEIF="$WORK/heif-build/libheif/libheif.a"
test -s "$HEIF"
# Upstream heif.cc includes heif_emscripten.h unless this macro is defined.
# Check the actual archive before linking rather than assuming the flag worked.
"$EMSDK/upstream/bin/llvm-nm" --undefined-only "$HEIF" > "$WORK/heif-undefined.txt"
if grep -E '(^|[[:space:]])_embind_' "$WORK/heif-undefined.txt"; then
  echo "Unexpected Embind dependency in C-only libheif archive" >&2
  exit 1
fi
echo "C_ONLY_ARCHIVE verified"
mkdir -p "$WORK/decoder"
# Explicitly export only the narrow C ABI and allocation helpers.
em++ "$SCRIPT_DIR/heic-bridge.cpp" -I"$WORK/libheif/libheif/api" -I"$WORK/heif-build" "$HEIF" "$DE265" --no-entry -O3 -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker,node -sDYNAMIC_EXECUTION=0 -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1048576 -sMAXIMUM_MEMORY=536870912 -sEXPORTED_FUNCTIONS=_reel_decode,_reel_heif_version,_malloc,_free -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPU32 -o "$WORK/decoder/decoder.mjs"
cp "$SCRIPT_DIR/heic-abi.mjs" "$WORK/decoder/heic-abi.mjs"
cp "$WORK/libheif/COPYING" "$WORK/decoder/libheif-COPYING"
cp "$WORK/libde265/COPYING" "$WORK/decoder/libde265-COPYING"
sha256sum "$WORK/decoder/"*
echo 'BUILD_RESULT libheif 1.23.7 / libde265 1.1.3 / Emscripten 4.0.20'
