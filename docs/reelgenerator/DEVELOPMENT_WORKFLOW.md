# Development and deployment workflow

Status: agreed operating model, 2026-11-29. Supersedes any earlier suggestion of a second preview repository or a permanent preview deployment.

## Branches and testing

- Single source repository and existing production Pages URL. main deploys via the existing workflow.
- Short-lived docs/chore/spike/feat/fix branches start at current main; PR back to main with mandatory checks. No long-lived preview branch necessary. Codespaces or local checkout for branch-level testing, no permanent hosted staging.
- Phase 0 spikes are experimental; retain evidence in docs/PoC and only ship opt-in harnesses after QA if live browser testing is necessary. Do not publish unfinished application features by default.
- During development use https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/?reel=true to expose the future Reel tab and then select it. The opt-in entry is implemented by #58; only Phase 0 labs, not the full editor. Without that exact parameter graphics must be unchanged, including DOM/visual/export and network behavior apart from the smallest isolated bootstrap. No Reel CSS, libraries, models or service worker pre-cache on ordinary visits. No authentication is implied by this flag.
- Use separate Reel storage and cache namespaces; keep normal PWA behavior and existing data refresh intact. Verify updates and offline navigation. Never store private media in Codespaces, repository or CI; import locally in browser only.
- Codespaces: open desired PR branch, npm start (port 3000). Local browser performs actual client-side rendering. Use existing live data read-only for visual checks when necessary. No refresh in setup or PR QA.

## QA and releases

PR QA: npm ci; npm run qa; npm run prepare:static; npm run prepare:pages. No npm run update:data, no npm run build (includes refresh), no new test dataset. Existing repository match snapshots are empty placeholders; warnings are expected, not evidence of full rendering regression coverage. The existing production scheduled/deploy workflow is not modified.

Future phase checks: unit, integration, visual regression, Playwright, actual device tests, actual MP4/PNG validation; add in increments after PoC. Record exact browser/device and commit for evidence. For UI changes compare graphics without flag on desktop/mobile and check no Reel resource loading; check flagged entry separately. Test all graphics modes against existing published data if required without changing it. CI-first by owner decision 2026-11-29: no manual live tests requested for current work. Maximize actual browser/codec/visual/roundtrip CI and record exact conditions. Actual device behavior and Instagram upload/recompression not established by CI; report as deferred or unverified rather than passed. Phase 1 conditionally authorized on 2026-11-29; see PHASE1_FOUNDATION.md. Later phases and scope exceptions require explicit owner decision.

Enable repository auto-merge and required check "QA / static build (no data refresh)" for main once the workflow has run; require PR, block force pushes/deletion, require branch up to date. No automatic merge that bypasses applicable manual QA. User releases phases separately. Squash feature PRs, delete merged short-lived branches. Keep PRs small and link requirement IDs. If a hidden feature affects ordinary graphics, revert PR promptly; no second deployment needed.

## Initial scope

Documentation, CI, Codespaces and planning only. No UI, feature-flag implementation, libraries, runtime, data or production deployment changes. Existing Pages deploy may run normally when this PR is merged; no change to cadence. The first implementation milestone is Phase 0, not Foundation. See [PoC backlog](POC_BACKLOG.md).


## Shared application PWA (owner clarification)
One installed SGHNMS Social Generator. Keep root manifest id/start/scope; no new installable Reel app or worker registration scope. Separate versioned Reel resource cache provisioned only on opt-in, separate IndexedDB. Common worker updates wait for all controlled Generator tabs to close; never interrupt production. The /reels/ internal route is transitional; final UI directly in the existing tab. PoC lab workers remain experiments. Any root worker change requires behavioral graphics regression and explicit rationale.


Phase 2 explicitly authorized 2026-11-29. Root Reel tab now mounts the editor directly within the same page (isolated Shadow DOM). Exact opt-in, lazy loading, graphics default, one PWA; see PHASE2_MVP.md.

## Continuous implementation within an authorized phase (owner decision 2026-11-30)
After checking all applicable CI runs on the exact PR head, squash-merge a green, mergeable PR into current main, record evidence, then immediately start the next meaningful, specification-aligned work package from the merged main in the same active work session. Do not stop merely to request a separate continuation approval or ask the owner to repeat 'weiter'. Failed, pending or skipped applicable gates block merge; fix on the existing branch and recheck. Keep bounded PRs and existing graphics/data/flag safeguards. This does not authorize an unattended background agent or a new phase/public release; stop at explicit phase gates, material scope/legal/architecture decisions, or a genuine blocker. Keep exact ?reel=true until explicit final release approval.