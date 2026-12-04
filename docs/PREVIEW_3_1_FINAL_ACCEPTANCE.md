# PREVIEW-3.1K — Final acceptance report

**Date:** 2026-12-04. **PR:** #102, Draft; base PR #101 merged. **Status:** implemented, partially validated; **release approval withheld** pending authenticated disposable-environment acceptance and migration rollout approval. All P0 workspaces implemented; no claim that the definition of done is met solely from automated tests.

## Changes and principal files

- Historical selection and comparison fail closed: judgment page and judgment-visual-queries.ts; history-model.ts adds scoped comparison validation, duplicate historical ACH pair rejection, indexed record/cell lookups; frozen-http.ts avoids duplicate projection. Generic Output wording now links to real frozen history.
- Export sanitization and 512 KiB envelope bound in output-model.ts; additional security tests in preview31k-hardening.test.ts and preview31j-http.test.ts (cross-site, oversized input and returned canonical project mismatch).
- QIC selected tab aria state in qic-visual.tsx; ISC grouped observation/definition indexes, memoized projection and overlap computation, local 40-item pagination preserving full filtered date domain; KAC indexed dependency lookups. visual-workspace.tsx optional method/output error boundary retains canonical records navigation. Existing limits unchanged.
- Dedicated .github/workflows/preview31k-validation.yml, playwright.preview31k.config.ts, e2e/preview31k-responsive.spec.ts, tests/preview31k-hardening.test.ts, tests/preview31k-integrated-fixture.sql, tests/preview31k-postgres-integration.test.ts. Existing SQL acceptance runner now uses PID-specific disposable DB name and optional loopback-only integrated test. No production writes, new production migration, new npm dependency, new Node collector or report editor changes.
- Commits: 609d3eb4a7ba881bf81f8f5edcae52fe84f02475; b5571b78840a6878427712a79a88472ee27891de; b52ee9d7d6c425c96c2cde156d11cb03d0c8f76c; 8a451b53ba483a25dc9a693793cc9fe030e03739; be4786741e13c219852557de9d33d8392de28990; 8cb7fe0a89fa1093dc7cf9b2aacaab95c79d5ceb.

## Evidence by phase

| Phase | Delivered | Automated evidence |
|---|---|---|
| 0/A | Canonical preflight, shared projection, records/history/output navigation | existing projection/workspace unit tests, owner-scoped DB reads |
| B | Brainstorm boards, groups, evaluation, explicit conversion map | projection/UI tests; real conversion and replay in integrated DB |
| C | KAC matrix, dependency graph, impact and validation | unit/UI; critical assumption mutation and downstream freshness in DB |
| D | QIC separate populations, lineage, scope/review | migration 100 parity, drilldown, token mismatch and RLS; integrated real QIC assessment |
| E | ACH cells, diagnosticity, sensitivity | projection/UI/browser incl. 8x40, real canonical SQL writer |
| F | ISC timeline, independent observation/coverage/trigger, feedback | unit/UI, append-only SQL, historical definition, bounded timeline |
| G | Judgment role basis, map, comparison | unit/UI/browser and exact saved basis DB checks |
| H | Overview, method selection, explicit investigation graph | projection/UI/browser and canonical count/relationship checks |
| I | Portable SVG, PNG, JSON, HTML | actual 24 files across methods, schema and injection tests |
| J | Exact history and immutable output store | SQL upgrade/erasure, API mocks, real downloads and integrated 6 full packets |
| K | Security/performance/responsive hardening and integrated release gate | this report |

## Tests and actual results

- Earlier complete K verify run [47371760829](https://github.com/CenkCTI/CIP/actions/runs/47371760829), commit b52ee9d: 5/5 hardening tests, full regression **1629 passed, 13 skipped**, 257 files passed/6 skipped; typecheck, lint (0 errors, 45 existing warnings), production build passed. One skipped test is the explicitly gated real PostgreSQL integration, separately executed in the database job. Initial combined browser suite: 17 passed, 3 failed due to missing QIC selected-tab accessibility state; fixed in 8a451b5. Initial DB guard rejected a literal-dollar database name; fixed in be47867 without relaxing loopback/name checks.
- [Integrated PostgreSQL run 47372449205](https://github.com/CenkCTI/CIP/actions/runs/47372449205), commit be47867: fresh and upgrade both passed all migrations and canonical D–J SQL checks, including pre-existing journal reconstruction and isolated project erasure. Integrated fixture and one end-to-end database/renderer test passed in each mode (846 ms and 836 ms for the test body). Six full-schema frozen outputs, KAC mutation, dependency warnings, unchanged original payload/SVG, a seventh newer output, second-owner rejection. [Canonical export files](https://github.com/CenkCTI/CIP/actions/runs/47372449205/artifacts/15858279534) contain real JSON/SVG/HTML files from isolated canonical records, not screenshots or mock storage.
- The previous ISC UI assertion held a detached DOM region after filter-triggered pagination remount; test now queries the mounted region (8cb7fe0), retaining the expected one observation. This is a test update to the intended UI lifecycle, not removal of the filter assertion.
- Latest code + test commit 8cb7fe0a89fa1093dc7cf9b2aacaab95c79d5ceb: [final acceptance run 47373109115](https://github.com/CenkCTI/CIP/actions/runs/47373109115), observed at report cutoff: verify failure, browser success, postgres success. Check that run for final conclusions, not a prior green check.
- Earlier complete browser evidence for I: [24 real export files](https://github.com/CenkCTI/CIP/actions/runs/47364695973/artifacts/15855664002); J: [frozen output files](https://github.com/CenkCTI/CIP/actions/runs/47368264348/artifacts/15856578965). First K browser evidence [47371760829 artifact](https://github.com/CenkCTI/CIP/actions/runs/47371760829/artifacts/15860181053) includes failure evidence; it is not a clean acceptance artifact. Final K browser job uploads its own screenshots, viewport measurements and downloads.
- Legacy Phase 2.1A job [47372449582](https://github.com/CenkCTI/CIP/actions/runs/47372449582) failed before tests because PostgreSQL cluster '16 main' does not exist. This pre-existing infrastructure problem is not represented as a product regression or a passing test; do not silently disable the job. The dedicated K DB job uses its own PG16 service.

Commands in dedicated CI: npm ci --no-audit --no-fund; npm test -- tests/preview31k-hardening.test.ts; npm run typecheck; npm run lint; npm test; NEXT_TELEMETRY_DISABLED=1 npm run build; npx playwright install --with-deps chromium; npx playwright test --config=playwright.preview31k.config.ts; bash scripts/test-preview4b-postgres.sh fresh and upgrade with PREVIEW31K_INTEGRATION=1 on isolated local PG16 service. Full test suite does not require real database credentials; integrated test runs separately in both database modes.

## Performance evidence and limits

Canonical bounds inspected in migrations 086, 089, 090, 092: 300 ideas, 200 assumptions, 100 active signposts, 8 active ACH hypotheses, 40 active evidence rows, 320 active intersections, 600 total entries. Existing graph bounds and lazy/progressive rendering retained. Near-limit synthetic projection tests pass; initial isolated targeted run measured SB/600 records including assertions 63.3 ms, KAC/200 assumptions 11.2 ms, ISC/100 signposts+500 observations and ACH/320 cells together 25.5 ms. Full-suite concurrent run measured 119.7, 21.7, 47.6 ms respectively. These are CI JS projection/validation timings, not browser rendering, network, DB latency or a production SLA. 5-second regression guard is intentionally broad. No per-cell network requests. ISC pages 40 items retaining full filtered date range/overlap. Real large project DB query plans, end-to-end latency and exhaustive accessibility audit remain pending.

Responsive Chromium suite covers 1366x768, 1920x1080 and 390px mobile with keyboard tabs, selected semantics, document width, panel toggles, screenshots and recorded metrics. Existing browser E/G/H/I/J checks cover matrix scrolling, roles, overview and actual downloads. Current final browser result is the linked run status above. Automated checks are not a manual contrast/focus or screen-reader review; no claim of WCAG certification.

## Integrated scenario coverage (spec section 82)

The isolated fixture uses exactly one named synthetic Investigation, source/asset/annotations, question, evidence, 147 failed attempts and one success, svc_backup, SRV-FILE-01 and documentation-range 203.0.113.42. Ownership and post-authentication activity unknown; no actual compromise conclusion. The fixture and test use real canonical writers, PostgreSQL owner/second-owner roles, QIC RPC, exact history and renderer. Demo remains separate in-memory fixtures, not a database write.

| Steps | Current evidence |
|---|---|
| 1–6 | Real question/source/annotations/quality/evidence, SB session and alternatives in DB |
| 7–9 | SB group/map/evaluation unit and demo UI; canonical idea decisions in DB |
| 10 | Real hypothesis/gap/requirement conversion, replay in DB |
| 11–15 | KAC critical assumption and role refs in DB; matrix and dependency graph unit/demo |
| 16–19 | Real QIC scope, quality and explicit CITES lineage drilldown, assessment in DB; dashboard unit/demo |
| 20–24 | Real ACH hypotheses/evidence and all four cell states plus missing; diagnosticity/sensitivity unit and browser |
| 25–27 | Real signpost and distinct coverage observations; timeline/dashboard unit/demo |
| 28–30 | Real judgment with all five linked sessions and basis roles; argument map unit/browser |
| 31 | Overview canonical SQL and unit/browser; no claim integrated authenticated overview inspected |
| 32–37 | Six full-schema snapshots in DB, actual files; canonical assumption change, freshness, immutable old payloads/SVG, newer seventh snapshot |
| 38 | Exact history, saved revision comparison and original navigation exercised separately; real browser navigation pending |
| 39 | Actual PostgreSQL second-owner RLS rejection and API guard tests; second real Supabase login pending |
| 40 | Broad regression and production build evidence; manual Investigation/report browser smoke pending |

This is a composed integration and UI test suite, not a single authenticated 40-step browser execution. No authorized development account pair or disposable Supabase endpoint was available. Do not mark the missing browser acceptance complete.

## Security / migration disposition

See SECURITY_AND_EXPORT and ANALYTICAL_OUTPUT_CONTRACT. Live read-only PostgreSQL 17.11 catalog: six canonical structured tables RLS enabled; migration 100 QIC drilldown and migration 101 frozen table absent. No live DDL or writes. Both new migrations passed isolated fresh/upgrade; pre-existing history and isolated erasure verified. Legacy workflow install failure and baseline KnowledgeGraph deletion risk are tracked separately. Migration approval, ledger reconciliation and actual authenticated environment test are P0 release gates. No guarantee that redaction catches every secret; human review required.

## Manual release checklist (authorized isolated Supabase only)

1. Provision an explicitly approved non-production Supabase environment with synthetic users A/B and no copied real data. Confirm endpoint and project ID before any command. Reconcile migration ledger against main, then install approved migrations 100 and 101 in order; run existing disposable fresh/upgrade tests. Configure server-only service role through deployment secrets, never browser-exposed config; verify authenticated access and no direct table write permissions.
2. Run the exact PR code on that environment. Log in as A. Create Suspicious Authentication Activity; enter the 147/1 observations, question, source, annotations, quality grades and evidence through existing Investigation tools. Open /projects/<project>/analysis. Create SB, group/evaluate ideas using keyboard or controls, inspect affinity/convert to canonical hypotheses, gaps/requirements. Open generated records and verify IDs/roles and revision.
3. Create KAC, link support/contradiction and critical assumption; inspect matrix and dependencies. Create QIC, choose scope, inspect separate source/annotation/assertion populations and explicit lineage, save dimension; confirm counts against records. Create ACH with three hypotheses, all four states and one missing cell; inspect diagnosticity and reversible exclusion; save a changed cell with rationale. Create ISC with distinct coverage, attempt invalid negative, record valid observation and inspect historical definition. Create judgment with explicit sessions and evidence roles, review and compare versions; inspect Investigation overview.
4. For each of six methods, open Output and generate actual SVG/PNG/JSON/HTML; check legends, selected record population, limitations, scope, revision, safe filename and no active content. Open History via workbench, select saved revision, preview then confirm frozen output. Reopen /projects/<project>/analysis/frozen, compare stored IDs/fingerprints and rendered content before/after page reload. Change KAC assumption and relevant evidence or quality; confirm live revision and applicable Review Required without rewriting old content. Generate new snapshot and inspect both histories. Navigate original record/revision links, including unavailable or archived records.
5. Log in as B in a separate browser context. Verify A's Investigation, source, sessions, judgment, history, frozen output and API access denied; attempt copied IDs and cross-project references, including another project owned by A (scope mismatch). Verify no private payload in errors/network response. Verify service-only frozen RPC not callable by B or A directly. Check unauthenticated access, stale revisions, replay and conflicting edits. Verify private no-store. Delete only synthetic disposable project and check expected cascade; never run destructive checks on live data.
6. At 1366x768, 1920x1080 and 390px review keyboard navigation, focus, contrast, long text, non-color meaning, local scrolling, panel collapse, error/loading/empty states, drag-free operation and near-limit data. Record screenshots and actual browser/server latency. Open existing Investigation and report pages, create and review a synthetic report/version, confirm no regression. Archive evidence and sign off each of the 40 steps. Only then consider merge/release approval.

**Next task:** resolve any final CI failure, complete the above authenticated acceptance and approved migration readiness review; await explicit owner merge authorization. P1 optional enhancements deferred. No automatic merge or production deployment.


## Final hardening checkpoint

- Completed [47373109115](https://github.com/CenkCTI/CIP/actions/runs/47373109115): **20/20 Chromium tests passed**, both disposable DB modes and real six-method integration passed. [Browser evidence (screenshots, measurements, files)](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15859238333); [canonical export artifact](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15858314824). Near-limit target 5/5, measured 95.9 ms SB/600, 13.3 ms KAC/200, 34.8 ms ISC/600 + ACH/320. Verify stopped at React Compiler manual memoization lint error.
- Fix `a4038c4cfca261521e1ef8cd9973a2c1d4bab36d`: removed the redundant inner Timeline useMemo chain; parent filtered-lane memo, grouped overlap/indexing and 40-item pagination retained. A–F targeted regression, TypeScript and lint passed after fix. No functional or migration change.
- [Final code CI 47374177191](https://github.com/CenkCTI/CIP/actions/runs/47374177191) at checkpoint: browser success, verify in_progress, postgres in_progress. Final code targeted tests, TypeScript and lint passed; full-suite/build conclusion not yet observed.
- Vercel code preview READY: https://cip-8by40xsf0-cengo1.vercel.app/preview31-demo. Preview only, no production deployment. Live migration and actual authenticated isolated Supabase acceptance remain mandatory release blockers. PR stays Draft; no merge.
