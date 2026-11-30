# Phase 4 — integrated acceptance review (2026-11-30)

Status: **team-level core technically verified in CI; full Phase 4 acceptance pending.** This is an evidence review, not owner approval, public release, or permission to start Phase 5.

## Tested baseline
PR #103 exact head 09b9827a15cbb20225f5cb2284440b49a04dd6c2; merged into main as 1ad012036c9d4f35badc06b7ab154e6c8ba07c94 after five applicable workflows succeeded. No application changes in this review PR. Deployment of the merge had not yet appeared in the checked commit's workflow runs at review time.

| Evidence | Result |
| --- | --- |
| [PR QA](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46473086183) | 161/161 tests, zero failures, static build; graphics isolation at 1280 and 390 px, no missing modules/page errors |
| [Foundation application](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46473086049) | Data Foundation, Story Explorer, verified flow, renderer and application regression passed; synthetic browser inputs |
| [Foundation PWA](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46473086396) | Quality, data motion, direct opponent check, manual/override, story, Wrapped, verified flow and upcoming opponent offline cases passed; zero origin hits; full decode of 30-frame Wrapped, manual, flow and upcoming samples |
| [Foundation storage](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46473086581) | Passed |
| [Original audio and trim](https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator/actions/runs/46473086168) | Passed |
| PWA diagnostics | 77 assets / 56,184,928 bytes; Chromium 158.0.8127.36; shared worker, update/repair, original hashes, full decode, zero offline origin/external/non-read/page errors |

Eight evaluation/specialized workflows skipped under change-based CI. No claim of full benchmark, physical device, actual Instagram upload, visual acceptance or cross-browser matrix. Browser UI tests use synthetic fixtures, not a complete render of live SG data.

## Requirement traceability

Reference: PRODUCT_SPECIFICATION.md sections 6.1–6.4 and 11.2–11.4. "Verified" below means technical CI coverage of the described implementation, not complete product acceptance.

| ID | Status | Evidence / remaining limitation |
| --- | --- | --- |
| TPL-05 | Verified | #96 Data Motion, shared scene editor, no separate Wrapped template (#103). |
| DATA-01 | Partial | SG, teams, groups, games, opponent IDs, league/tournament scope supported (#95–99, #102). Individual statistics not implemented; separate access/clearance gate. |
| DATA-02 | Partial | Bilances, selected-data milestones, form, dated standings, team and opponent comparisons, verified goal flow, Wrapped. Player/scorer rankings missing. Derby classification and win against contemporaneous league leader not implemented. First win is explicitly selection-based, not proof of first season win. |
| DATA-03 | Verified in bounded scope | 13 registry views, all listed visualization families represented, #96/98/99/101/102. Animated table shows one team's dated standing, not complete league table; rankings capped at six, form at 12 matches. Real design acceptance open. |
| DATA-04 | Verified | #97 weekend, week, month, quarter, year, July–June season, free range, last X. Result filters; standings histories league-only, not freely date-filtered in editor. #103 calendar recaps. |
| DATA-05 | Partial | #97 rule-based suggestions and manual adoption; verified flow headline and Wrapped/opponent selectors. Automatic leader-win, derby, opponent and comeback suggestions not integrated into unified Story Engine. |
| DATA-06 | Partial | #95/100 four automatic aggregate exports after deliberate Reel entry; offline last valid catalog. #102 upcoming requires deliberate fetch because existing export contains scorer data. Other listed backend exports not directly integrated; some team totals derived from official results. No bulk player/detail refresh. |
| DATA-07 | Verified | League default; league plus tournament, only tournament; tables remain league-specific. |
| DATA-08 | Verified | Data-only and combined photo/video scenes through common timeline and renderer; synthetic MP4 decode evidence. |
| DATA-09 | Verified in bounded scope | #101 one manual numeric value per scene, seven explicit aggregate overrides with original evidence and reason; no backend changes. No CSV/free table or override of events/standings. |
| DATA-10 | Blocked / not implemented | No documented legal clearance and access model for individual youth stats. Public feature flag and confirmation are not access control. No player/statistics imports or youth detail requests. Existing public upcoming endpoint still transmits individual fields on explicit read, discarded without persistence. |
| DATA-11 | Verified in bounded scope | Freeze with source/time/filter/version, storage guard, explicit replace, undo/redo; scene-local opponent/manual evidence. Shared result/standings snapshot still only one per project; cannot freely combine distinct official snapshots or flow/standing histories in same project. |
| DATA-12 | Verified | Explicit adoption only; manual publishing; no automatic Reel generation on refresh. |
| DATA-13 | Verified in bounded scope | #97 local rotation round-robin then relevance, local adoptions not actual publication counts; no automatic rotation across all manual scene types. |

## Actual backend contract check

Read-only inspection of public analytics repository main, 2026-11-30T16:58:56Z exports (not a live-device rendering test):
- matches.json: 176 finished official results, 173 league and 3 nonLeague. 53 senior games with eligible matching event score; 52 additionally duration-matched. Five individually validated during #98 work; full strict event-by-event validation of all 52 still not demonstrated.
- standings.json: 24 phases, 23 dated league phases, 790 dated observations, earliest 2026-10-24. The undated phase is MJD 1 Gruppe B (nonLeague, statsRelevant false). Thus published calendar-based league history is now present for all relevant phases; dates before first actual observation remain unknown.
- upcoming-matches.json: 150 rows, one marked finished excluded, 149 scheduled league rows, 121 usable nonzero profiles. Missing profiles not zero. Separate team-only export would allow automatic refresh without retrieving scorer fields.
- coverage/quality from earlier 2026-11-30 03:56Z export: 176 finished, 169 eligible, 162 matched eligibility + score + clock, 173 team subtotal. Not a substitute for event validation, and not asserted to be the newest quality export.

## Remaining work / decision gates

1. Close safe functional gaps: automatic opponent refresh via a separately projected team-only publication contract; extend story rules only with evidence (direct opponent history, verified comeback, leader at time of game, derby only with explicit definition); investigate shared multi-source snapshots if needed for real editorial workflows.
2. Individual statistics: agree scope (adult vs youth), legal clearance and editorial authorization, approved data source/access boundary, retention and revocation before implementing personal rankings. Do not expose new private data in Pages. Manual text fields are not an authorization mechanism.
3. Validate all eligible senior goal flows against current detail contracts; retain per-game failure reasons and distinguish excluded from not yet checked. No youth detail calls.
4. Actual visual/editorial review and device performance: real SG data, team/group/tournament filtering, 15–90s mixed production, physical iOS/iPadOS/Android and desktop browser matrix per specification. CI is not evidence of physical device or Instagram compatibility.
5. Owner acceptance of limitations, or finish gaps. Do not start Phase 5 or remove the ?reel=true flag until separately authorized.

No spectator analytics added (explicitly out of scope). No new template. No additional application data request or backend write in this acceptance documentation PR.


## Follow-up candidate — independent scene snapshots
The original shared project snapshot remains compatible. Explicit detachment copies the exact canonical source evidence to each referencing scene (including disabled scenes and overrides), without recalculation or a network request. Then the shared snapshot may be replaced/cleared and additional results, standings, stories, Wrapped chapters or newly verified senior goal flows added. Renderer, scene editor and transactional storage use each scene's own evidence when present; preserved existing scenes cannot be silently rebound even by a direct storage save. No new backend routes. Combined shared and scene-local official snapshot data capped at 750,000 serialized characters; repeated snapshots are stored per scene, not deduplicated. Large selections may require smaller filters. Legacy schema and prior shared-source guard retained. Unit and offline 90-frame mixed-flow/standing/result export candidate tests; native CI pending, real-device and visual acceptance still open. No individual data release or Phase 5.


## Follow-up verification and story evidence candidate
#105 merged fb8f9d97f4e1907da88a0128d86567640d34f259 after exact head 5c402c3cdcc1a672b026d43fdd22b0c57de4018f passed QA 46474870375, PWA 46474870765, storage 46474870430, application 46474870484 and audio 46474870572. Mixed source offline export candidate was part of the passed PWA suite.
DATA-02/05/13 follow-up: automatic direct opponent stories require at least two selected official matches with the same own/opponent team IDs; no club-name or complete-history claim. Existing verified frozen flow evidence in the current project (shared or scene-local) yields comeback wins after at least three goals deficit, recovered draws and at least two lead changes; exact selected result identity required, inconsistent/invalid evidence excluded, timestamp-tied events use existing flowFacts checkpoints. No automatic detail requests; no claims based on final score alone. Existing round-robin adoption rotation unchanged. Explicit adoption and prior shared-source guard retained. Unit and offline opponent-adoption tests added; CI pending. Remaining: automatic discovery of new verified senior flows, upcoming opponent suggestions, historical opponent league-leader evidence, derby definition, individual clearance and physical/visual review. No Phase 5.


## Opponent source migration candidate
#106 merged ab978b3eeb89d6e0bf9507a0400875741828374c after fixed head fabfb61ca31605456a79d2eb4c66d296774d64c1 passed all five applicable workflows. Private backend PR #4 merged ecb4a209aba2592177b6f685cfbaecad425567ef after Team export QA 46493135576 and Dated standings QA 46493135619 passed. New upcoming-team-matches.json is generated by both existing refresh paths, no extra upstream calls or schedule change. Public file was not yet present when checked; no manual refresh requested. Frontend candidate switches automatic and manual reads exclusively to new source, exact nested team-field allowlist, five automatic aggregate reads after deliberate Reel entry. 404/malformed data retain last valid normalized local catalog or explicit unavailable state; never network fallback to legacy endpoint. Existing normalized catalog and frozen scene provenance preserved; exact same-timestamp projection can upgrade source provenance. Legacy SW bypass retained for older clients but new application does not request legacy endpoint. No raw cache, no individual statistics, no new template. CI pending; do not merge frontend before public source is verified. Upcoming story suggestions and broad verified senior-flow validation remain open.


## Automatic verified senior-flow source candidate
#108 merged 11ddfd8a491201a5a6cdc84e6348d784655387fe after the read-only audit workflow verified the immutable analytics commit 23092d7024864af525d61ce638fca8c9d7b3b7a4: 55 finished senior matches, 52 strict index candidates, 48 fully verified details, 4 rejected score sequences, 3 index exclusions, zero unavailable detail files; 3 comeback wins, 2 recovered draws and 20 matches with at least two lead changes. Backend PR #5 adds senior-match-flows.json with the exact validated aggregate score progression and recomputed story facts; CI fix pending at this document update.
Frontend candidate is stacked on #107. It auto-loads senior-match-flows.json only after deliberate Reel entry, validates totals, score increments, exact result identity and timestamp relationship, then joins only to an identical matches.json generatedAt. Manual Torverlauf selection and automatic Story Engine evidence both use the same local aggregate catalog; adopting a published flow performs zero match-analytics detail requests. Existing frozen detail-based project scenes remain valid. Missing/malformed/stale source yields no new flow permission and retains only a previous valid normalized local flow catalog. No youth detail route, player fields or automatic publishing. The new flow module is part of the offline application pack. Merge remains gated on backend CI and verified public publication; no Phase 5.


### Backend publication status
Backend PR #5 merged as cfd0ba59750f3aa3bd4bfe0850f09b069223ea2 after Senior flow export QA 46505978652 and Team export QA 46505978606 passed. The committed snapshot validation reproduced the read-only audit exactly: 55 senior results, 48 verified, 4 rejected, 3 excluded, 1 warning, 3 comebacks, 2 recovered draws and 20 matches with at least two lead changes. Rejected IDs: 448689, 514388, 506421, 505425 (all SCORE_OR_SEQUENCE). This confirms the backend generator and validator on the current committed data without an upstream refresh. Public senior-match-flows.json and upcoming-team-matches.json were still absent at the last check; frontend merge remains publication-gated.


## Upcoming opponent story candidate
Stacked on the automatic team-only opponent source. Every future league fixture with a nonzero published opponent season profile is eligible for a neutral upcoming topic; no win rate, table position, streak or goal rate increases its priority. Existing local adoption rotation remains the first ordering rule, then fixture chronology as a deterministic tie-breaker. Team/date filters are explicit. Adoption freezes the same scene-local upcoming evidence used by the manual opponent selector, records one rotation adoption and never creates/publishes a Reel automatically. Missing/zero-game profiles are unknown/not eligible, not weak opponents. Cached/offline adoption retains the existing explicit confirmation. No player fields or separate detail access. Unit and PWA suggestion tests candidate; CI pending. This does not implement derby or contemporaneous league-leader claims.


### Publication gate cleared
Analytics commit 220cb3f74b4167e6bad8ed97c540c8c90adc06d5 published both Phase 4 backend contracts. matches.json and senior-match-flows.json share generatedAt 2026-11-30T20:48:28.555Z; the flow export contains 55 senior results, 48 verified, 4 rejected, 3 excluded, 1 warning, 3 comebacks, 2 recovered draws and 20 multi-lead-change games. upcoming-team-matches.json was published at 2026-11-30T20:48:29.132Z with 149 scheduled league fixtures. #109 merged as 65294eb4d67f24efca0547da243f637ac367f0c7 and therefore also contains/supersedes #107. #110 must pass a fresh full applicable CI run against this new main before merge.


## Phase 4 technical closeout — 2026-11-30

This section supersedes earlier candidate/pending wording above; those sections remain as implementation history.

### Final merged implementation
- #109 merged as `65294eb4d67f24efca0547da243f637ac367f0c7`. It includes and supersedes #107: automatic team-only opponent refresh, automatic validated senior-flow catalog, manual flow scenes without per-match detail reads, and evidence-backed retrospective flow stories.
- #110 merged as `cab3e1b4ac099cd734d1f4cb18285c0d57560ac7`: balanced upcoming-opponent story suggestions using the same team-only frozen evidence and local SG-team rotation.
- #107 is closed and marked merged because its complete head became reachable through #109.

### Published backend contracts
Analytics commit `220cb3f74b4167e6bad8ed97c540c8c90adc06d5` published both required contracts:
- `matches.json` and `senior-match-flows.json`: identical `generatedAt` `2026-11-30T20:48:28.555Z`.
- `senior-match-flows.json`: 55 finished senior results; 48 verified, 4 rejected, 3 excluded, 1 warning; 3 comeback wins, 2 recovered draws, 20 matches with at least two lead changes.
- `upcoming-team-matches.json`: `generatedAt` `2026-11-30T20:48:29.132Z`, 149 scheduled league fixtures.
No legacy upcoming-player payload is required by the new application path and adopting published senior flows makes no `match-analytics/<id>.json` request.

### Fresh integrated CI against current main
#110 was deliberately changed after #109 merged so GitHub produced a fresh pull-request merge context against the updated `main`. Exact head `db1ad044cac608f2ef07737c571d6e22f842b254` passed all applicable mandatory workflows:
- Pull request QA: `46510508159`
- Reel Foundation application: `46510508064`
- Reel Foundation PWA lifecycle: `46510508422`
- Reel Foundation storage: `46510508391`
- Reel MVP original audio and trim: `46510508538`

Evaluation-only or impact-excluded workflows remained skipped as designed.

### Requirement status after closeout
The safe functional gaps identified in the initial acceptance audit are implemented: independent scene-local snapshots, exact opponent-pair stories, aggregate-only automatic opponent refresh, exhaustive senior flow validation/publication, automatic evidence-backed flow stories, and balanced upcoming-opponent suggestions.

Known boundaries remain deliberate:
- DATA-10 individual youth statistics remain blocked until explicit editorial/legal clearance, an approved source/access boundary and retention/revocation rules exist. No new individual data was exposed.
- A claim such as “Sieg gegen damaligen Tabellenführer” is not generated because the dated standings contract records only the SG team's historical position, not every opponent's historical position.
- “Derby” is not inferred from club names or geography; an explicit derby definition/source would be required.
- Physical iOS/iPadOS/Android device review, desktop-browser visual/editorial review with real SG productions, and Instagram end-to-end acceptance remain owner/device acceptance work. CI is not evidence for those physical checks.
- No spectator analytics was added. No new dedicated template was added.
- The Reel editor remains explicitly gated behind `?reel=true`.

This closes the **technical implementation and automated verification of Phase 4 under the documented data/privacy boundaries**. It is not authorization for Phase 5, removal of the feature flag, public release, or individual-statistics work.


## Live owner-acceptance harness candidate

A read-only live acceptance workflow now complements synthetic CI. It targets the actually published GitHub Pages opt-in URL with the exact `?reel=true` gate and the public analytics contracts. It does not refresh, write or publish backend data.

Checks:
- deployment contains the Phase 4 flow catalog and upcoming-story implementation before proceeding;
- six and only six aggregate analytics routes are read after deliberate Reel-tab entry; zero analytics reads before entry, no legacy `upcoming-matches.json` or per-match `match-analytics/<id>.json` request;
- live `matches.json` and `senior-match-flows.json` share one exact generatedAt and classify every finished senior result;
- team-only upcoming and senior-flow contracts contain none of the blocked individual/player keys;
- published flow count and upcoming profile counts appear in the actual editor;
- Desktop 1280×900 and mobile 390×844 have no page/host horizontal overflow and produce screenshots;
- a real-data senior results selection creates and fully exports a 15-second 1080×1920/30fps AVC MP4, verified with ffprobe;
- the same project is extended to a 90-second mixed data + locally generated image timeline. Total duration and scene boundaries are read back from IndexedDB and five full-HD preview positions across the 2700-frame timeline are rendered and hashed. The 90-second timeline is sampled rather than fully encoded to avoid spending CI minutes on redundant codec coverage already exercised elsewhere.

Evidence contains only the generated QA image, screenshots, technical JSON report and the test MP4. No private media or individual statistics. This remains browser emulation on GitHub's Linux runner, not physical iOS/iPadOS/Android, Safari/WebKit or an Instagram upload test.


## Remaining physical/device acceptance

The remaining non-CI Phase 4 gates are tracked in [PHASE4_DEVICE_ACCEPTANCE.md](PHASE4_DEVICE_ACCEPTANCE.md). That protocol mirrors the specification's mandatory platform matrix and ACC-01 through ACC-10, records live-browser evidence separately, and keeps all real-device/Instagram results open until actually performed. It does not authorize Phase 5, public release or removal of `?reel=true`.
