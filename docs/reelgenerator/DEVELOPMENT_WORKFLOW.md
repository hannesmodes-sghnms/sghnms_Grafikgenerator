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
## Change-impact QA and grouped delivery (owner request 2026-11-30)

Mandatory fast QA remains on every PR (all unit checks, syntax, static build, packaging and no data refresh). Specialist application, storage, PWA, native audio and full graphics browser tests use shared path impact classifier `scripts/reel-ci-impact.cjs` on actual merge checkout vs exact PR base. Each specialist workflow logs the decision in a small Linux job; a skipped specialist is valid only when the classifier reports false, never if a required check failed or was cancelled. Unknown paths, CI policy/packaging/dependency changes fail closed to all; shared UI/app/export/schema paths still trigger affected suites. Existing pure engine changes use app regression, with audio where timeline/design/timing changes and PWA when dependency/network surface changes, new/deleted paths. Documentation/unit-only changes retain prior specialist evidence; manual workflow dispatch forces full applicable tests. Keep root integration/graphics guard on Reel feature PRs against current base, not an ancient fixed commit. Do not rely on branch naming to decide specialist scope. Full benchmark is expensive, only dispatch after material encoder/renderer/performance changes or final release gate, not after each phase. Record prior exact commit/evidence and why scope is unchanged. For new domains (Data to Reel, advanced history, etc.) add focused tests to classifier and unit QA in same PR; unknown routes already fail closed. No skipped required gate by fiat. Group related implementation, CI once per coherent package, parallelize independent jobs. No change to production deployment cadence or phase authorization. This first policy PR deliberately reruns the specialist suites once to validate the change itself.

## Phase 3 authorization (owner, 2026-11-30)

Owner explicitly: “Phase 2 bedingt abgenommen. Phase 3 vollständig freigegeben. Bitte autonom in gebündelten Arbeitspaketen mit selektiver CI umsetzen. Offene Abnahmekriterien für Phase 6 dokumentieren.” Phase 3 grouped delivery: advanced editor; creative templates/effects/intro/outro; production comfort/presets/branding/audio. No separate approval between green PRs. Phase 4 and public release still require explicit approval. No full benchmark for this editor-only change; affected storage, application, offline, audio and graphics checks selected by classifier because of new packaged runtime and storage changes. Preserve exact prior evidence from #87/#88.

## Phase 4 authorization (owner, 2026-11-30)
Owner replied “ok, weiter” to the conditional Phase 3 acceptance recommendation and explicit Phase 4 release request. Interpreted as conditional Phase 3 acceptance and authorization for Phase 4 Data to Reel, including the documented functional design limits. #94 merged 1ecd715a4f269a9bc3c29d4d33c3d3d11eb96e87; #93 Pages 46441107328 successful. Continue autonomous grouped PRs and selective QA, no Phase 5/public release. Existing data publication pipeline read-only; do not fetch non-public player data or expose individual youth statistics via public exports. First package integrates official results and league standings, frozen project snapshots and independent last-valid normalized catalogs; remaining formats/players/coverage/story/visuals later within Phase 4.


## Phase 5 authorization
Owner explicitly authorized Phase 5 on 2026-11-30 (“Ok, Start Phase 5”). Scope is PRODUCT_SPECIFICATION Block 7 / Roadmap Phase 5 only: complete agreed 3D motions, corrections, suggestions and device-dependent optimization where not already delivered. Preserve exact ?reel=true, existing graphics default, local-only depth processing and all privacy/data gates. Physical-device/Instagram gates remain separate; this authorization does not start Phase 6 or public release.


## Temporary Reel Studio UX integration branch (owner decision 2026-12-04)

For the approved UX overhaul only, use `feat/reel-ux-overhaul` as a temporary integration branch. P0, P1 and P2 are developed on separate short-lived branches and merged by PR into this integration branch. All relevant PR workflows must run for both `main` and `feat/reel-ux-overhaul`; the static CI contract in `scripts/verify-reel-ux-ci.cjs` enforces that coverage.

No GitHub Pages production deployment may originate from the integration branch. The final integration PR to `main` is created/merged only after P0–P2 are integrated and the combined fast QA, application, PWA, audio, graphics isolation and first-time UX browser evidence are green on the exact integration head. This is a temporary delivery exception, not a permanent preview branch.
