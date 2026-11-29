#!/usr/bin/env bash
set -euo pipefail
# Evaluation only. Run in a temporary directory, never in the published tree.
WORK="$(realpath "$1")"
mkdir -p "$WORK"
cd "$WORK"
checkout() {
  local name="$1" repo="$2" commit="$3"
  git init -q "$name"
  git -C "$name" remote add origin "https://github.com/$repo.git"
  git -C "$name" fetch --depth=1 origin "$commit"
  git -C "$name" checkout --detach FETCH_HEAD
  test "$(git -C "$name" rev-parse HEAD)" = "$commit"
}
checkout libheif strukturag/libheif 12a259a5882dd99d45ec5fc77e296a3b620d1e2e
checkout libde265 strukturag/libde265 ba62bf4cfb3242f3bf0a45617ff09e35236e4d82
checkout emsdk emscripten-core/emsdk e4fe26ef59168ff44f4c23c466e497bf60b3411e
"$WORK/emsdk/emsdk" install 4.0.20
"$WORK/emsdk/emsdk" activate 4.0.20
set +u
source "$WORK/emsdk/emsdk_env.sh"
set -u
emcc --version
emcmake cmake -S "$WORK/libde265" -B "$WORK/de265-build" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DENABLE_SIMD=OFF -DENABLE_SDL=OFF -DENABLE_DECODER=OFF -DENABLE_ENCODER=OFF -DCMAKE_INSTALL_PREFIX="$WORK/de265-install" -DCMAKE_INSTALL_LIBDIR=lib
cmake --build "$WORK/de265-build" --parallel 4
cmake --install "$WORK/de265-build"
DE265="$WORK/de265-install/lib/libde265.a"
test -s "$DE265"
emcmake cmake -S "$WORK/libheif" -B "$WORK/heif-build" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DENABLE_PLUGIN_LOADING=OFF -DENABLE_MULTITHREADING_SUPPORT=OFF -DBUILD_TESTING=OFF -DWITH_EXAMPLES=OFF -DWITH_GDK_PIXBUF=OFF -DBUILD_DOCUMENTATION=OFF -DWITH_LIBDE265=ON -DLIBDE265_INCLUDE_DIR="$WORK/de265-install/include" -DLIBDE265_LIBRARY="$DE265" -DWITH_X265=OFF -DWITH_X264=OFF -DWITH_OpenH264_DECODER=OFF -DWITH_AOM_DECODER=OFF -DWITH_AOM_ENCODER=OFF -DWITH_LIBSHARPYUV=OFF -DWITH_HEADER_COMPRESSION=OFF -DWITH_WEBCODECS=OFF -DWITH_UNCOMPRESSED_CODEC=OFF
cmake --build "$WORK/heif-build" --parallel 4
HEIF="$WORK/heif-build/libheif/libheif.a"
test -s "$HEIF"
"$EMSDK/upstream/bin/llvm-nm" --defined-only --format=just-symbols "$HEIF" > "$WORK/symbols.txt"
EXPORTS="$(grep -E '^heif_[A-Za-z0-9_]+ "$WORK/symbols.txt" | sort -u | sed 's/^/_/' | paste -sd ',' -)"
test -n "$EXPORTS"
mkdir -p "$WORK/decoder"
emcc -Wl,--whole-archive "$HEIF" -Wl,--no-whole-archive "$DE265" -lembind --no-entry --post-js "$WORK/libheif/post.js" -O3 -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=536870912 -sEXPORTED_FUNCTIONS="$EXPORTS,_free,_malloc,_memcpy" -o "$WORK/decoder/decoder.mjs"
cp "$WORK/libheif/COPYING" "$WORK/decoder/libheif-COPYING"
cp "$WORK/libde265/COPYING" "$WORK/decoder/libde265-COPYING"
sha256sum "$WORK/decoder/"*
echo 'BUILD_RESULT libheif 1.23.7 / libde265 1.1.3 / Emscripten 4.0.20'
 "$WORK/symbols.txt" | sort -u | sed 's/^/_/' | paste -sd ',' -)"
test -n "$EXPORTS"
mkdir -p "$WORK/decoder"
emcc -Wl,--whole-archive "$HEIF" -Wl,--no-whole-archive "$DE265" -lembind --no-entry --post-js "$WORK/libheif/post.js" -O3 -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=536870912 -sEXPORTED_FUNCTIONS="$EXPORTS,_free,_malloc,_memcpy" -o "$WORK/decoder/decoder.mjs"
cp "$WORK/libheif/COPYING" "$WORK/decoder/libheif-COPYING"
cp "$WORK/libde265/COPYING" "$WORK/decoder/libde265-COPYING"
sha256sum "$WORK/decoder/"*
echo 'BUILD_RESULT libheif 1.23.7 / libde265 1.1.3 / Emscripten 4.0.20'
