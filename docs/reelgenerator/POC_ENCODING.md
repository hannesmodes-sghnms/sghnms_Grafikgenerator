# POC-01 / POC-04 — native browser baseline

Status: **in progress; device tests pending**. Issue #20 and #23. Not a final framework choice.

Standalone experiment: /reel-poc/encoding/?reel=true (after deployment). No changes to existing graphics HTML, CSS, JS, data or service worker. This page is not linked from the normal UI, and does not implement the future Reel tab. Query is not authentication.

## What it tests
- WebCodecs configuration plus actual 12-frame encoding of 1080x1920 canvas, 30 fps target, HEVC/AVC separately; raw encoded chunks, no muxing.
- Native MediaRecorder MP4 from animated canvas for 15 seconds, 5 Mbps HEVC / 8 Mbps AVC target. No fallback to a different codec. Sample-entry inspection and playback metadata; actual recorded frame count/framerate requires ffprobe. The synthetic pattern tests the native path only, not realistic media composition.
- JSON diagnostics and downloadable MP4 for local device acceptance. No uploads, audio, data pipeline or external dependencies.

## Run
Open in actual Safari/Chrome/Edge/Firefox and mobile browsers. Keep tab foreground. Run encoder probe, then HEVC and AVC independently. Download JSON and each successful MP4. Inspect with:
```sh
ffprobe -v error -show_streams -show_format -of json sghnms-poc-hevc.mp4
```
Record device, OS, browser version, elapsed time, codec, frame count, dimensions, duration, visible quality. No device has been certified yet.

## Limits and next step
MediaRecorder is a realtime baseline, not a deterministic 30 FPS production renderer. A missing MediaRecorder MP4 path does not disprove WebCodecs+MP4 muxing. Next evaluate pinned, self-hosted Mediabunny + WebCodecs with deterministic timestamps, real MP4 export, decode and backpressure. Compare Canvas 2D/WebGL and test realistic 15s/30s projects, then Parallax, mobile memory and offline. No production decision or gate passed. No Edo until verified license; synthetic test uses system font.

## Deterministic comparison (v2)

Same synthetic canvas and target bitrates as native baseline; Mediabunny 1.66.5 is the first deterministic candidate, not final decision. Choose HEVC or AVC explicitly. CanvasSource adds 450 frames at i/30 with duration 1/30, awaits backpressure, then finalizes MP4. Reopen output via Input and inspect codec, dimensions, packet count, average FPS, duration, and all presentation timestamps; native playback metadata is an additional check. Packet count is not a full decode test. Render time excludes module load, capability probing and readback; wall time includes these. Actual playback, decoded frame count and Instagram upload remain separate checks.

Self-hosting: official release bundle is acquired only at build time, pinned SHA-256 checked, MPL-2.0 license and source notice copied alongside. No CDN or runtime upload. Invalid or unavailable bundles are removed. PR QA explicitly requires the verified bundle and license in dist, so the PR cannot pass without them; the existing graphics deployment continues without the experimental vendor if a later build-time download fails. No changes to data or existing graphics runtime. The PoC can be unavailable in that case, with a visible import error. Prior baseline macOS Chrome 157: HEVC native 15.022 s wall, 3.820.590 bytes, hvc1 1080x1920, duration 15.012633 s; HEVC/AVC 12-frame WebCodecs probes successful. Actual full deterministic results pending real devices. See #20, #23, #26.
