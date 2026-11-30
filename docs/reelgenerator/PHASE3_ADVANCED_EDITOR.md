# Phase 3 – Advanced Editor & Creative Reel

Explicit owner authorization 2026-11-30, base d9e8c7d955d1c91a5bf2e12c3faf716c6fb6c5a6. Phase 2 conditionally accepted; [Phase 6 open gates](PHASE6_OPEN_GATES.md). Phase 4 and public release not authorized.

## Grouped packages
1. Advanced editor (EDIT-03/07/09): local persistent metadata history, undo/redo/jump, atomic batch duration/motion/transition/photo changes, direct text positioning and size control, cover horizontal position.
2. Creative reel (TPL-03/07, MOT-06/07, TRN-06, DESIGN-02/05): Editorial and Product Showcase, masks/extraction where feasible with local assets, motion blur, optional intro/outro; protect existing template recipes and projects.
3. Production comfort (DESIGN-01/06, AUDIO-05/07, MEDIA-11, EDIT-08): local presets, expanded branding, audio controls and protected regeneration, only explicitly licensed optional effects (no music/audio uploads). Review scope against spec as implemented.

## Candidate package 1
History is persisted in the existing project row, optional metadata, no new DB schema version or binary copy. Up to 30 actions / 2 MiB characters, oldest states discarded; revision-guarded atomic save/undo/redo/jump, no cross-project restore. Import/removal of original media deliberately resets history (cannot restore deleted binaries); normal scene deletion is reversible. Depth artifacts remain frozen per original. Batch settings one atomic operation, locked scenes excluded, fixed timing rebalance once with selected scenes protected, invalid combinations rejected. Photo correction remains per original; shared photos require all referring scenes selected. Text positioning via actual preview first frame and pointer marker, separate numeric/size slider, explicit save; marker never rendered/exported. Cover horizontal field. No full free-layer editor, no new codec/format or external service. Mobile physical touch still unverified. Targeted unit/browser/storage/offline tests pending. Packaging/storage change conservatively selects specialist QA; no long benchmark.
