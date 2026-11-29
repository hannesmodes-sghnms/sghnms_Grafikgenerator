# Phase 0 — CI evidence and manual acceptance run sheet

Status: 2026-11-29. POC/PLAN-04/05, not a release. Base `f9a1fced9fab232a1500d25263232a4fb73cdc4e`. Historical separate CI evidence; #58/#59 merged for opt-in Pages QA, no Phase 1. Review [specification](PRODUCT_SPECIFICATION.md), [register](PHASE0_ACCEPTANCE.md), [ADR](ADR_PHASE0.md) and [licenses](LICENSE_INVENTORY.md).

## Verified automated evidence
| PR | Tested head | Successful CI | Scope / key measurements |
| --- | --- | --- | --- |
| [#51](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/pull/51) | 3ea6b1130ea74b74b7d178559246ecb6af47f0f5 | [46292581846](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46292581846), [46293113060](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46293113060) | libheif 1.23.7, libde265 1.1.3, Emscripten 4.0.20, exact binary rebuild, synthetic 12MP native-first fallback and offline PNG/AVC, verified source delivery; no rights clearance |
| [#52](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/pull/52) | 833aa86506a3fa29852695ca84e99242ab4187bc | [46295394426](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46295394426), QA 46295394444 | virtual macOS WebKit HEVC/AVC AAC 15s/450 frames; signal at 6s, no offset measurable at 10ms, priming 3136 samples, edit validated; render 35.540/12.514s |
| [#53](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/pull/53) | 2f7c8815a33cc1c25eeda79089ad910f458f2d1a | [46295734017](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46295734017), QA 46295733904 | Linux Chrome AVC 30 media/90s, 2700 frames and scene markers independently checked, 30.729s render, 88.45MB output, sampled RSS 1.139→2.079GB, JS heap 184MB |
| [#54](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/pull/54) | 1e3cc1c56264da2551c073c363637d341e33ed57 | [46296307666](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46296307666), QA 46296307659 | corrupt update rejected, two tabs retain old pack, root/unrelated caches preserved, QuotaExceededError with 1MiB headroom, atomic rollback, repair and offline PNG/90 frame AVC |
| [#55](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/pull/55) | 6500d1ae6e1fb34fef8c61f232c31de69b87bd68 | [46296593767](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46296593767), QA 46296593683 | Linux Chrome AVC offline 15/30/15s repeat 61.137/98.889/55.572s, 450/900/450 frames, 9.26/23.72/9.18MB, repeat downscaled RGB mean delta 0.131/255, peak RSS 2.151GB from 1.343GB, JS heap 79MB, YOLOX 568+258ms, depth 1173+7212ms, preview 36 samples median 16.7ms p95 24.6ms |

RSS is process-tree sampling, may double-count shared pages and excludes reliable total GPU memory. #55 uses small synthetic/public-domain variants and explicit silent AVC, not real SG media, HEVC, saved-project reopen or full editor. Zero external browser requests, origin hits and page errors during offline reference.

## Test environment
- Existing opt-in PoC pages on main: https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/reel-poc/encoding/?reel=true (encoding), /reel-poc/compat/?reel=true (native import), /reel-poc/mixed/?reel=true (mixed+audio), /reel-poc/crop/?reel=true (crop), /reel-poc/depth/?reel=true (depth/motion), /reel-poc/offline/?reel=true (PWA), /reel-poc/instagram/?reel=true (duration/cover). Relative paths use the repository Pages base. Check deployed revision before recording evidence; no new deployment assumed.
- Use the dedicated branch spike/reel-phase0-device-qa (combined exact #52 AAC fix and #57 local benchmark), see [DEVICE_QA_START.md](DEVICE_QA_START.md). This is an evaluation branch, not main. Serve built dist via the included read-only static server, same-origin secure context. No media upload to Codespaces, no #51 decoder. Owner authorized existing main Pages for opt-in Phase 0 acceptance, subject to combined QA. Use the existing root URL with exact ?reel=true, then Reel. No full editor or Phase 1 release.
- #57 adds interactive local file slots and the fixed #55 timeline; Linux UI CI 46297550677 passed 15/30s offline AVC, 50.165/87.996s, 1350 decoded frames, cancel/restart and PNG. Real SG reference, physical hardware and HEVC still open. Benchmark silent only; original audio tested separately in mixed lab.
- Record device model, OS, browser and versions, exact commit, available storage, codec and actual output, not merely capability response. Proposed first reference device: owner's actual Mac Chrome (confirm model/OS); additionally iPhone Safari as primary mobile. User to confirm. No mandatory reference-device decision inferred.

## Manual matrix — all open unless existing evidence explicitly applies
| Device/browser | Native import incl orientation | HEVC / AVC actual output | AAC / sync | Crop / depth / motion | Offline install/export | 15s real reference |
| --- | --- | --- | --- | --- | --- | --- |
| macOS Chrome 157 | JPEG/PNG + AVC partial | HEVC 15/30s passed; AVC integrated open | open | both models passed; visual partial | open | 2.654s HEVC, tested workload passed |
| macOS Safari | open | open | open | open | open | open |
| Windows Chrome | open | VM partial | open | open | open | open |
| Windows Edge | open | VM partial | open | open | open | open |
| Desktop Firefox | open | VM unsupported | open | open | open | open |
| iPhone Safari | blocked: no device | blocked | blocked | blocked | blocked | blocked |
| iPad Safari | blocked: no device confirmed | blocked | blocked | blocked | blocked | blocked |
| Android Chrome 158 | JPEG/PNG + AVC partial | HEVC/AVC 30s browser validation passed, first source failure unresolved | open | both models passed; visual open | open | 30s only (10.321/9.427s) |

### Remaining manual sessions (Mac/Android; iOS deferred)
1. Select original local JPEG/PNG, iPhone HEIC (including orientation, HDR and if available 48MP), ordinary AVC MP4, native iPhone MOV/HEVC with rotation and HDR, 25/30/60fps clips. Use compat lab, inspect actual decoded previews and color/orientation. Record unsupported explicitly, do not rename or silently convert.
2. Encoding lab: native support probe and actual deterministic 15s HEVC export, separately explicit AVC; verify duration 15s, 450 frames, 1080x1920, actual codec and playback. Five-photo baseline is not integrated benchmark. Capture diagnostic JSON locally.
3. Mixed lab on the combined branch (includes #52): photo/video/photo, original sound off by default; enable, trim known clip, verify audio, no audible drift and no audio in photo scenes. Use controlled synthetic/rights-cleared clip for Instagram. Record edit list warning separately from actual playback.
4. Crop and depth labs: portrait, action, group, hall; inspect faces/bodies not unintentionally cropped, group containment/pan, no obvious stretching or invented motion; explicitly test WASM and WebGPU if available. Compare slide/crane/dolly and 2D; measure model init/inference, preview and export. Do not upload private source imagery.
5. Offline lab: provision package, save project with a local photo and optional existing public team result, close/reopen (installed PWA where available), disable connection, run models, change motion, export PNG and MP4, reopen saved project, verify no external transfer. Check storage estimate and targeted delete only on disposable test project. Do not deliberately fill personal device or clear origin storage with real projects. OS eviction remains distinct.
6. Existing graphics generator without flag: check desktop/mobile layout, relevant existing modes, data/logo mapping, PNG and ZIP, no Reel runtime/model fetch on ordinary navigation. Record evidence without changing data.
7. Integrated local reference (reference.html on combined branch): same 12 SG photos + 2 clips, same timing and scenes as #55, 15/30s HEVC and explicit AVC separately, include model times, rendering <=120s for 15s on agreed device, memory/quality, repeat from saved project when supported.

## Instagram — authorized controlled test only
Use rights-cleared content and authorized test account/audience. No automatic posting. Test actual published/playback result, not just upload picker. 1080x1920 standard first.
| Surface | H.265 silent | H.264 silent | H.265 + AAC edit | H.264 + AAC edit |
| --- | --- | --- | --- | --- |
| Reel 15s | open | open | open | open |
| Story 15s | open | open | open | open |
| Reel 30/60/90s | open | open | as appropriate | as appropriate |
| Story 30/60/90s | segment behavior open | segment behavior open | as appropriate | as appropriate |
Check cover and profile/feed crop, organic UI safe zones, color, visible quality after recompression, playback start/end and A/V sync, duration or segmentation. Ads safe zones are only starting masks; alternative formats remain unapproved. No guarantee that AAC edit lists accepted by native playback will be accepted by Instagram. If rejected, test silent profile separately and evaluate compliant muxing alternative before approval.

## Owner decisions still required
- Confirm actual reference device and accessible devices. Missing devices are blocked, not passed.
- HEIC: native-first; independently shipped HEVC WASM not approved. Consider explicit conversion outside generator if native unsupported, or clear decoder distribution/patent rights and bridge/application license. Public branch exposure needs review; no claim of legal clearance. Edo owner approval already documented; confirm intended SG/sponsor/opponent asset and original audio rights, review native codec usage.
- Confirm explicit per-platform fallback policy where HEVC/AVC unavailable. Never silently change codec or quality.
- After external and remaining automated checks, approve Phase 0 or document explicit accepted deviations. Full editor ACC-01/03/04/07/09/10 are not proven by PoCs; track completion in later phases where applicable without silently weakening requirements. No Phase 1 before explicit PLAN-05 decision.

## Per-test record (copy locally)
```
Date / device / OS / browser / version / tested commit:
PoC route / requirement IDs:
Media types / resolution / fps (no filenames or identities):
Codec requested / actual / unsupported:
Video duration / frames / size / render ms / model init+inference ms:
Storage / offline / errors / network:
Visual crop / motion / artifact / color / audio:
Instagram surface / duration / upload / playback / cover / safe zones:
Result: passed / failed / blocked / not tested
Evidence: local sanitized diagnostic or note, no private media
Decision / follow-up:
```


iPhone currently unavailable to owner; iPad availability unconfirmed. Keep physical iOS gates blocked, not failed or passed. Continue Instagram, native audio/import and offline tests on accessible Mac/Android. No implicit requirement waiver. For Instagram start with 15s synthetic silent and AAC sync variants; use controlled audience only; no SG footage required.


## CI-first operating decision (2026-11-29)
Owner has no current capacity for live tests on any device or Instagram. All manual rows remain pending/deferred unless already supported by evidence; no new manual execution requested. Use CI real browser runs and independent validation, distinguish physical device evidence, virtual browser evidence and external acceptance. Defer external Instagram and iOS, no implied scope waiver. Continue technical PoC work; Phase 1 still requires explicit decision.
