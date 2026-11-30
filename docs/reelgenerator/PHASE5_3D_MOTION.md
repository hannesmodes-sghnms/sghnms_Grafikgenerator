# Phase 5 — 3D Motion Erweiterungen

Owner authorization: 2026-11-30, “Ok, Start Phase 5”.

Scope is PRODUCT_SPECIFICATION Block 7 and Roadmap Phase 5 only. Existing graphics remain default; Reel stays exact-`?reel=true`; no Phase 6/public release; no external media processing or generative reconstruction.

## Baseline at start

| ID | Start status | Evidence / remaining work |
| --- | --- | --- |
| DEPTH-01 | Supported in bounded scope | Any supported still image can be used; real motif quality remains editorial/device acceptance. |
| DEPTH-02 | Partial | Real local depth renderer has slide, crane and legacy dolly. Missing light orbit, explicit dolly in/out and combined spatial motion. |
| DEPTH-03 | Open | No automatic suitability recommendation for 3D. Manual activation already required. |
| DEPTH-04 | Partial | Focus X/Y, direction and overall intensity are editable. Independent depth effect vs. camera radius correction not yet modeled. |
| DEPTH-05 | Partial | Template defaults provide durations, but no scene-specific 3D duration recommendation. |
| DEPTH-06 | Partial/verified foundation | Renderer clamps source coordinates, uses conservative overscan and does not reconstruct hidden pixels; further bounded controls belong in Phase 5. |
| DEPTH-07 | Open | Playback preview adapts resolution, but depth inference quality itself is currently fixed. |
| DEPTH-08 | Partial | Clear error/hint tells editor to choose 2D manually; no explicit suitability-driven alternative action yet. |
| DEPTH-09 | Verified | Model lazy-loads on deliberate depth use and belongs to the offline pack. |
| DEPTH-10 | Verified | Frozen per-project depth artifacts reused across camera changes; no reinference. |
| DEPTH-11 | Verified | Optional depth-map view exists in scene editor and is browser-tested. |

## Work packages

1. **5A Camera motions — DEPTH-02.** Extend the existing parallax contract with light orbit, explicit Dolly In, Dolly Out and a conservative combined movement. Existing `slide`, `crane`, `dolly` remain valid and unchanged. New modes are manual-only in 5A; templates/regeneration do not silently adopt them.
2. **5B Spatial corrections — DEPTH-04/06.** Separate camera radius and relative depth effect where this can remain backward-compatible; preserve focus/direction, clamp authenticity-first bounds.
3. **5C Suitability and duration — DEPTH-03/05/08.** Local deterministic suitability signals and duration recommendations; user must explicitly activate 3D or confirm 2D alternative. No semantic identification and no external API.
4. **5D Device-dependent depth quality — DEPTH-07.** Define reproducible quality tiers from actual device/browser capability, freeze the selected artifact, retain existing artifacts, and verify offline/storage migration.
5. **Phase 5 integrated acceptance.** Requirement traceability, WebGL/export/offline regression and live opt-in checks. Physical devices/Instagram remain Phase 6/final acceptance, not falsely marked passed.

## Package 5A invariants

- No schema-version bump: only additive allowed direction enum values.
- No change to existing template recipes in this package.
- Legacy `dolly` keeps its exact existing motion curve.
- Orbit/combined movement stays bounded and returns to a safe crop position; no invented background.
- Depth disabled reference render keeps only base camera crop/zoom and removes differential depth movement.
- Actual WebGL differential output plus AVC export must be tested before merge.


## 5A candidate implementation

Additive parallax directions: `dolly-in`, `dolly-out`, `orbit-clockwise`, `orbit-counterclockwise`, `combined`. Existing `slide`, `crane` and legacy `dolly` formulas are locked by unit tests. New orbit is a deliberately small two-axis path; combined movement layers bounded lateral/vertical displacement with a smaller dolly pulse. No hidden-pixel reconstruction, template default change or automatic recommendation is introduced.

The editor exposes all new directions only for single still images. Project normalization accepts them without schema-version change. The existing real-depth browser probe is expanded to compare depth-enabled vs flat reference output for every old and new direction, save a `combined` scene, reopen it, display the unchanged frozen depth map and complete an AVC export/decode. CI pending.


## 5B candidate — spatial corrections

DEPTH-04/06: scene `motion.intensity` remains the camera movement/radius control. Parallax scenes may additionally store `motion.depthIntensity` for relative near/far displacement. Missing `depthIntensity` resolves to the existing intensity value, so every legacy project renders with the old one-control semantics; an explicit value equal to intensity is normalized away. Non-parallax scenes reject the new field. No schema-version bump.

The scene editor shows the second control only for 3D motion. Focus X/Y and direction remain separately editable. Global project motion intensity scales both values consistently. The renderer reserves crop headroom from the larger active radius/depth value and still clamps all texture sampling; no hidden-pixel reconstruction. Changing these controls reuses the frozen depth artifact and never triggers inference.

Tests cover legacy normalization, distinct persistence/editing, old edit-call preservation, pure camera-vs-depth math, actual WebGL pixel difference at identical radius with 25% vs 80% depth, browser save/reload fields, unchanged frozen depth, and full AVC decode. CI pending.
