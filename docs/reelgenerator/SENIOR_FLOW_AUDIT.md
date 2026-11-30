# Senior goal-flow audit

Phase 4 follow-up, read-only audit. The purpose is to distinguish a match marked eligible in the aggregate index from a goal sequence actually verified by the production Reel client.

Run `node scripts/audit-reel-senior-flows.js <analytics-commit-sha>` with Node 22. The SHA must be a full immutable commit of the public sghnms_analytics repository. The audit reads matches.json once and then only the numeric detail paths of eligible senior matches. It invokes the existing fetchVerifiedFlow validator with the pinned index and detail payloads, without weakening any eligibility, score, timestamp or clock checks. No handball.net requests, no backend refresh, no generated data commits, no publishing and no new user-facing data access.

The focused workflow resolves main to a SHA once at execution time, runs synthetic tests and audits that exact export. Its report contains match IDs, team labels, dates, scores, aggregate event counts, quality status and derived story facts only. No raw detail JSON, names, player IDs or lineup fields are logged. Excluded means index-level prerequisites are not met; rejected means a detail payload was read but did not satisfy strict validation; unavailable means detail acquisition failed. An unavailable record fails the audit workflow, while an actual rejected data record is a diagnostic finding, not a harness failure. Never interpret skipped or unavailable matches as zero goals.

Baseline inspection 2026-11-30T16:58:56.239Z: 55 finished senior matches, 52 meet the strict index prerequisites. Three excluded: match 504541 (clock), 514273 (event score/eligibility), 514284 (event score/eligibility and clock). The exhaustive detail audit is pending CI; these counts do not certify any of the 52 details.

This is an audit, not a new automatic frontend flow or an individual statistics release. The eventual aggregate-only story export should use equivalent validated evidence. The youth detail restriction and Phase 5 gate remain intact.
