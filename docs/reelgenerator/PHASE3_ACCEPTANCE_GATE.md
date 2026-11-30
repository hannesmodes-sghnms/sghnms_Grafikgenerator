# Phase 3 — conditional technical acceptance candidate (2026-11-30)

Authority: [PRODUCT_SPECIFICATION.md](PRODUCT_SPECIFICATION.md), Phase 3 roadmap and owner authorization 2026-11-30 in [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md). The [Phase 2 audit](MVP_REQUIREMENT_AUDIT.md) is a historical baseline, not a live implementation status; this delta supersedes its Phase 3 entries only. All other requirement assignments remain as documented there. Verified implementation baseline main 59ec564fdfcb347b0b2784bfcaf526537d3bb953. All five implementation PRs merged after successful applicable CI; conditional owner acceptance remains pending.

## Requirements and evidence

| ID | Status | Evidence and limits |
|---|---|---|
| TPL-03, TPL-07 | Implemented, technical | #90 Editorial, Product Showcase deterministic layouts and motion; short 60-frame AVC decode, raster and offline checks. Real editorial/merch visual acceptance pending. Six templates; Data Motion is Phase 4. |
| MOT-06 | Implemented with limitation | #90 geometric masks, #92 automatic inverse-depth near/far matte and animated reveal. Real pinned-model artifact test, opaque pixels, no reinference. Not semantic person segmentation; near objects may be selected or subject clipped. Ambiguous maps rejected. Owner must decide whether depth-based cutout satisfies the desired feature after visual review. |
| MOT-07, TRN-06 | Implemented with limitation | #90 directional blur proxies at discrete strength levels and motion-blur transition; deterministic raster and short decode. No continuous shutter simulation; CPU/memory and real visual quality unmeasured. |
| DESIGN-01 | Implemented, technical | #91 claim, labels, position, size, colors; #92 actual local sponsor/opponent logos, bounded 128px derivative and undo/reload/offline. User chooses rights-cleared files; no catalog, independent logo positioning or preset logo reuse. |
| DESIGN-02 | Implemented with limitation | #90 optional title cards overlay existing first/last frames without changing duration or audio. Not separate added scenes. |
| DESIGN-03 | Implemented, technical | Existing multiple overlays and #90 additional scale animation; #89 direct text placement. Real typography review deferred. |
| DESIGN-04, DESIGN-05 | Implemented, technical | Extended scene settings and distinct template profiles; no multi-track editor. Actual SG visual quality remains open. |
| DESIGN-06 | Implemented, technical | #91 up to 50 metadata presets, additive DB v3, local save/apply/delete before scene creation, reload/offline; no original media, logos or per-scene content. |
| EDIT-03 | Partial | Duration, crop/zoom, motion, transitions, layout, text and branding, photo corrections; text positioning/size and grouped branding position/size. Individual logo and collage element free placement/size not implemented. Clarify desired extent rather than claim full free editing. |
| EDIT-07 | Partial | #89 bounded persisted metadata history, undo/redo/jump, reload/offline, unchanged binary assets. 30 entries / 2,097,152 JS characters. Import or permanent original deletion clears history; cannot undo those operations. This is not unlimited/full original-media history. |
| EDIT-09 | Implemented, technical | #89 batch duration, motion, transition, photo settings, atomic protection and undo. |
| FLOW-05, EDIT-08 | Implemented with limitation | #81 and #91 single/all staging and full automatic field regeneration with protection of manual/locked/disabled, fixed timing, trims, original media. Existing grouping/order and texts are deliberately preserved; not a fresh structural replan. |
| AUDIO-05, AUDIO-07 | Implemented, technical | #91 separate per-scene source/effect volume, ducking, opt-in synthesized non-musical cues, AAC-only cue full decode and PCM test. Default muted; no audio upload/music; preview silent; real cue quality/rights review. |
| MEDIA-11 | Implemented, technical | #93 browser and offline evidence. Per-medium team and caption stored separately; explicit transfer to editable scene overlay; original rows unchanged; protected scenes and preset isolation. No automatic data/roster linkage; Phase 4 handles structured data. |
| EDIT-10 / FLOW-09 | Open physical gate | Responsive browser checks are not actual touch/device evidence. |

## Exact CI evidence

| PR | Merged SHA | QA | Application | Storage | PWA | Audio |
|---|---|---:|---|---|---|---|
| #89 | 549c539c2f49550a796d3b475e0262d931b28350 | 119/119 | 46414293719 | 46414293805 | 46414293856 | 46414293569 |
| #90 | a73c53856ebc777e47fff218194471b7aaa4814c | 124/124 | 46435287006 | 46435287046 | 46435286833 | 46435286923 |
| #91 | 8b5a42f37e944cffe99073e984266db3c77814b5 | 127/127 | 46436608711 | 46436608506 | 46436608442 | 46436608473 |
| #92 | dd485e70d8938dded86c69769c8decc8820c6195 | 130/130 | 46439154801 | 46439155101 | 46439155496 | 46439155050 |
| #93 | 59ec564fdfcb347b0b2784bfcaf526537d3bb953 | 132/132 | 46440276654 | 46440276879 | 46440276582 | 46440276539 |

All relevant checks green on exact PR heads, not on earlier failed heads. See [Phase 3 implementation evidence](PHASE3_ADVANCED_EDITOR.md) for detailed markers. Full benchmark not repeated; old #87 result is 16/16 integrity but only 7/16 within 120s on virtual hardware, not evidence for new effects. No claim that Phase 3 improves performance. The previous Canvas corruption in #90 was avoided by a new deterministic detached compositor; underlying Chrome root cause not isolated.

## Gate decision

Final candidate CI verified on exact PR head 1fdf4a30760e0fc047dfd55bf37cff8a2fbaa1c8 (QA 46440276572). Recommend conditional technical acceptance, with explicit disclosure of bounded history, no structural regrouping on regeneration, grouped (not independent) branding placement and depth-mask quality. Do not silently downgrade functional requirements to physical QA. The owner may accept these design limits or request additional scope before moving to Phase 4. Existing [Phase 6 open gates](PHASE6_OPEN_GATES.md) remain open: real SG motifs, physical desktop/mobile/Touch and WebKit depth, 15s/120s performance, active working time, 30 media/90s stress, Instagram Reel/Story upload, offline install/update/storage, license and privacy verification, full graphics regression. No new phase or public release until explicit owner authorization. Exact ?reel=true, existing graphics default and shared PWA unchanged.
