# Phase 2 MVP requirement audit — 2026-11-30

Baseline main 9b760ab4e2978ae8f08920dd2335358fb4f756d0; updated after #85 and #86. Source: [PRODUCT_SPECIFICATION.md](PRODUCT_SPECIFICATION.md), sections 1–12, and explicit roadmap/owner authorization in [PHASE2_MVP.md](PHASE2_MVP.md). All 156 specification IDs mapped exactly once. This is a conservative desk audit of implementation, existing CI evidence and roadmap, not a fresh execution of every test. Phase assignment for detailed requirements not explicitly allocated by the specification is a proposed work allocation, not an owner-approved scope change.

Status: **implemented** = core function present and prior evidence, not complete physical acceptance; **technical** = automated/architectural evidence, not all release conditions; **partial** = remaining behavior or verification; **deferred** = later roadmap, not delivered; **open** = not verified; **failed** = measured target missed. Counts: implemented 64; open 11; technical 17; partial 36; deferred 26; failed 2. No unconditional MVP/public release or new phase authorization.

| Requirement IDs | Status | Phase / allocation | Evidence / remaining work |
|---|---|---|---|
| PROD-01, PROD-04, PROD-05, PROD-07 | implemented | Phase 2 | Single local editor, draft/adopt, optional branding, original input; no generative action. |
| PROD-02, PROD-03 | open | Phase 2 acceptance | Cadence and active 2–5 min workflow not measured with real SG production. |
| PROD-06 | technical | Phase 2/6 | Local processing/Pages; no mandatory paid API; monitor Actions quota. |
| FLOW-01 | implemented | Phase 2 | Template-first or independent media-first entry #85; actual browser and offline evidence. |
| FLOW-02 | partial | Phase 4 | Photo/video supported; production statistics deferred, PoC not integrated. |
| FLOW-03, FLOW-06, FLOW-07, FLOW-08 | implemented | Phase 2 | Drafts, recommended duration, saved projects, MP4/PNG; #72, #78–79. |
| FLOW-04 | implemented | Phase 2 | Import order preserved; pre-draft media ordering and scene reorder, #85 browser/offline. |
| FLOW-05 | partial | Phase 3 | Protected motion/transition regeneration #81; full draft/scene reconstruction still open. |
| FLOW-09 | open | Phase 2/6 | Responsive desktop/mobile-width CI only; real device functional coverage outstanding. |
| FLOW-10 | partial | Phase 6 | 9:16 Full HD; longer/custom formats after compatibility approval. |
| MEDIA-01 | implemented | Phase 2 | ZIP, file picker, drop, file-backed clipboard #79; physical clipboard compatibility open. |
| MEDIA-02, MEDIA-03 | partial | Phase 2/6 | Native supported decoding only; HEIC/HEIF and MOV codec/HDR/orientation physical matrix incomplete; no WASM HEIC distribution. |
| MEDIA-04 | open | Phase 6 | 30-media workload not verified in actual MVP; PoC not equivalent. |
| MEDIA-05 | implemented | Phase 2 | Local person Smart Crop #74; conservative contain and manual focus; real action/group quality pending. |
| MEDIA-06, MEDIA-07, MEDIA-08, MEDIA-09, MEDIA-10, MEDIA-12, MEDIA-13 | implemented | Phase 2 | Layout, blur, corrections #80, trims/audio #77, repeated media, project storage, pan #75. |
| MEDIA-11 | partial | Phase 3 | Project team and scene text; per-medium assignment/caption model absent. |
| TPL-01, TPL-02, TPL-04, TPL-06 | implemented | Phase 2 | Four real templates, integrated benchmark #83; WebKit depth compatibility open. |
| TPL-03, TPL-07 | deferred | Phase 3 | Editorial and Product Showcase. |
| TPL-05 | deferred | Phase 4 | Data Motion. |
| MOT-01, MOT-02, MOT-03, MOT-04, MOT-05, MOT-08 | implemented | Phase 2 | Real pan/zoom, depth, rotation, split and motion curves; #75–76. |
| MOT-06, MOT-07 | deferred | Phase 3 | Masks, extraction and motion blur. |
| TRN-01, TRN-02, TRN-03, TRN-04, TRN-05 | implemented | Phase 2 | Five transitions; automatic generation limited to photo boundaries. |
| TRN-06 | deferred | Phase 3 | Motion-blur transition. |
| DESIGN-01 | partial | Phase 3 | SG logo, fixed colors, team, Edo/Bebas; sponsor/opponent logos, claim and broader controls open. |
| DESIGN-02, DESIGN-06 | deferred | Phase 3 | Optional intro/outro and local custom presets. |
| DESIGN-03, DESIGN-07, DESIGN-08, DESIGN-09 | implemented | Phase 2 | Text animations, independent cover, global/per-scene motion, Edo white/black #78. |
| DESIGN-04, DESIGN-05 | partial | Phase 2/3 | Core scene editing and template variations proven; advanced settings and editorial visual quality not accepted. |
| EDIT-01, EDIT-02, EDIT-04, EDIT-06 | implemented | Phase 2 | Scene-based list, drag/reorder/duplicate/replace/lock/toggle, fixed timing, three previews #72–73. |
| EDIT-03 | partial | Phase 3 | Core controls implemented; free positioning/sizing of all elements not complete. |
| EDIT-05 | implemented | Phase 2 | Whole reel, actual scene range including transition, opt-in latest-frame Full HD scrub #85; physical touch latency open. |
| EDIT-07, EDIT-09 | deferred | Phase 3 | Full history/Undo/Redo and multi-edit. |
| EDIT-08 | partial | Phase 3 | Manual/locked fields protected in implemented regeneration; full regeneration deferred. |
| EDIT-10 | open | Phase 2/6 | Physical touch-equivalent workflow unverified. |
| DATA-01, DATA-02, DATA-03, DATA-04, DATA-05, DATA-06, DATA-07, DATA-08, DATA-09, DATA-10, DATA-11, DATA-12, DATA-13 | deferred | Phase 4 | Production data module, approval and story engine; PoC evidence only; no youth-data publication authorization. |
| DEPTH-01 | open | Phase 2/5 | Real SG portrait/action/team/hall/product visual validation open. |
| DEPTH-02, DEPTH-04 | partial | Phase 5 | Slide/crane/dolly, focus and intensity; orbit, combinations, separate radius and complete corrections open. |
| DEPTH-03 | partial | Phase 5 | Explicit template/draft choice, local inference; automatic suitability recommendation not complete. |
| DEPTH-05, DEPTH-06, DEPTH-09, DEPTH-10, DEPTH-11 | implemented | Phase 2 | Duration, bounded camera, lazy offline model, stored/visible depth #76; real authenticity review remains open. |
| DEPTH-07, DEPTH-08 | partial | Phase 5 | Playback adaptive; inference quality fixed, explicit error/manual 2D choice, no automatic fallback or complete suggestion UX. |
| AUDIO-01, AUDIO-02, AUDIO-03, AUDIO-08 | implemented | Phase 2 | No music, standalone audio import or beat/license management. |
| AUDIO-04, AUDIO-06 | implemented | Phase 2 | Muted default, explicit native AAC, editable fades; unsupported codec fails closed. |
| AUDIO-05 | partial | Phase 3 | Per-scene volume, no mixer or ducking yet. |
| AUDIO-07 | deferred | Phase 3 | Optional licensed manual sound effects; no upload. |
| EXP-01, EXP-03, EXP-05, EXP-08, EXP-10, EXP-11, EXP-12, EXP-13, EXP-15 | implemented | Phase 2 | Full HD/30 FPS, profiles, adaptive playback, progress/cancel, cover/guide, names, bundle; mobile share optional and unverified. |
| EXP-02 | deferred | Phase 6 | Custom format after Instagram checks. |
| EXP-04, EXP-09 | partial | Phase 2/6 | Preflight before depth/audio, explicit supported alternate guidance and manual confirmation #86; unsupported platforms still open. |
| EXP-06 | partial | Phase 6 | 90s schema cap, actual MVP 90s stress test outstanding. |
| EXP-07 | failed | Phase 2/6 | 7/16 within 120s on current #87 CI; physical reference device gate open; see ACC-02. |
| EXP-14 | partial | Phase 2/6 | Track/timestamp checks, full CI decode, text/safe-zone/source warnings; missing media handling and device QA further verify. |
| OPS-01, OPS-02, OPS-03, OPS-06, OPS-07, OPS-10 | technical | Phase 1/2 | Same root tab/PWA, flag isolation, scoped storage/cache, offline/update CI; physical install/eviction open. |
| OPS-04 | partial | Phase 2/6 | Pinned local assets, pack checks; license decisions/size review remain release gates. |
| OPS-05 | deferred | Phase 4 | Backend exports only in PoC; production Data to Reel deferred. |
| OPS-08 | partial | Phase 2/6 | Unit/browser/graphics/PWA/export CI; full current physical/browser matrix open. |
| OPS-09 | implemented | Phase 2 | Local status and downloadable allowlisted export diagnostic #86; no identifiers/media/free text; broader runtime diagnostics may extend in Phase 6. |
| OPS-11 | partial | Phase 2/6 | Architecture/ADR/agent/template docs; MVP user guide candidate in this PR, full-product documentation remains open. |
| OPS-12 | partial | Phase 6 | Public Pages route, local media/no login; feature remains opt-in pending release. |
| PLAN-01, PLAN-02, PLAN-04, PLAN-05, PLAN-07 | technical | Phase 0–2 | Four templates, Edo, prior conditional gates, agreed autonomous PR workflow, spec committed; no Phase 3 approval. |
| PLAN-03, PLAN-06 | partial | Phase 2/6 | Green CI squash merges; final public release/remaining manual gates not passed. |
| PLAN-08 | partial | Phase 2/6 | Public-domain/synthetic CI media; real SG visual review not done. |
| ACC-01 | open | Phase 2/6 | Active production time not measured. |
| ACC-02 | failed | Phase 2/6 | 7/16 within target on #87; actual MVP reference device not measured. |
| ACC-03 | open | Phase 2/6 | Real desktop/mobile matrix incomplete; WebKit inference timeout confirmed. |
| ACC-04 | open | Phase 2/6 | Real SG visual review outstanding. |
| ACC-05, ACC-06, ACC-07 | technical | Phase 2/6 | Automated offline actual model/export/reopen, no external requests, graphics regression; physical acceptance remains open. |
| ACC-08 | technical | Phase 2/6 | No additional required paid services; GitHub limits remain operational constraint. |
| ACC-09 | open | Phase 6 | No real Instagram Reel/Story upload or recompression evidence. |
| ACC-10 | technical | Phase 2/4 | 16 validated exports; repeat decoded samples/PNG, originals and frozen depth; production data frozen snapshots deferred. |
| POC-01, POC-02, POC-03, POC-04, POC-05, POC-07, POC-08, POC-09 | partial | Phase 0/6 | Prior conditional acceptance, see PHASE0_ACCEPTANCE and LICENSE_INVENTORY; do not reinterpret as full gate passed. |
| POC-06 | open | Phase 0/6 | Actual Instagram upload outstanding. |

## Benchmark closure (not performance acceptance)

#83 prior run 46397768772 validated 14 exports. Targeted retry 46402146036 job 141791106670 verified unchanged production/fixture inputs and both remaining Cinematic HEVC outputs, 450 frames each, 322 parallax/128 video, 24 transition frames, AAC, independent full decode, identical sampled decoded RGB and cover SHA256, preserved originals/depth, no reinference or external requests. Render 225511/214959 ms, 8878688 bytes each, depth preparation 75998 ms. Chrome 151.0.7922.174, darwin x64, virtual i7-8700B 4 cores, ANGLE SwiftShader software graphics. Six applicable suites green. All 16 exports across two runs are validated; only 3 met 120 seconds. No physical reference device comparison, no matched visual quality codec comparison. WebKit 26.0 actual model inference timed out after 120023 ms in diagnostic 141776059463. No silent fallback.

## Previously identified Phase 2 work (historical list)

1. Close core workflow gaps FLOW-01/04 and EDIT-05: explicit media-first entry, pre-draft media ordering, scene playback and responsive scrub, with protected existing projects and no advanced-editor scope creep.
2. Performance diagnostics: separate renderer draw, encoder backpressure/finalize and scene preparation costs; compare browser-default GPU vs forced software only if available, retain exact output and independent verification. Record the 120s misses; do not optimize by reducing export resolution, FPS, bitrate or replacing depth. Investigate WebKit timeout separately; no unsupported-platform claim.
3. Improve explicit unsupported-codec guidance and local diagnostic export (EXP-04/09, OPS-09), review existing README and user instructions.
4. Conditional technical phase gate: present remaining real-device, Instagram, visual, legal and performance limitations for owner decision. CI-first owner instruction means no demand for immediate manual device runs. No Phase 3 before explicit approval. Keep ?reel=true and graphics default unchanged.

Later phase items are deliberately mapped, not started. Full product acceptance remains distinct from conditional MVP technical readiness.

## Current gate candidate after #85/#86

FLOW-01/04 and EDIT-05 implemented with actual offline evidence. #86 (109/109) adds early native capability checks, privacy-preserving downloadable diagnostics and measured render/encode wall timings; no proof of speedup yet. WebKit 26.0 diagnostic on 46407138663 reports timeout at 120403 ms during model/runtime load; no network failures/external requests. No compatibility pass. Current PR reruns all eight codec/template combinations on the unchanged fixture and production code baseline 9b760ab4e2978ae8f08920dd2335358fb4f756d0, with fresh artifact aggregation. The original 3/16 performance result remains historical until the new run is verified. Full physical platform, legal, real visual and Instagram gates remain open. No unconditional acceptance or Phase 3 authorization.

#87 fresh full matrix 46408055351: 16/16 integrity, 7200 frames, 7/16 within 120s. See MVP_ACCEPTANCE_GATE.md for actual evidence. Current runtime unchanged by selective CI policy; retain prior applicable results. Conditional owner decision and all actual manual gates remain open.
