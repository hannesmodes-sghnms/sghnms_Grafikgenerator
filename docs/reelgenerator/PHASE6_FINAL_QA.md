# Phase 6 — Final QA & Production Hardening

Owner authorization: 2026-12-01, “Phase 6 des Reel Generators bitte beginnen”.
Baseline: main c05d07ca2c9fbe22be04aafce6346e3553ad8a6d (merged #119).
Authority: PRODUCT_SPECIFICATION.md §§9–12; PHASE6_OPEN_GATES.md; PHASE5_ACCEPTANCE.md.
Status: started, not accepted. The owner has authorized Phase 6, not public release.

## Delivery sequence

| Package | Scope | Gate |
| --- | --- | --- |
| 6A | Actual integrated browser matrix (Firefox and macOS WebKit first; preserve recent Chrome evidence), codec/PNG, reopen, depth diagnosis | Explicit per-capability results; no silent codec or 2D fallback. Browser automation is not physical-device acceptance. |
| 6B | Production-editor stress, 30 local media, 90s/2700 frames, mixed media/audio/effects, cancellation/retry, memory trends and full decode; 15s performance | Measure, identify bottlenecks, optimize only where supported by evidence. Repeat affected tests. |
| 6C | Offline install/update/storage, frozen data and reproducibility, privacy/network and full graphics regressions | Reuse unchanged evidence; test final exact integrated release candidate with all applicable checks. |
| 6D | Real SG production/visual and actual device/Instagram acceptance, licensing and final instructions | Explicit human evidence or documented blocker/scope decision. No flag removal without separate owner release. |

## Baseline acceptance ledger

| ID | Status at start | Evidence / next action |
| --- | --- | --- |
| ACC-01 | Open | Time actual SG workflow, active work separate from rendering. |
| ACC-02 | Partial | #87 16/16 valid exports, 7/16 within 120s on virtual hardware; early Mac/Android PoCs not current production editor. Define and test exact current reference workload on physical device. |
| ACC-03 | Partial | Chrome, Firefox and WebKit CI passed; #120 resolved the WebKit depth timeout. Physical Windows/macOS/iOS/iPadOS/Android and touch tests remain open. |
| ACC-04 | Open | Real SG portrait, action, team, hall, merch, data and sponsor visual review; confirm relative-depth mask/other documented design limitations. |
| ACC-05 | Technical evidence | #122 offline lifecycle and mixed-project export passed; actual installed-device storage eviction/update remain open. |
| ACC-06 | Technical evidence | #122 and #123 zero network traffic and actual diagnostic redaction passed; no new personal/youth data. |
| ACC-07 | Technical evidence | #123 repeated all 24 graphics cases, PNG/ZIP and lazy isolation successfully against existing published read-only data. |
| ACC-08 | Technical evidence / partial | #123 audited built artifact size and standard public CI architecture; no required paid service. Account usage, bandwidth and licensing remain open. |
| ACC-09 | Blocked external | Actual authorized Instagram Reel/Story upload, recompression and cover/safe zones still untested. |
| ACC-10 | Technical evidence | #122 repeated offline mixed project, originals, frozen data and depth unchanged, identical decoded cover; physical repeat remains open. |

## 6A candidate — focused browser matrix

The new workflow exercises the actual root-tab editor on Playwright Firefox/Linux and WebKit/macOS, using only synthetic photos for import/drafts/cover/export and the existing hash-pinned public-domain astronaut for a real local depth diagnostic. Each codec is explicitly selected; a negative native capability with the expected error and no download is recorded as blocked, never as an export pass. Advertised capability followed by a failed export is a failure. Independent ffprobe frame count/dimensions/codec and ffmpeg full decode are required for every successful MP4. Reopened project and original hashes are compared across navigation; PNG dimensions verified. Depth uses the economy tier, validates non-flat data and captures progress or failure, including the previous WebKit model-loading timeout. A machine-readable report is retained even on failure. No private media, no analytics refresh, no production deployment. Browser engines in CI are not Safari on a physical iPhone/iPad or evidence of hardware acceleration.

This first package changes QA and documentation only. Normal change-impact suites may run once for the new workflow. Subsequent expensive diagnostics are targeted to affected code or final acceptance. The initial result is pending; failed or missing applicable CI is not a pass and no automatic merge/release is permitted.

## 6A result — cross-browser baseline

#120 merged as `1960ea548eeb4861a23cd5a1d933e3047c27d00f` after all applicable checks passed. Firefox 142/Linux validated AVC export and local depth; native HEVC was explicitly unsupported and correctly offered AVC only after manual selection. WebKit 26/macOS validated both HEVC and AVC plus the local Depth Anything V2 economy path. The earlier WebKit timeout was removed by using the pinned WASM-only ONNX Runtime for the CPU path rather than loading the JSEP/WebGPU bundle. Physical Safari/iOS/iPadOS and hardware acceleration remain separate acceptance gates.

## 6B candidate — production editor stress

The stress workflow uses the integrated root Reel tab, not a Phase-0 lab. It creates a 30-media local project (24 generated photos, six generated MP4/AAC clips), asks the actual draft engine for 90 seconds, requires exactly 2,700 frames, then enables original audio for all six video scenes plus normal branding and an Edo overlay. It performs an actual AVC export cancellation after measurable progress and restarts the same project to completion.

A passing run requires:
- 30 locally imported media and 90.0 seconds / 2,700 frames through the production timeline;
- six video scenes with original AAC enabled;
- controlled cancellation with no stale downloadable output, followed by a successful restart;
- H.264/AAC MP4 with 1080×1920, 30 FPS, exact 2,700 video frames and full ffmpeg decode;
- project reopen with unchanged original hashes and unchanged frame count;
- periodic process-tree RSS and Chromium heap samples for diagnosis, without treating CI memory as a physical-device limit;
- no non-GET traffic and no unexpected external requests.

### First-run findings and test correction (2026-12-01)

Initial workflow 46598865894 imported 30/30 local fixtures in 2,675 ms, generated drafts in 146 ms, and created 30 scenes with 2,700 frames and six audio-enabled video scenes. The run failed after 240 seconds waiting for the first 60 rendered frames; the old probe did not capture the export status at failure. All five regular CI workflows passed on that head. Missing native AAC capability on Linux is a hypothesis, not a proven cause of the initial timeout.

The revised stress matrix verifies native codec capability on the actual saved audio-enabled project before starting. The WebKit/macOS job strictly requires AAC and must complete the full 90s H.264/AAC export. The Chromium/Linux job runs with native AAC if available; otherwise it verifies the real editor explicitly rejects the unsupported AAC export without a download, then intentionally saves a separate silent test configuration and performs the complete 90s AVC stress. A silent Chromium success is never an AAC pass. The app does not change codec or audio automatically. Both jobs independently require cancellation after actual frame progress, full restart, full decode and project reopen checks. The probe now logs status, progress, memory and any early export failure instead of waiting blindly for a frame threshold.

RSS is the sum of process descendants and may omit separately launched WebKit services or double-count shared pages. Chromium JS heap samples are supplementary. These virtual-runner measurements do not replace physical mobile-memory or hardware-encoder tests. Performance optimization is justified only by measured bottlenecks from these runs and the existing encoder timing diagnostics.

## 6B result — synthetic 90-second production stress passed

PR #121 merged as `4fdae8fb1054da0400c10d38753b4abcc9f73e24` after the complete successful workflow [46608675690](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46608675690) on tested merge ref `d19aa99d0471a72ecc2c3ae304c09682277c48e6`, head `39ec24bab1ffb9a6fd0ed95947fc7f1e3ea5ae76`. Both runs imported 30/30 local media, generated 30 scenes with exactly 2,700 frames, verified cancellation after actual frame progress, restarted, independently decoded the complete video, and reopened the same project with unchanged original hashes. Zero external or non-GET requests and page errors.

| Metric | macOS/WebKit 26 (native AAC) | Linux/Chromium 158 (explicitly silent) |
| --- | ---: | ---: |
| Import | 6.337 s | 3.968 s |
| Draft generation | 0.144 s | 0.094 s |
| Renderer / encoder wall time (renderMs) | 87.243 s | 284.534 s |
| Video submission including encoder/backpressure wait | 81.454 s | 281.519 s |
| Drawing | 3.587 s | 2.171 s |
| Total app export wall time (wallMs) | 89.388 s | 284.638 s |
| MP4 bytes | 37,232,971 | 28,551,033 |
| Native AVC and complete ffmpeg decode | Passed | Passed |
| Native AAC | Passed, six original-audio scenes | Unsupported; explicit application refusal verified before separate silent test |

Encoder submission accounted for approximately 93.4% and 98.9% of render time respectively. These different virtual runner/codec configurations are not a controlled comparison of browser performance. The measurements do not justify rewriting the scene renderer. Chromium process-tree RSS stayed approximately 1.5–1.6 GiB during rendering; sampled JS heap peaked near 91.4 MB. WebKit subprocess RSS is incomplete. No physical mobile memory, real SG media, HEVC stress or physical 15s reference-device performance sign-off is implied. EXP-07/ACC-02 remains open until the defined physical reference run; the first Linux failure is now consistent with the independently confirmed native AAC limitation, not a proven render engine stall.

## 6C candidate — offline production stability, privacy and reproducibility

Reuse the successful unchanged-production evidence from #121:
- [PWA lifecycle run 46608675921](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46608675921): 80 assets / 45,180,942 bytes provisioned, corrupt update rejected, in-flight export protected, update activated and cache repair passed, root shared worker and separate graphics/PoC caches preserved, real offline inference, ZIP import/export and mixed data sources with zero origin requests.
- [QA run 46608675644](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46608675644): 24 graphics cases (six modes × post/story × desktop 1280/mobile 390), two independently validated ZIP exports, entry isolation, existing published read-only dataset (323 regular / 12 inclusion matches), no tracked data changes. Production code did not change in #121 or this test-only candidate. Rerun if relevant dependencies change or for the final candidate.

The existing PWA test is extended, not duplicated, to check ACC-05/06/10 together in one integrated mixed 5-second project: three independently frozen data scenes, one real locally inferred 3D photo scene and one local video scene. The origin is shut down, the browser is offline, and all resources must come from the already provisioned pack. Verify the actual project store, fixed seed/template version, unchanged original and depth SHA-256 hashes, 150 exact frames (including 30 parallax and 30 video), reuse of the frozen depth map without recomputation, two independently decoded AVC files with mean decoded RGB delta <=2/255, identical decoded full-resolution PNG cover pixels, and unchanged snapshots even after a newer normalized results catalog is installed locally and the project is reopened. Exercise the actual shareable diagnostic JSON download and check that synthetic project/title/text/file/ID/hash canaries are absent. Assert zero origin hits, external requests, non-GET requests and page errors through the end of the extended test. This is a technical CI gate, not evidence of physical device installation, Instagram or legal clearance.

No application/runtime/worker or graphics code changes; no new dependencies, paid infrastructure, uploads or data refresh. No public release authorization. New 6C results pending.

## 6C result — offline mixed reproducibility passed

PR #122 merged as `b89789abee94948dd24b8b94f93a42fc48927ac7`. All applicable checks passed on head `3eda24e17eb3bbbdb02ef5f9a9795a16e79127ba`. [PWA run 46624777459](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46624777459) / job 142563567872: 150 frames, three data scenes, 30 parallax frames and 30 video frames; actual offline export twice (11.942 s / 11.791 s), decoded mean RGB delta 0.036924/255 and maximum 4/255, identical decoded cover, original and depth SHA-256 and frozen project unchanged despite newer normalized catalog, no re-inference. User-facing diagnostic redaction passed. Zero origin hits, external/non-GET requests and page errors. The test compares decoded RGB downscaled to 64 × 112 and full-resolution decoded cover, not byte-identical MP4 or proof of visual quality on every device. Root PWA corrupt update, repair and in-flight export protection passed. Physical device acceptance stays open.

## 6D candidate — release packaging, operating costs and manual acceptance

[Physical device and editorial acceptance protocol](PHASE6_DEVICE_ACCEPTANCE.md) defines a proposed Mac/Chrome reference device (owner confirmation and actual test pending), a 15s/450-frame standard workload and the specification's 30s real-media comparison, exact timings, format/codec matrix, local-only evidence, and real Instagram Reel/Story checks. No actual device or Instagram results inferred.

Artifact audit: the Mediabunny corresponding-source NOTICE was present in Pages but omitted from both offline manifests; add it, plus the Depth Anything model card to the PoC manifest. No application logic, models, encoder settings, graphics, release flag or deployment cadence changes. New static audit verifies exact pack hashes, matching worker and HTML versions, published license/notices and source copies, pinned Mediabunny/YOLOX/Depth weights, the allowed WASM binary inventory, absent HEIC WASM, one production PWA and measured total Pages size. This is a technical distribution check, not legal clearance. Packaging changes require fresh applicable regular CI (including extended #122 PWA and graphics isolation). The final technical run is pending.

Operating review (2026-12-01): public repository verified via GitHub API (reported size 128357 KB), standard Linux/macOS GitHub-hosted CI; no new paid API, rendering host, runtime CDN or subscription required. Official [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): site max 1 GB, soft monthly bandwidth 100 GB, deploy timeout 10 min. [Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage): standard hosted runner compute in public repositories free; storage, larger runners, private repositories and Codespaces have separate rules. Actual billing, monthly site bandwidth and deployment metrics not available in this audit. Previous application pack 45,180,942 bytes before the notice change. Audit measures exact new artifact; retain no-refresh builds, short-lived technical reports and selective CI. No claim of unlimited free hosting or blanket approval of commercial/SaaS use. Review intended usage against Pages terms; no paid services introduced.

Legal and scope decisions remain explicit: see LICENSE_INVENTORY.md and PHASE3_ACCEPTANCE_GATE.md. No HEIC WASM in Pages. Existing public evaluation-branch distribution question, native codec patents, model provenance and sponsor/media rights remain unresolved; no legal clearance inferred. No public release authorization.

## 6D result — release artifact technical hardening passed

PR #123 merged as `11d64482fc5dfbddd159dc238c34454e8f2f5580`. All six applicable workflows passed on head `2e7dee710d1c0f2f225f1c85c6aa30fbf208aff3`, tested merge ref `2a977566f29c492b094475506915eab451a93d7c`.

| Evidence | Run |
| --- | --- |
| Release artifact audit | [46625938007](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625938007) |
| Fast QA and all 24 graphics cases | [46625937896](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625937896) |
| Application | [46625937937](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625937937) |
| Offline lifecycle and mixed reproducibility | [46625937916](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625937916) |
| Original audio and trim | [46625937942](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625937942) |
| Storage | [46625937331](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46625937331) |

Exact built test artifact: 244 files, 116,916,257 bytes; largest file Depth Anything weights 27,258,801 bytes; application pack 81 assets / 45,181,407 bytes; experimental PoC pack 56 assets / 65,844,786 bytes. Pack hashes and HTML/worker consistency passed; all 13 required notices present; three pinned dependencies verified; allowed model and WASM inventory only, no HEIC WASM, one production PWA, WASM-only application pack. The full site size is about 11.7% of the 1 GB site limit. These measurements describe the no-refresh CI artifact, not measured production bandwidth or the size of future live data. The audit explicitly reports legalClearance=false.

Fresh graphics regression: all 24 cases passed using read-only published data (323 regular / 12 inclusion matches, generated 2026-12-01T10:21:26.812Z). The packaging change preserved the full offline lifecycle and mixed-project gate: 150 frames, 30 parallax, 30 video, three frozen data scenes, 12.025s / 12.003s render, mean decoded downscaled RGB delta 0.039272/255, maximum 4/255, exact decoded PNG cover, original/depth hashes unchanged, no re-inference, newer catalog isolated, shareable diagnostic redacted, zero origin hits/external or non-GET traffic/page errors.

## Technical handover — human acceptance required

The automated Phase 6A–D hardening packages are merged. Overall Phase 6 and product release remain **not accepted**. No release flag or public availability change authorized. Do not equate headless browser engines with actual devices. Do not mark the 15s physical performance target, real SG workflow, Instagram or rights as passed based on CI.

Remaining gate decisions and tests:
- ACC-01/02: real SG workflow active time and proposed Mac/Chrome reference device; actual 450-frame standard workload (warm render <=120s), separate model and export time; Android/iOS device data as available.
- ACC-03/04/05/10: physical format/codec/audio, touch, real media visual quality, installed PWA/offline/update and project reopen; actual OS eviction may remain unobserved, originals kept separately. The physical-device run sheet records results per device, not blanket compatibility.
- ACC-06/07: latest integrated CI evidence passed, repeat only if changes affect scope or at actual release gate.
- ACC-08: no required paid infrastructure; actual account usage/Pages bandwidth and remaining rights/terms review required.
- ACC-09: authorized actual Instagram Reel and Story processing, real overlay/safe-zone/cover/audio checks. No external upload performed.
- Explicit decisions: native HEIC limitation, unresolved public decoder evaluation-branch distribution and native codec/model/asset rights, DATA-10, depth-based rather than semantic masks and bounded editor history/regeneration; see [open gates](PHASE6_OPEN_GATES.md) and [device acceptance](PHASE6_DEVICE_ACCEPTANCE.md). Do not silently relax the specification.

The existing full integrated 15s virtual benchmark remains available for the eventual final release gate or material rendering changes; a repeat on unchanged software cannot replace the physical-device target. Its last full matrix is historical; #121 and #123 supply current stress and mixed-project evidence. Do not dispatch expensive repeat matrices merely to defer a human decision. Verify the actual Pages deployment commit before recording physical tests. Do not trigger a non-main production deploy. Final release requires the owner's express approval after the open gates are resolved or explicitly accepted as limitations.

## Unresolved scope / rights

DATA-10 remains blocked by missing individual-statistics clearance/access model. No youth detail collection or new public player data. Derby and historical leader-win stories remain bounded by missing explicit source/definition. Retain the Phase 3 history/regeneration and depth-mask limitations documented in PHASE3_ACCEPTANCE_GATE.md; review them as functional acceptance, not solely device QA. Native HEIC only; no WASM HEIC shipping without distribution clearance. Edo owner clearance retained; remaining asset/model/codec distribution questions in LICENSE_INVENTORY.md. No paid infrastructure, generative video, music upload/library or external media processing. Keep graphics default, one PWA and exact ?reel=true until explicit public release.

## Evidence protocol

Record exact commit, browser/version, device/OS and environment, codec/profile, resolution/fps/frame count, active time and render time separately, preparation and validation, failures and limitations. CI status and compatibility status are different: unsupported is blocked, failure is failed, no observation is unverified. Only technical reports without private media/filenames/text/individual data in CI; actual SG media stays on the owner's device. Reuse earlier runs only where dependencies and scope are unchanged. Link exact final candidate checks and all physical/Instagram reports before final release decision.
