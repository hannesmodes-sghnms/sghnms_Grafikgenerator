# Phase 7 – Reel Studio UX

Owner approved the studio concept on 2026-12-03. Scope: FLOW-01–10, PROD-03/04/06. No public release authorization.

## 7.1 Studio shell
Dark, scoped design tokens; desktop library / preview / inspector; horizontal scene strip; responsive preview-first layout; project and export shortcuts. Existing controls, IDs, rendering, storage and data contracts retained. No framework or new runtime dependency.

## Subsequent work packages
- 7.2 Visual story cards and media library, four editorial entry points.
- 7.3 Duration-proportional timeline with thumbnails, playhead and contextual inspector.
- 7.4 Validated autosave, keyboard shortcuts, feedback and export UX.
- 7.5 Mobile bottom sheets and actual-device visual acceptance.

CI-first: retain root opt-in and graphics isolation, test online/offline and existing project compatibility. 7.1 implementation submitted; browser CI and visual acceptance pending. Later work packages not implemented by this PR.

## Extended package (7.2–7.5 partial)
Owner requested direct inclusion in PR #151. Added live story cards and cluster chips with shared selection, direct editorial navigation, local image thumbnails, duration-weighted timeline and linked seek, selection/keyboard shortcuts, save-state feedback, mobile tool navigation. Fixed preview overlap by keeping it inside its grid row and restored wrapping scene cards for native drag. Full automatic field saves, video thumbnails, bottom sheets and actual-device acceptance remain open. No external dependencies or uploads.

## Workspace redesign follow-up
Separate project view and editor, selected-tool visibility, contextual inspector tabs, compact timeline with secondary scene management, SVG safe-zone geometry from SAFE_ZONES. The reel UI guide retains asymmetric protection; feed/profile crop guides retain their own geometry. No claim of current Instagram UI measurement. Browser regression and actual device acceptance pending. Legacy controls remain in contextual panels, not removed from the engine.


## Root full-page Studio follow-up

The exact root flag `?reel=true` now gives the Reel Studio ownership of the page instead of embedding it in the Social Generator card/tab shell. Graphics JS is not booted in Reel mode. The same Reel engine is mounted once, at full root width, with the same project storage, worker and offline pack. Safe-zone wording was also corrected: the default Reel guide follows Meta placement guidance (approximately 14% top, 35% bottom, 6% each side) rather than claiming to simulate the current Instagram UI chrome.
