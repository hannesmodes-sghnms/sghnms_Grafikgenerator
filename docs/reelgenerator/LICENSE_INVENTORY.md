# POC-07 — license inventory and release constraints
Status 2026-12-01: BLOCKED for full release. This is a technical compliance inventory, not legal clearance.

#123 release artifact audit passed ([run 46625938007](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625938007)): all 13 required license/source/model notices present in Pages; applicable notices included in the offline packs; three pinned model/library binaries and runtime manifest hashes verified, no HEIC WASM. The experimental public branch distribution question and the remaining legal decisions below are not cleared by the audit.

| Component | Version / source | License / evidence | Distribution decision |
| --- | --- | --- | --- |
| Mediabunny | 1.66.5 official release | MPL-2.0; third-party/mediabunny/LICENSE and NOTICE.md, corresponding source link | retain unmodified self-hosted bundle, source notice and license; review modified MPL files if any |
| ONNX Runtime Web | 1.22.0 | MIT, exact upstream LICENSE and ThirdPartyNotices, third-party/onnxruntime/1.22.0/PROVENANCE.md | retain matching runtime + notices; pin/check model and runtime artifacts |
| Depth Anything V2 Small q8 | ONNX Community revision 4472b7362082ad9968fee890ca0f1e5aca36b93d | Apache-2.0 model card, LICENSE, pinned hash; upstream https://github.com/DepthAnything/Depth-Anything-V2 | only Small; larger NC weights excluded; keep model attribution/card and license |
| YOLOX-Nano | official 0.1.1rc0 | Apache-2.0 upstream code license and model-card corroboration; third-party/yolox/NOTICE.md | unmodified official ONNX, keep notice and license; verify model-specific provenance/training-related questions before full release |
| html2canvas | 1.4.1 via lock | MIT, installed package LICENSE | existing graphics; include license in deployed vendor directory |
| sharp | 0.34.x, exact package lock | Apache-2.0; build-time dependencies/native libvips have separate notices | build only, not client-distributed; audit lockfile on updates |
| Bebas Neue | existing Bold TTF | SIL OFL-1.1, public/assets/fonts/OFL.txt and About.txt | retain OFL and attribution with deployed font, do not assume same terms for Pro |
| Edo | existing edo.ttf and 1001fonts-edo-eula.txt | FFC sections 2–6; https://www.1001fonts.com/edo-font.html and https://www.1001fonts.com/licenses/ffc.html | commercial use and conditional app embedding allowed; Project owner explicitly confirmed rights clarified and instructed use on 2026-11-29; retain original font and supplied EULA, isolated Reel path and offline pack. External permission documentation not reproduced here. |
| libheif / libde265 / Emscripten | 1.23.7 / 1.1.3 / 4.0.20 | #51 exact source and runtime licenses, LGPL/GPL/MIT texts, byte-identical JS/WASM rebuild, same-origin source delivery tested | no Pages distribution approval; public PR branch already contains binary/source, itself a distribution question; bridge/application rights and HEVC patents unresolved |
| Native AVC/HEVC/AAC | browser/OS encoders | codec patents distinct from open-source library licenses | use native encoders, no independently shipped encoder; review intended use and distribution, not a patent-license determination |
| Playwright / FFmpeg / ffprobe | pinned ephemeral CI tools | Apache-2.0 / FFmpeg build-specific LGPL/GPL terms | tools only; no binaries in dist; synthetic/public-domain test inputs only |
| SG brand assets, opponent logos, sponsor graphics | existing project assets | no blanket license inferred from repository presence | confirm rights for intended Reel reuse, scope, sponsor/trademark terms; no new copying here |
| Test media | synthetic, public-domain NASA scikit-image fixture | see #42 test provenance | no real private SG images in CI; verify rights for any future additional fixture |
| Original audio / effects / music | local original clip only, default off | rights depend on recording and embedded music | no music library or separate upload; no effect library until verified |

## Required remediation before phase gate
1. Edo: owner confirmed rights cleared and authorized use on 2026-11-29. Keep original TTF and EULA; no conversion or public permission document added. Record any later rights limitations separately.
2. HEIC: #51 passed synthetic 12MP import, offline export and exact rebuild, including source delivery. See https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/blob/spike/reel-heic-import/docs/reelgenerator/HEIC_DISTRIBUTION.md. No legal clearance inferred. Confirm project bridge/application code rights for LGPL relinking, patent rights for shipped HEVC decoder, and current public branch exposure; do not copy binary to Pages until resolved. Actual iPhone orientation/HDR and mobile memory open. Native decode remains current preferred path.
3. Confirm existing SG asset and sponsor rights and codec/patent exposure for planned usage. Maintain versioned notices in artifact, including offline cache where used. No new ongoing paid service.
4. No legal/Phase 0 release from a green build. See #26 and PHASE0_ACCEPTANCE.md.
