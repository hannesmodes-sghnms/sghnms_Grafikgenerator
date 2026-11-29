# Phase 0 — device acceptance quick start

Evaluation only. Branch `spike/reel-phase0-device-qa` combines exact #52 AAC presentation validation and #57 local reference UI, plus #56 evidence docs. #51 HEIC WASM intentionally excluded. Owner authorized opt-in Pages deployment 2026-11-29, conditional on combined CI; no new dependency or Phase 1. Separate CI suites rerun on this combined branch. Do not test before the combined checks are green.

## Existing Pages URL (preferred after successful deployment)

https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/?reel=true — graphics remains the initial tab, choose Reel, provision offline package and open reference benchmark. No flag: unchanged graphics; no Reel requests before deliberate lab navigation. This is a public opt-in, not authentication. HEIC WASM excluded. No full editor or manual gate approval.

## Mac (optional local checkout)

```sh
git clone --branch spike/reel-phase0-device-qa --single-branch https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator.git
cd sghnms_Grafikgenerator
npm ci --no-audit --no-fund
npm run prepare:static
npm run prepare:pages
node scripts/serve-reel-acceptance.mjs
```

If already cloned, use a separate worktree or clean checkout; do not overwrite local edits. No npm run build or update:data. Ordinary npm start serves public rather than dist and cannot provide the built offline worker. This server binds localhost by default and serves dist only, GET/HEAD, no write/upload API. Use http://127.0.0.1:3000/reel-poc/offline/?reel=true and provision the package. Localhost is a secure context; ordinary LAN HTTP on a phone is not.

## iPhone / iPad / Android via Codespaces (optional; existing quota only)

Open the branch on GitHub, Code > Codespaces > create on this branch if available and within quota. Use the same npm/prepare commands and run node scripts/serve-reel-acceptance.mjs; in Codespaces it binds 0.0.0.0. Open the forwarded port 3000 HTTPS URL on the device (private authenticated port, same GitHub account; do not make public). Do not use the cloud IDE upload or terminal to transfer personal media. Select photos/videos only through the browser file inputs on the test device. If the private URL or authentication does not work, use a trusted local HTTPS setup instead; do not downgrade to ordinary LAN HTTP. Stop Codespace after test; no recurring deployment. No Codespace provisioned by this PR.

## Suggested first session

1. Open /reel-poc/offline/?reel=true, click package provisioning, verify complete. Open local benchmark link or /reel-poc/offline/reference.html?reel=true.
2. Select 12 local photos and 2 clips (at least 3.5s, landscape/portrait). Slots 5 group, 6 portrait with depth; other slots action/hall. Select official team result before going offline; if cross-origin fetch is unavailable use the existing public matches.json downloaded locally. No new data refresh.
3. Prepare media and models, inspect Smart Crop and Parallax, measure preview. Render 15s HEVC and explicit AVC separately; 30s similarly. Save diagnostic JSON and actual MP4 locally. Note hardware, OS, browser and exact commit. No private images/videos in CI or shared logs.
4. For offline reference, disconnect after provisioning and result selection, leave tab open; reference project not persisted. For saved-project reopen use offline lab separately. For original audio use /reel-poc/mixed/?reel=true (corrected AAC validation), not silent reference harness.
5. Native format/rotation/HDR test: /reel-poc/compat/?reel=true. Native HEIC only; explicit unsupported status, no WASM decoder. Additional crop/depth/encoding/Instagram labs remain available on the same origin.
6. Instagram manual test only after reviewing rights and authorized audience; see PHASE0_MANUAL_QA.md. No uploads from generator.

No physical tests are marked passed by this setup. Target <=120s render on agreed real device; 1280px proxy limit and silent benchmark are explicit. Real A/V sync, full editor, mobile install and external acceptance remain separate. Use only actual device measurements, not emulated browser sizes, for device sign-off.
