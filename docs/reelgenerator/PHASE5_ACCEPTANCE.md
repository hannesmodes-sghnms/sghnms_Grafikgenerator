# Phase 5 — integrated 3D Motion acceptance

Stand: 30.11.2026. Scope: PRODUCT_SPECIFICATION Block 7 / Roadmap Phase 5. Owner authorization: “Ok, Start Phase 5”.

This document is the technical implementation and automated-verification gate for Phase 5. It is **not** Phase 6, physical-device acceptance, public release, permission to remove `?reel=true`, or permission to expose individual statistics.

## Merged implementation baseline

| Package | PR | Merge | Core evidence |
| --- | --- | --- | --- |
| 5A · camera motions | #115 | `7327c2f026b83cc45add8727f9f64441068d258c` | QA `46516896952`, Application `46516896839`, PWA `46516897328`, Storage `46516897090`, Audio `46516896964` |
| 5B · spatial controls | #116 | `bc858c909a3a17cea1b4b6ffc2c34458540cd55e` | QA `46518338879`, Application `46518339114`, PWA `46518338937`, Storage `46518339001`, Audio `46518338950` |
| 5C · guidance/fallback | #117 | `ce10c4dbb0e578787948179dcb52b88832a1ea7b` | QA `46519997883`, Application `46519997893`, PWA `46519997985`, Storage `46519997915`, Audio `46519998001` |
| 5D · device depth quality | #118 | `e7b27d27a93f6df3fbb3be37cd262e1f098e59f9` | QA `46521287535`, Application `46521287840`, PWA `46521288672`, Storage `46521287817`, Audio `46521287616` |

#118's real application probe selected **economy** on the Linux CI runner because it exposed 16 GiB deviceMemory, 4 hardware threads and WebGL max texture 8192. The real pinned Depth Anything V2 path therefore ran at model target 322 and froze a 384×384 artifact. All eight parallax movements, independent 80% camera radius / 25% depth strength, guidance, reopen/reuse and AVC full decode remained successful.

The specialized Phase-5 depth quality matrix in this acceptance PR must additionally execute economy/balanced/high through the real pinned ONNX model before DEPTH-07 and the overall Phase-5 technical gate can be closed.

## Requirement traceability

| ID | Status before final matrix | Evidence / boundary |
| --- | --- | --- |
| DEPTH-01 | Verified in technical scope | Single still images up to the existing 3:1 technical gate can use the depth pipeline. Suitability guidance is content-agnostic. Visual quality for portrait/action/team/hall/event/merch examples remains real-SG-media/Phase-6 acceptance rather than a semantic classifier. |
| DEPTH-02 | Verified | #115 adds explicit Dolly In, Dolly Out, light Orbit left/right and combined movement while preserving Slide, Crane and legacy Dolly. Real WebGL differential tests cover all eight directions and full AVC decode. |
| DEPTH-03 | Verified | #117 local percentile-based depth suitability guidance. No person/object/scene recognition. It never activates 3D or mutates a scene automatically. |
| DEPTH-04 | Verified | Focus X/Y, camera direction, camera radius and independent depth strength are manually editable. #116 verifies 80% radius / 25% depth save/reopen and real pixel difference. |
| DEPTH-05 | Verified | #117 deterministic 90–210 frame recommendation by selected 3D movement, depth suitability and strength. Recommendation appears only after manual 3D selection; adoption changes the unsaved editor field only. |
| DEPTH-06 | Verified in bounded scope | Motion/depth values are bounded, source sampling remains clamped, crop headroom follows the larger radius/depth strength and no hidden pixels are generated. Authenticity/real-motif edge quality remains manual visual acceptance. |
| DEPTH-07 | Verified in technical scope | #118 freezes economy/balanced/high quality and proves automatic economy on the real CI runner. Dedicated real-model matrix run `46522448588` additionally proves 322/420/518 model targets through the same pinned ONNX runtime. Physical-device tuning remains Phase 6. |
| DEPTH-08 | Verified in browser scope | #117 simulates unavailable WebGL2 and offers a deterministic 2D alternative only after confirmation; project stays unchanged until normal scene save. Existing aspect-ratio/technical failure path also recommends manual 2D. Physical unsupported-device behavior remains Phase 6. |
| DEPTH-09 | Verified | Model/runtime are lazy and local; no depth model request before deliberate use. Required model/runtime and guidance/quality modules are in the one shared offline application pack. |
| DEPTH-10 | Verified | Frozen per-media depth artifacts are reused after camera edits, scene reopen and guidance. #118 freezes quality; current-device capability never invalidates an existing artifact. Legacy no-quality artifacts remain old high/768 artifacts. |
| DEPTH-11 | Verified | Optional relative depth-map display in the scene editor is implemented and covered by the application browser probe. |

## Guardrails retained

- No generative video or reconstruction of occluded/background pixels.
- No artificial person/action movement.
- No semantic identity/face/player/object recognition for depth suitability.
- No external media or depth-processing service.
- No automatic 3D activation and no silent 3D→2D fallback.
- Existing graphics generator remains default and unchanged.
- Reel remains available only through exact `?reel=true`.
- One shared root PWA and local project/media/depth storage.
- Individual-youth data gate from Phase 4 is unchanged.
- Phase 6 and public release are not authorized.

## Final automated gate

The dedicated workflow `Reel Phase 5 depth quality matrix` runs the same pinned local Depth Anything V2 model against the immutable public-domain astronaut fixture at all three quality tiers:

| Tier | Frozen max side | Model target | Required evidence |
| --- | ---: | ---: | --- |
| economy / sparsam | 384 | 322 | real non-flat artifact, exact frozen quality/dimensions, no external browser request |
| balanced / ausgewogen | 512 | 420 | real non-flat artifact, exact frozen quality/dimensions, no external browser request |
| high / hoch | 768 (source permitting) | 518 | real non-flat artifact, exact frozen quality/dimensions, no external browser request |

For the 512×512 fixture the expected frozen dimensions are 384×384, 512×512 and 512×512 respectively. The worker/client contract additionally validates the exact requested model target.

**Matrix result:** passed on run `46522448588` for the acceptance candidate. Chromium 158.0.8127.36, immutable 512×512 public-domain fixture, zero external browser requests and zero page errors.

| Tier | Real model result | Frozen artifact | Time | Depth assessment |
| --- | --- | --- | ---: | --- |
| economy / sparsam | target 322 | 384×384 · 147,456 bytes | 3,074 ms | good · P10–P90 spread 206 |
| balanced / ausgewogen | target 420 | 512×512 · 262,144 bytes | 3,657 ms | good · spread 173 |
| high / hoch | target 518 | 512×512 · 262,144 bytes | 5,975 ms | good · spread 196 |

The three artifacts have distinct SHA-256 hashes, demonstrating that the selected model target is not merely metadata. The final PR head must still pass this workflow and all applicable normal repository checks before merge.

## Remaining after technical Phase 5

These are deliberately not claims of completion:
- real SG motif visual/editorial review of the expanded 3D modes;
- physical macOS/Safari, Windows, iPhone/iPad Safari and Android Chrome behavior/performance;
- physical hardware-encoder/export performance;
- complete Phase-6 cross-browser/offline/update/90-second hardening;
- real Instagram Reel/Story upload and recompression review;
- public release / removal of `?reel=true`.

Those belong to the existing device acceptance protocol and Roadmap Phase 6, not to an automated Phase-5 pass.


## Technical Phase 5 closeout candidate

With the real three-tier model matrix passed, all DEPTH-01 through DEPTH-11 requirements have an implemented and automated technical path under the documented boundaries above. The Phase-5 roadmap gate can be closed **technically** once this acceptance PR's exact final head is green and merged.

This does not convert bounded visual/device statements into physical evidence. Real SG motif quality, physical browser/device performance, complete 90-second hardening and Instagram remain explicitly Phase 6 / final acceptance. The graphics generator stays default and `?reel=true` stays mandatory.
