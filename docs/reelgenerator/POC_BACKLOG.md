# Phase 0 – technical proof of concept

Status: technical PoCs implemented in part; full gates remain open. See [current evidence register](PHASE0_ACCEPTANCE.md), [candidate architecture decisions](ADR_PHASE0.md) and [license inventory](LICENSE_INVENTORY.md). No implementation of the actual app until Phase 0 explicitly approved. Use existing data contracts; no new dataset or pipeline change. Use licensed public media in CI and real SG photos only in local browsers.

| Work package / proposed branch | Gate | Evidence required |
| --- | --- | --- |
| spike/reel-encoding | POC-01 | MP4 HEVC capability and AVC fallback, real exports with codec/container inspection, desktop/mobile |
| spike/reel-media-decoding | POC-02 | HEIC/HEIF, MOV/MP4 codec tests, orientation, Smart Crop and group pan |
| spike/reel-rendering | POC-04 | compare candidates with fixed 15s and 30s projects, frame timing, memory, quality and render time |
| spike/reel-parallax | POC-03 | real depth model and camera movement, SG photos without artifacts or invented action, mobile |
| spike/reel-offline | POC-05 | self-hosted model, PWA offline render and export, cache isolation, quota |
| spike/reel-instagram | POC-06 | actual upload HEVC/AVC to Reel and Story, safe zones, longer formats |
| spike/reel-licenses | POC-07 | dependency/model/font (Edo), codec and assets licensing |
| spike/reel-data-motion | POC-08 | existing public exports, data quality, privacy, simple data animation |
| spike/reel-integration | POC-09 | graphics regression, flag isolation, build paths and release gates |

Record versions, test devices, exact commits, status passed/failed/blocked, evidence, blockers and recommendation for each gate. Required devices and criteria are in PRODUCT_SPECIFICATION.md. Phase 1 starts only after explicit approval. MVP includes Dynamic Sports, Documentary, Photo Collage, Cinematic Parallax and Edo overlays. Later phases as specified.

No new data fixture collection; existing QA probes and published exports suffice for this initial scope. Media benchmark assets must be licensed and must not contain private SG media in CI.
