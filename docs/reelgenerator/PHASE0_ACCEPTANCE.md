# Phase 0 acceptance — evidence register
As of 2026-11-29, base 7abc27e828530ebb2f13b0d6dca128c2e7dc489b. No full gate marked passed where required evidence is missing. See individual PoC documents and linked issues.

| Gate | State | Evidence | Required before full gate approval |
| --- | --- | --- | --- |
| POC-01 encoding #20 | partial | #29–31 Mac Chrome157 HEVC/AVC 15s 450 packets; #34 3s HEVC independently decoded; #45 AVC 90s full decode | real iOS/Android, Safari/Firefox/Edge, HEVC+AAC, platform fallback decision |
| POC-02 decoding/crop #21 | partial / HEIC release blocked | #35 mixed AVC; #36 AVC/AAC actual decode; #39 isolated HEIC synthetic; #42 person-aware crop; #51 vendored and rebuilt HEIC 12MP/offline passed | licensed HEIC distribution, real HEIC/HEIF and MOV/HEVC/HDR/orientation, real sports/group crop and mobile |
| POC-03 parallax #22 | partial | #32–34 real portrait depth, user accepts three motions, 3s HEVC file independent decode | real action/group/hall, mobile/WebGPU, artifact acceptance |
| POC-04 performance #23 | partial | #31 15s five photos HEVC 2.524s render Mac; #45 synthetic AVC 15–90s full decode; #44 combined 6s software-GPU 34.49s | agreed 15s realistic project on reference/mobile, 30s identical comparison, 30 media/90s stress, process/GPU memory, audio sync |
| POC-05 offline #24 | partial | #44 origin stopped, 40 assets 54.5MB, both models, IndexedDB, PNG/AVC and deletion; parent cache retained; #51 HEIC offline origin shutdown and export, 54 assets | physical install, update lifecycle, quota/eviction, real-device HEIC/HEVC, full project migration/backup and reproducibility |
| POC-06 Instagram #25 | blocked external acceptance | #45 silent AVC 15/30/60/90s complete decode, fast start/no edits, preview-only masks and PNG | authorized actual Reel and Story uploads AVC/HEVC, audio, recompression and real organic masks/cover, alternative formats separately |
| POC-07 licenses #26 | blocked | LICENSE_INVENTORY.md; pinned vendor notices and model weights; #51 exact source archives and byte-identical rebuild | HEIC source delivery/licensing of bridge and patent review, brand/assets and codec review; Edo cleared by owner 2026-11-29 |
| POC-08 data #27 | partial | #43 actual published data 167 results, validated 52 goals senior game, 10s AVC; youth detail not requested | broader data scenarios, privacy, reproducibility/offline snapshots, real visual acceptance |
| POC-09 integration #28 | partial | existing QA and static artifact gates, graphics runtime unchanged except verified mobile form CSS #47; regression #46/#47 | cross-browser real-device visual review, future flagged tab integration, updates and full regression when actual UI exists |

## Physical-device and Instagram run sheet
Record exact OS/device/browser and commit, not just desktop/mobile. Mac Chrome actual is already partially covered. Run remaining desktop Safari/Edge/Firefox and real iOS Safari/Chrome and Android Chrome according to spec. On each: actual native codec capability and 15s export, independent decode, local photo/video import (HEIC/MOV incl orientation and HDR), original audio if supported, model inference/quality, touch UI, offline install/reopen/export, quota and upgrade behavior. Compare 15s real-media reference and 30s identical workload, track preparation separately, no private media in CI. Record unsupported configurations and obtain explicit fallback approval. Use authorized Instagram test account/controlled audience, 15/30/60/90s as appropriate, Reel/Story separately, HEVC and AVC, AAC original audio, cover, crop, visual quality after recompression; no automatic uploads. Save non-private technical evidence only.

## Release gate
ACC-01/03/04/07/09/10 cannot be marked complete from isolated experiments. ACC-02/05/06/08 have partial evidence only. No Phase 1 start until explicit decision after open gates resolved or explicitly changed by owner; do not treat merged documentation as approval. No separate deployment or data refresh.

## Regression follow-up
PR #46 verified all 24 PNG exports and two ZIP CRC checks, zero page errors, missing responses or Reel requests. Existing single-match mobile form overflow (446px at 390px) was recorded; separate CSS-only fix proposed here. Test now asserts page width and excludes future-dated matches from completed-game fixture selection. Original graphics baseline is unchanged except explicitly reviewed host-page responsive CSS; slide/iframe/export CSS untouched. Test results are recorded in #28 after CI.
