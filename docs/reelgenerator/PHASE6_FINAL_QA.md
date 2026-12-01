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
| ACC-03 | Partial | Chrome CI and responsive checks; #86 WebKit depth timeout unresolved; real Windows Chrome/Edge, desktop Firefox, macOS Safari/Chrome, iOS/iPadOS Safari and Android Chrome matrix remains open. |
| ACC-04 | Open | Real SG portrait, action, team, hall, merch, data and sponsor visual review; confirm relative-depth mask/other documented design limitations. |
| ACC-05 | Partial | Phase 5 integrated offline tests had zero origin requests; real installed-device storage eviction/update and final repeat remain open. |
| ACC-06 | Partial | Prior local-only network evidence; final integrated privacy review, no new personal/youth data. |
| ACC-07 | Partial | Existing graphics guard and prior all-mode tests; final full regression against unchanged published data, no backend refresh. |
| ACC-08 | Partial | No paid service in architecture; final dependency/hosting/Actions limits review. |
| ACC-09 | Blocked external | Actual authorized Instagram Reel/Story upload, recompression and cover/safe zones still untested. |
| ACC-10 | Partial | Reopen, frozen depth/data and earlier repeat benchmarks passed in scope; final mixed-project reproducibility pending. |

## 6A candidate — focused browser matrix

The new workflow exercises the actual root-tab editor on Playwright Firefox/Linux and WebKit/macOS, using only synthetic photos for import/drafts/cover/export and the existing hash-pinned public-domain astronaut for a real local depth diagnostic. Each codec is explicitly selected; a negative native capability with the expected error and no download is recorded as blocked, never as an export pass. Advertised capability followed by a failed export is a failure. Independent ffprobe frame count/dimensions/codec and ffmpeg full decode are required for every successful MP4. Reopened project and original hashes are compared across navigation; PNG dimensions verified. Depth uses the economy tier, validates non-flat data and captures progress or failure, including the previous WebKit model-loading timeout. A machine-readable report is retained even on failure. No private media, no analytics refresh, no production deployment. Browser engines in CI are not Safari on a physical iPhone/iPad or evidence of hardware acceleration.

This first package changes QA and documentation only. Normal change-impact suites may run once for the new workflow. Subsequent expensive diagnostics are targeted to affected code or final acceptance. The initial result is pending; failed or missing applicable CI is not a pass and no automatic merge/release is permitted.

## Unresolved scope / rights

DATA-10 remains blocked by missing individual-statistics clearance/access model. No youth detail collection or new public player data. Derby and historical leader-win stories remain bounded by missing explicit source/definition. Retain the Phase 3 history/regeneration and depth-mask limitations documented in PHASE3_ACCEPTANCE_GATE.md; review them as functional acceptance, not solely device QA. Native HEIC only; no WASM HEIC shipping without distribution clearance. Edo owner clearance retained; remaining asset/model/codec distribution questions in LICENSE_INVENTORY.md. No paid infrastructure, generative video, music upload/library or external media processing. Keep graphics default, one PWA and exact ?reel=true until explicit public release.

## Evidence protocol

Record exact commit, browser/version, device/OS and environment, codec/profile, resolution/fps/frame count, active time and render time separately, preparation and validation, failures and limitations. CI status and compatibility status are different: unsupported is blocked, failure is failed, no observation is unverified. Only technical reports without private media/filenames/text/individual data in CI; actual SG media stays on the owner's device. Reuse earlier runs only where dependencies and scope are unchanged. Link exact final candidate checks and all physical/Instagram reports before final release decision.
