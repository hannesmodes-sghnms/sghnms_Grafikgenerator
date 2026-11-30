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


## 5C candidate — suitability, duration and confirmed 2D fallback

DEPTH-03/05/08: the scene editor can explicitly run a **local 3D suitability check** for any active single-photo scene. The action may calculate/store that photo's existing relative-depth artifact, but it does not change scene motion, duration or project metadata. No semantic model, person identity, object class or network service is used.

The deterministic heuristic uses robust depth percentiles only:
- `P90-P10 < 24` or `P75-P25 < 6`: unsuitable;
- otherwise `P90-P10 < 48` or `P75-P25 < 12`: cautious;
- otherwise: good candidate.

These are conservative technical thresholds for relative depth variation, not a content judgement. An extreme-outlier map with a flat core remains unsuitable.

A duration recommendation is shown only after the editor itself has selected a 3D direction. It is deterministic by motion family, maximum camera/depth strength and suitability, rounded to 15-frame increments and clamped to 90–210 frames. Clicking “Empfohlene Dauer übernehmen” changes only the unsaved editor field.

If WebGL2 is unavailable or the photo is technically unsuitable (including the existing >3:1 aspect-ratio gate), the editor offers a deterministic 2D alternative. Landscape photos get a conservative pan; portrait/square photos a conservative zoom. The editor must confirm the choice in a dialog, and even then only the unsaved fields change. “Szeneneinstellungen speichern” remains the sole scene mutation.

The new pure guidance module is part of the one shared offline application pack. Tests cover percentile robustness, outliers, bounded duration, deterministic 2D choice, device-unavailable browser path, confirmation, unchanged stored project during guidance, reuse of the frozen depth artifact and no model reinference. CI pending.


## 5D candidate — device-dependent frozen depth quality

DEPTH-07 uses three local profiles:
- **sparsam / economy:** depth artifact max side 384 px, depth-model target 322 px;
- **ausgewogen / balanced:** max side 512 px, model target 420 px;
- **hoch / high:** max side 768 px, model target 518 px.

Selection uses only local coarse device capabilities: `navigator.deviceMemory` when available, `hardwareConcurrency`, and WebGL2 max texture size. Any clearly constrained metric selects economy. High is selected only when memory ≥ 8 GiB, concurrency ≥ 8 and max texture ≥ 8192 are all available; otherwise the conservative default is balanced. No capability data leaves the device or is stored as user tracking.

New depth artifacts freeze their selected quality. Validation derives expected dimensions from that frozen quality. Legacy artifacts without a quality field are explicitly interpreted and validated as the previous high/768 contract. **Current device quality never invalidates an existing artifact.** Camera changes, editor reopen and moving a project to a different-capability browser therefore reuse the exact stored depth bytes unless the artifact is genuinely missing/corrupt.

The worker still uses the same pinned local Depth Anything V2 model/runtime; only the aspect-preserving model input target changes in 14-pixel patch multiples. Existing PoC callers that omit a target retain 518/high semantics. The editor's depth report and 3D guidance expose the frozen quality label.

Tests cover deterministic profile selection, monotonic artifact/model dimensions, invalid quality, real legacy-high validation, rejection of a low-resolution artifact masquerading as legacy high, and the actual application model path using the capability-selected profile. CI pending.


## Phase 5 integrated matrix result

The dedicated real-model quality matrix passed on workflow run `46522448588`: economy 322 → 384×384 in 3,074 ms; balanced 420 → 512×512 in 3,657 ms; high 518 → 512×512 in 5,975 ms. All outputs were non-flat, independently hashed, rated technically suitable by the same robust depth heuristic, with zero external browser requests and zero page errors.

This supplies the missing automated evidence for DEPTH-07 across all three configured quality tiers. The technical Phase-5 closeout remains conditioned on the exact final acceptance PR head passing all applicable CI. Physical devices, real SG motif visual acceptance and Instagram remain Phase 6/final acceptance.
