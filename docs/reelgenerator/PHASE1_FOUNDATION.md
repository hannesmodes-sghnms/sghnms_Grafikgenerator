# Phase 0 decision / Phase 1 authorization

2026-11-29: owner responded "ok, weiter geht's" directly to explicit request for Phase 1 approval under stated conditions. This is conditional authorization for Application Foundation, not Phase 2, production release or a declaration that all PoC gates passed. Main checkpoint e172125509c741c8db355850f3bcb2798ded8038, PR #64 comment 7262295496. All seven scheduled integrated CI jobs green on ce437675cee84cc0f90ba38ec9e8a9195efe175f; HEIC distribution evaluation deliberately excluded. Links in #64.

- CI-first, no owner manual testing currently. Physical iOS/remaining real device and actual Instagram uploads/recompression deferred to Phase 6, not marked passed. Real SG visual acceptance also outstanding, no new unsupported output profiles.
- Native HEIC/HEIF import only; no distributed HEVC WASM until legal clearance; if unsupported show explicit local-conversion alternative (no upload, no silent fallback).
- Native HEVC preferred, explicit AVC only when supported/confirmed; otherwise clear failure. Canvas 2D/WebGL2, Mediabunny and local ORT candidates adopted for Foundation, further integration validated incrementally; no extra paid services.
- License questions (HEIC, native codecs, design assets, audio rights) remain production release constraints. Edo cleared separately by owner. No full public Reel release.
- Ranking Race per #27 deferred to Phase 4 Data to Reel / template development; actual opponent histories required before implementation.
- Historical Phase 1 authorization; Phase 2 explicitly authorized 2026-11-29 (PHASE2_MVP.md).

## Foundation work sequence
1. Versioned project/scene model and frame timeline; strict validation, unit tests.
2. Project-scoped original media and metadata persistence; transactional save/reopen, deletion, quotas, revision checks; no migration from PoC.
3. Opt-in application entry and basic project/media UI; graphics default and isolated lazy resources.
4. Shared frame renderer and preview/export foundation, offline packaging/lifecycle and end-to-end CI.
5. Phase 1 acceptance and explicit Phase 2 decision. Full MVP workflows and design not claimed at Foundation.


## Progress
#65 merged, CI 46308188818 (63 unit tests). #66 merged, CI 46308567857 (transactional storage incl quota rollback, multi-tab and offline IO). #67 candidate: exact opt-in application entry and basic local project/media/scene reference UI, actual decode and graphics regression CI verified (see #69 evidence comment 7262938189).
#67 merged; full QA/app/storage green. #68 candidate: shared renderer, frame preview/cover/standard MP4, CI pending.
#68 merged with verified application render/export. #69 candidate revised by owner: one existing Social Generator PWA, common root worker and manifest, separate on-demand Reel resource cache. CI pending.

Phase 1 technical acceptance and Phase 2 authorization explicitly granted 2026-11-29. Main deploy 46312540366 success. See PHASE2_MVP.md.