# POC-03: Depth estimation v1

Status: implementation of isolated experiment, not yet validated on real devices. Issue #22.
URL: /reel-poc/depth/?reel=true after successful deployment.

Model: ONNX Community Depth Anything V2 Small, pinned revision 4472b7362082ad9968fee890ca0f1e5aca36b93d, q8 ONNX SHA-256 fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d, Apache-2.0. Transformers.js 3.8.1, ONNX Runtime Web 1.22.0-dev.20250409-89f8206ba4, Jinja 0.5.3. npm pack exact versions with npm registry integrity and no lifecycle scripts; model hash independently pinned, model config pinned by revision. Local manifest records asset digests. Source and licenses in vendor notice. No runtime external requests; worker fetch is restricted to local versioned assets and remote model loading disabled. Document CSP restricts network to same origin. Photo pixels sent only to local dedicated worker. No image or depth persisted or sent in report.

Test: select one real image, then WASM (single thread, no cross-origin isolation required) or WebGPU explicitly. Input longest edge <=768, aspect <=3:1. Native decode, no HEIC converter. Render normalized relative depth (not metric); bright = closer for Depth Anything V2 relative depth. Record worker/model initialization, inference and wall times, min/max, source dimensions, rating. Repeated run on same photo/device reuses pipeline. Abort terminates worker. No automatic fallback. Test portrait, action, group and hall. Compare first vs repeat runs on actual desktop and mobile. Report contains no filenames, pixels or depth maps.

No parallax mesh, inpainting, animation or export yet. No gate passed. Existing graphics runtime, SW and data unchanged. Static build adds optional depth vendor preparation; missing assets fail PR QA but regular graphics deployment continues. Runtime/model download budget and Pages artifact size must be evaluated before production; offline cache/project persistence is later POC-05. No changes to data pipeline or production workflow. 

ORT nightly npm archive lacks LICENSE/ThirdPartyNotices; retrieve both from the exact source commit recorded in its __commit.txt, validating the expected commit prefix. If unavailable, fail the PoC asset gate rather than distributing without notices.
