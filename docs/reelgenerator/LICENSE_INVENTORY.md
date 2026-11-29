# POC-07 — license inventory and release constraints
Status 2026-11-29: BLOCKED for full release. This is a technical compliance inventory, not legal clearance.

| Component | Version / source | License / evidence | Distribution decision |
| --- | --- | --- | --- |
| Mediabunny | 1.66.5 official release | MPL-2.0; third-party/mediabunny/LICENSE and NOTICE.md, corresponding source link | retain unmodified self-hosted bundle, source notice and license; review modified MPL files if any |
| ONNX Runtime Web | 1.22.0 | MIT, exact upstream LICENSE and ThirdPartyNotices, third-party/onnxruntime/1.22.0/PROVENANCE.md | retain matching runtime + notices; pin/check model and runtime artifacts |
| Depth Anything V2 Small q8 | ONNX Community revision 4472b7362082ad9968fee890ca0f1e5aca36b93d | Apache-2.0 model card, LICENSE, pinned hash; upstream https://github.com/DepthAnything/Depth-Anything-V2 | only Small; larger NC weights excluded; keep model attribution/card and license |
| YOLOX-Nano | official 0.1.1rc0 | Apache-2.0 upstream code license and model-card corroboration; third-party/yolox/NOTICE.md | unmodified official ONNX, keep notice and license; verify model-specific provenance/training-related questions before full release |
| html2canvas | 1.4.1 via lock | MIT, installed package LICENSE | existing graphics; include license in deployed vendor directory |
| sharp | 0.34.x, exact package lock | Apache-2.0; build-time dependencies/native libvips have separate notices | build only, not client-distributed; audit lockfile on updates |
| Bebas Neue | existing Bold TTF | SIL OFL-1.1, public/assets/fonts/OFL.txt and About.txt | retain OFL and attribution with deployed font, do not assume same terms for Pro |
| Edo | existing edo.ttf and 1001fonts-edo-eula.txt | FFC sections 2–6; https://www.1001fonts.com/edo-font.html and https://www.1001fonts.com/licenses/ffc.html | commercial use and conditional app embedding allowed; public publication of font file not authorized by supplied terms without written permission. No Reel build/cache integration. Existing public repository file/history merits separate rights remediation, no history rewrite or removal in this PR. |
| libheif-js | 1.23.5 | LGPL-3.0 npm metadata, libheif/libde265 and Emscripten build provenance from #39, #21/#26 | CI-only candidate, not distributed; complete exact corresponding source, build instructions, GPL/LGPL text/notices, user replaceability/relinkability and patent review before public delivery |
| Native AVC/HEVC/AAC | browser/OS encoders | codec patents distinct from open-source library licenses | use native encoders, no independently shipped encoder; review intended use and distribution, not a patent-license determination |
| Playwright / FFmpeg / ffprobe | pinned ephemeral CI tools | Apache-2.0 / FFmpeg build-specific LGPL/GPL terms | tools only; no binaries in dist; synthetic/public-domain test inputs only |
| SG brand assets, opponent logos, sponsor graphics | existing project assets | no blanket license inferred from repository presence | confirm rights for intended Reel reuse, scope, sponsor/trademark terms; no new copying here |
| Test media | synthetic, public-domain NASA scikit-image fixture | see #42 test provenance | no real private SG images in CI; verify rights for any future additional fixture |
| Original audio / effects / music | local original clip only, default off | rights depend on recording and embedded music | no music library or separate upload; no effect library until verified |

## Required remediation before phase gate
1. Edo: identify exact file/version and source, get written permission covering public repo, self-hosting/embedding, cache/offline, redistribution and optional conversion. Existing font is already in public Git history; do not imply deleting current file erases history. Obtain permission or explicitly approve alternate font/local-only workflow and remediation; never silently substitute in MVP.
2. HEIC: candidate passed synthetic 12MP browser decode in #39; actual iPhone orientation/HDR and mobile memory open. Do not copy binary to Pages until compliant redistribution design and rights resolved. Native decode remains explicit current capability.
3. Confirm existing SG asset and sponsor rights and codec/patent exposure for planned usage. Maintain versioned notices in artifact, including offline cache where used. No new ongoing paid service.
4. No legal/Phase 0 release from a green build. See #26 and PHASE0_ACCEPTANCE.md.
