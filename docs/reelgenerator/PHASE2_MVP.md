# Phase 2 — Media to Reel & 3D Motion (MVP)

Owner decision 2026-11-29: "ok, Freigabe erteilt" in direct response to the Phase 1 technical acceptance and Phase 2 proposal. Phase 1 conditionally accepted; Phase 2 authorized for independent development within PLAN-01/02/05. No Phase 3 or public release authorization. CI-first remains in force. Physical iOS/remaining real device, actual Instagram upload/recompression, visual acceptance with real SG materials and unresolved license questions remain deferred/not passed; native HEIC only, no HEIC WASM distribution. No music library, audio file upload, external media processing or additional paid services. One existing PWA, graphics default, exact flag, no direct pushes, no production data refresh in PR.

Phase 1 checkpoint: main 98f168ad5bb477a96c3e7b74ead121ab1c148ea0, PR #69 evidence comment 7262938189. Four applicable jobs green 46312306684, 46312306683, 46312306676, 46312306770. Main deploy 46312540366 verified success. 66 unit tests; 24 graphics variants and ZIP, 150 decoded AVC frames, actual quota rollback, one shared SW/manifest, 24 offline assets/1050412 bytes, actual offline edit/export, no origin hits. Technical gate only.

## Work sequence
1. Tab consolidation: actual editor inside existing root page, same PWA, lazy mount, CSS/ID isolation, old internal deep link retained for tests/compatibility; then versioned template engine (FLOW-01, OPS-01/02/03/06, DESIGN-05, PLAN-01).
2. Three deterministic drafts preserving source order and all media, recommended duration and variant previews (FLOW-03/04/06, EDIT-06).
3. Scene editing and 2D motion, rotation, layouts and base transitions; stable locks and manual overrides (EDIT-01/02/03/04/05/08, MEDIA-06/08, DESIGN-03/08).
4. Smart Crop, person detection without identification; manual override, no auto-discard (MEDIA-05).
5. Actual Cinematic Parallax: local depth, scene artifacts, slide/crane/dolly; fail explicitly if unavailable; no 2D substitute (PLAN-01, Block 7). Include necessary models in same lazy offline pack.
6. Video trims and native original AAC, default muted (MEDIA-08/09); exact sync.
7. Branding, typography/Edo, PNG cover, explicit codec and quality profiles (DESIGN, EXP).
8. Integrated MVP CI with all four real templates, mixed media, preview/export and reopen/offline, actual HEVC on supporting CI, representative benchmarks; conditional phase gate and separate Phase 3 decision.

Order is implementation sequencing, not exclusion of other spec requirements. ZIP/paste, fixed length, history/regeneration and other editor requirements must be mapped before MVP acceptance; advanced scope according to Phase 3. No Data to Reel here. Ranking Race #27 deferred Phase 4.


#70 merged (807dc8cb48028bebd92503f045078d16ae66d6fa), verified four green runs 46313617391 / 46313617401 / 46313618016 / 46313617395. Root offline tab export 150 frames independently decoded; one manifest, project and tab state preserved, zero origin hits. Owner reiterated 2026-11-30: exact reel=true until explicit final public release, Phase 2 works behind flag. #71 candidate: pure template registry/planner, three 2D profiles and explicit depth-required cinematic plan; CI pending.

#71 merged 282a7fdfa0921bdbc2d1e295818810c13f99b7ec: QA 46370975393 (72 tests), app 46370975378 (real first/last frames for Dynamic Sports 156, Documentary 300, Collage 150; Cinematic explicitly fails closed), storage 46370975504 and PWA 46370975395 green. Owner requested autonomous, meaningful grouping 2026-11-30. Work packages A production workflow (drafts, preview, adoption, core scene operations), B creative staging (Smart Crop, motion/transitions, actual depth), C media/export (trims, audio, branding/typography/quality), D integrated MVP CI; bounded PRs within each package. #72 candidate: draft generation/preview/adoption and basic editor together. No additional phase or public release authorization.

#72 merged c20bca76e0e92adc53ab8b6f20291112770deb13. QA 46371501705 77 tests; app 46371501932 actual three previews/play, stale draft rejected, adopted 90 frames, settings/cover/reorder/lock/duplicate/disable/reopen/hash; PWA 46371501699 new offline collage 90 frames independently decoded, zero origin hits; storage 46371501741 green. #73 candidate: complete core scene-control slice (fixed timing, same-type media exchange, drag reorder, protected motion regeneration). CI pending.

#73 merged 50b4785c7d5dca4f7f92b530a0bc6084471fc77e; QA 46375019782 80 tests; app 46375019903 fixed 100 frames, locked conflict atomic, media exchange, drag sort, protected and automatic regeneration, reopen; PWA 46375019953 fixed and regenerated offline, previous 150/90-frame decoded exports, zero origin hits; storage 46375019974 green. Package A core complete, advanced editor requirements remain. #74 candidate: Package B first photo Smart Crop, actual local inference, protected application, manual focus, offline runtime/model pack. CI pending.