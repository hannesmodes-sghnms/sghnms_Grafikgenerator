# Phase 0 architecture decisions (proposed for explicit approval)
Date: 2026-11-29. Evidence-backed candidates, not an authorization to implement Phase 1. Full requirements remain in PRODUCT_SPECIFICATION.md.

## ADR-001 Rendering and encoding
Proposed: deterministic frame-indexed Canvas 2D and WebGL2, Mediabunny 1.66.5 + native WebCodecs, MP4. Prefer HEVC at 5 Mbit/s, explicitly select AVC at 8 Mbit/s when necessary; no automatic codec substitution. Native MediaRecorder retained as experiment, not production timing. H.264 synthetic 15/30/60/90s verified in #45, full decode; Mac HEVC 15s and 3s depth motion verified #30/#33/#34. Mixed photo/video import #35; AAC original audio #37/#38 validated on virtual Mac AVC, not HEVC+AAC. No equal-quality codec comparison. Fixed 30s real mixed framework benchmark, actual mobile and memory still open. Remotion/HyperFrames/FFmpeg WASM not selected: additional runtime/server/licensing complexity; no equivalent benchmark performed, so no claimed measured superiority. Reconsider if native browser path fails mandatory gates.

## ADR-002 Local AI
Proposed: shared ORT Web 1.22.0 stable single-thread WASM; Depth Anything V2 Small q8 for relative depth, YOLOX-Nano for anonymous person regions. #32–34, #42 demonstrate real inference and conservative 2.5D motion. Smart Crop defaults to contain if detection fails or group exceeds crop; manual correction. No semantic player-role recognition or invented hidden background. GPU acceleration optional and explicitly tested, mobile and sports image quality remain open.

## ADR-003 Offline and project storage
Proposed: separate versioned allowlist cache and IndexedDB project namespace, verified asset digests, explicit provisioning, no auto project deletion; sanitized frozen team-result snapshots. #44 actual origin shutdown and offline inference/edit/export passed. Full scene schema, migrations, backup, update lifecycle, quota, physical install and reproducible export still open. Existing root graphics worker broad scope is an integration risk; do not rewrite it without specific regression evidence and review.

## ADR-004 Data integration
Proposed: read existing published analytics exports; league default/explicit tournament filter; official score authoritative, validated senior goal flow only in PoC; no youth detail requests. #43 verified real data and export. Broader data templates and privacy review open. No duplicate data pipeline, no changes to regular refresh.

## ADR-005 Release and licensing
Proposed: single repo, existing main deployment, exact feature flag, lazy isolated resources, static build no refresh in PR CI. No public Reel tab before approval. License inventory and acceptance matrix mandatory. Edo owner clearance recorded; HEIC technical rebuild passed #51 but Pages distribution remains blocked pending licensing/patent review; no silent substitute. Real Instagram uploads and mobile device checks cannot be replaced by CI.
