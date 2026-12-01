# Phase 6 – deferred and unresolved acceptance gates

Owner decision 2026-11-30: Phase 2 conditionally accepted, Phase 3 authorized. This list preserves obligations, not passes. Update after every relevant change. No automatic public release.

| IDs | Remaining gate / evidence required |
|---|---|
| PROD-02/03, ACC-01 | Measure active production time 2–5 min and cadence with actual SG projects; separate rendering from active work. |
| EXP-07, ACC-02 | 15s Full HD 30 FPS standard on proposed physical Mac/Chrome reference device, exact 450-frame workload in PHASE6_DEVICE_ACCEPTANCE.md, owner confirmation and measurement pending; target ≤120 s, separate model preparation; #87 7/16 within target on virtual Intel SwiftShader; no real GPU conclusion. Assess encoder/backpressure and actual hardware before tuning. |
| FLOW-09, EDIT-10, ACC-03, OPS-08 | Real desktop, tablet and phone, touch, browser/OS matrix, native codecs/audio and storage; WebKit 26.0 depth timeout resolved in #120 (pinned WASM-only CPU runtime); Firefox AVC and WebKit AVC/HEVC passed the CI matrix. Physical-device checks remain open. |
| DEPTH-01, DESIGN-05, ACC-04, PLAN-08 | Real SG photos/action/team/hall/product visual quality, Smart Crop and 3D artifacts, motion, typography, template differentiation. |
| MEDIA-02/03/04, EXP-06 | Native HEIC/HEIF orientation/HDR and MOV formats, real 30-media workload and physical mobile memory. Synthetic integrated 30-media/90s AVC stress passed in #121, including native AAC on WebKit and explicitly silent Chromium after AAC refusal. No HEIC WASM shipment pending rights. |
| ACC-05, OPS-01/03/04/06/07/10 | Actual physical offline installation, persistence/eviction, reopen and update lifecycle, package size and license review. CI evidence retained. |
| ACC-06/07/08 | Final privacy/local-only and cost/hosting review; #121 all 24 graphics cases and root isolation passed. Reuse unchanged evidence until relevant change/final candidate. #122 extended mixed offline reproduction and diagnostic redaction passed, zero network traffic. 6D packaging/notice audit and updated regressions pending. |
| FLOW-10, EXP-02/04/09/14, ACC-09, POC-06 | Real Instagram Reel/Story upload and recompression, codec/audio, cover, safe zones and native sharing. Custom sizes/longer formats only after compatibility decision. |
| ACC-10 | Final reproducibility of integrated editor/data/depth/export; #122 mixed project passed offline reopen/repeat after changing the local normalized catalog, unchanged original/depth hashes and exact decoded cover; mean decoded RGB delta 0.036924/255. Physical repeat remains open. Fresh matrix only for changed dependencies or final release. |
| POC-07, OPS-04, OPS-12, PLAN-03/06 | License inventory, patent/model/HEIC distribution questions, release authorization; Edo rights confirmed by owner. |
| OPS-11 | Updated user guide and README; PHASE6_DEVICE_ACCEPTANCE.md documents the proposed actual-device/Instagram run sheet. Physical results and final approval pending. |

Phase 0/1/2 conditional acceptance is not actual device/legal/Instagram clearance. Further Phase 3–5 scope completion is tracked separately in the requirement audit. Keep exact `?reel=true` and graphics default unchanged. Private media stay local, no uploads to CI.

Phase 3 package 2 candidate: real SG portrait/merch compositions, reveal/ellipse edges, motion trails, title-card legibility and performance with new effects require physical visual acceptance (ACC-02/04). Geometric reveal is not subject segmentation; automatic subject extraction remains a separate unresolved functional requirement MOT-06, not a passed acceptance gate.

Phase 3 remaining scope candidate: assess automatic relative-depth foreground masks against real group/action/merch photos, edge quality, misleading near objects, rejection behavior and device cost (MOT-06, ACC-04). Not semantic segmentation. Confirm rights for actual local sponsor/opponent logos, adequate logo resolution/legibility and user-controlled deletion (DESIGN-01, POC-07). No rights inferred from file selection. No release authorization.
