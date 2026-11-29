# Integrated Phase 0 CI checkpoint

Baseline main c96f103dbe21fe624a72d65d5da5527ebc1f615d; #62 and #63 separately green. This PR changes test orchestration and evidence docs, not runtime or data. Six existing browser harnesses execute in parallel on a single candidate commit:

- Linux Chrome: fixed local reference (15/30s, staged decode, models, offline, cancellation), saved project roundtrip, data catalog resilience, standings history.
- macOS Intel WebKit: mixed source AAC A/V sync and synthetic Instagram AAC reference, both HEVC/AVC.
- Regular QA + full graphics regression (24 PNG and ZIP cases, exact flag isolation, desktop/mobile viewport), all PoC unit tests including standings.

Read exact logs and record each job result, version, commit and caveats. Branch condition only; manual workflow dispatch available for individual expensive probes. No automatic external upload, no new data pipeline, no HEIC WASM staging. No Phase 1 or production editor. Physical device coverage, actual Instagram and licensing remain explicit decision items. Existing graphics regression compares baseline f9a1fced against current main for protected files; no runtime changes in this PR. No manual tests requested of owner.
