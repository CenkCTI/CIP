# PREVIEW-6 · Global Technical Intelligence & Situational Awareness

- Current phase — 6K.4 responsive layout adjustments implemented; browser and CI acceptance pending. Next 6L.1.
- Completed — 6.0 architecture and data audit, commit `b0277b1a8bc6`.
- Branch — `feature/preview-6-global-techint` from `main` at `8e29bd211a7f`.
- Draft PR — [#111](https://github.com/CenkCTI/CIP/pull/111). Continue here. No merge or deployment.
- Changed — [capability matrix](PREVIEW_6_ARCHITECTURE_AUDIT.md), `src/lib/baykush-node/global-contract.test.ts` and this handoff. Runtime chart, measurement panels, table and route states updated in 6A.1–6A.4.

## Decisions to preserve

Keep the authenticated Node Global View separate from local priority and the public synthetic demo. Use the existing server-only GET client and validated v1 models. Leave BAYKUSH-Intel-Node read-only. Reuse typed React SVG and CİTEM styles. Add no chart package in 6A.

18 registry keys matched (7 vulnerability, 4 malware/IOC, 7 routing). Only 11 core keys request comparisons. Accept Node status and null percentages. Never sum distinct buckets or EPSS snapshots. Keep missing, partial and true zero distinct. Do not equate reports with attacks or geographic observations with attribution. UTC event dates, receipt times and historical discovery have different meanings. The changes endpoint emits FACT rows only (KEV additions among these 18). Never derive global totals from bounded pages.

## Validation and blockers

- 24/24 targeted Vitest tests passed across client, routing, queries, global-contract and node-series-chart. Targeted strict TypeScript with Next.js types and ESLint on the new test passed in a focused workspace.
- Node runtime configuration was unavailable. No live API check, production acceptance, full build or E2E run. This does not block synthetic component tests.

## Next action · 6A shared visual foundation

Start with `src/components/techint/node-series-chart.tsx`, its test and `src/lib/baykush-node/measurement-schema.ts`. Preserve the existing chart entry point and revision links. Create deterministic typed fixtures and shared UTC and numeric formatters first. Test zero, null, partial coverage, very small and large values, and narrow layouts.

Build reusable panels, time series, bars, comparisons, sparklines, metrics, coverage timeline, data table, detail drawer, source status and loading/empty/error states where applicable. Include human titles, units, source, UTC axes, grid, legend, keyboard-accessible tooltips, gaps, expand view and an equivalent table. Keep the charcoal and muted amber design. Validate, commit, update this file and the same draft PR, then stop after 6A.

Remaining sequence — 6B navigation and presentation, 6C overview, 6D vulnerabilities, 6E malware and IOC, 6F infrastructure, 6G discovery and entity correlation, 6H geography, 6I changes and provenance, 6J sources and reliability, 6K public demo and UX, 6L final acceptance.

## 6A incremental progress

- 6A.1: visual-format.ts, visual-format.test.ts and node-series-fixture.ts added. Formatter integrated in 6A.2. CI pending.
- 6A.2: interactive chart, UTC axes, pointer and keyboard bucket exploration, expand view and component tests implemented. CI and narrow viewport acceptance pending.
- 6A.3: measurement-visuals.tsx adds latest-returned-bucket KPI, complete-only sparklines (no gap interpolation), returned-bucket coverage timeline and Node-computed comparison cards. Integrated into NodeSeriesChart and NodeGlobalView, including UTC status timestamps and explicit UNKNOWN source coverage. Added five component test cases. CI pending; no global totals inferred.
- 6A.4: equivalent UTC measurement table (20 rows per page), explicit missing values, inspectable inline bucket detail with revision and provenance, route-level loading and error/retry states, source/core empty states, three table tests, and targeted PREVIEW-6 GitHub Actions workflow. No merge or deployment.

## 6A acceptance gates

- Code implementation is complete for the four incremental steps. Dedicated visual-contract CI passed on 0546d3e (run 52024196671); new commits require revalidation; full build, narrow viewport and live Node acceptance remain unverified.
- Inline accessible details are used instead of an overlay drawer; a separate drawer or UI refinement may be considered in 6B.
- Source-key mapping and any additional measurement-specific presentation are deferred to the domain lanes; retain returned semantics and do not infer missing data.
- Stop here before 6B until acceptance results are reviewed.

## 6B progress
- 6B.1: in-page navigation and section anchors for seven existing domains; active range accessibility and wrapping. Geography remains deferred to 6H. Existing global page and NodeGlobalView reused; no new API calls. CI pending.
- 6B.2: three linked domain summary cards showing returned series counts or unavailable, source health moved below analytical lanes, responsive min-width safeguards. No activity totals inferred.

- 6B.3: shared GlobalControls with UTC range links, hash-aware active section, preserved section on range changes and unavailable mode. CI pending.

- 6B.4: three navigation regression tests added to dedicated visual-contract workflow. Browser viewport and live Node acceptance remain pending. No merge or deployment.

## 6C progress
- 6B dedicated CI passed: run 52025038445. General acceptance still pending at review.
- 6C.1: latest returned bucket overview with units, UTC bounds, coverage, semantics and lane links. No cross-metric aggregation. New CI pending.
- 6C.2: Node-computed nonzero available comparisons, absolute and percentage change, current/previous UTC bounds, zero-baseline guard, unavailable count and lane links. No cross-metric severity ranking.
- 6C.3: latest returned bucket coverage counts, explicit missing lane warnings, source freshness and last successful collection UTC. No inferred analytical confidence score or global coverage percentage.
- 6C.4: five overview regression tests included in dedicated CI; live Node and browser acceptance remain pending.
- Next: 6D vulnerabilities after review.

## 6D progress
- 6C dedicated CI passed: run 52027940896. General acceptance pending at review.
- 6D.1: five source-specific groups, navigation, explicit semantic limitations and missing-series states; unknown keys preserved. Existing chart and comparison components reused.
- 6D.2: KEV, EPSS dataset coverage and NVD review cards with latest bucket, UTC, coverage and source anchors; no individual risk scoring.
- 6D.3: source-specific Node period comparisons, UTC bounds, missing comparison states and source history links; reused shared comparison semantics.
- 6D.4: four vulnerability regression tests added to dedicated CI; live/browser acceptance pending.
- Next: 6E Malware & IOC after review.

## 6E progress
- 6D dedicated CI passed: run 52029691559; live acceptance pending.
- 6E.1: four source groups with separate navigation, semantic limits and missing-series states; unknown keys preserved.
- 6E.2: four observation cards with latest bucket, unit, UTC, coverage, analyst review guidance and source anchors; no attack counts or risk ranking.
- 6E.3: source-specific Node period comparisons with shared comparison semantics, missing-data states and history links; no cross-source aggregation.
- 6E.4: five malware regression tests included in dedicated CI; live/browser acceptance pending.
- Next: 6F Internet Infrastructure after review.

## 6F progress
- 6E dedicated CI passed: run 52030359126; Phase 2.1A, Stage 3 and PREVIEW-5 CI passed. Live NODE gates skipped.
- 6F.1: existing routing lane retained; section navigation, shared UTC formatting and independent empty states added.
- 6F.2: latest returned BGP update, announcement and withdrawal bucket cards with UTC, coverage, units and review guidance; no inferred attacks or outages.
- 6F.3: expose distinct announced and withdrawn prefix series alongside distinct observed prefixes and origin ASNs; per-bucket semantics and capture-profile comparison caveats.
- 6F.4: four routing regression tests included in dedicated CI; live/browser acceptance pending.
- Next: 6G Discovery & Entity Correlation.

## 6G progress
- 6F dedicated CI, PREVIEW-5, Phase 2.1A and Stage 3 passed; live NODE gates skipped.
- 6G.1: existing Discovery Workbench now exposes section navigation and returned-row counts (not totals), independent unknown/empty states, UTC times and selected range. Two regression tests included in dedicated CI. No Node API or database changes.
- 6G.1 dedicated CI passed (run 52256702514), as did PREVIEW-5, Phase 2.1A and Stage 3; live NODE gates skipped.
- 6G.2: exact canonical subject review with type-specific guidance, range-preserving return links (navigation only), bounded routing row counts and UTC bucket bounds, independent degraded states. Seven regression cases added to existing CI test file. No API or database changes.
- 6G.2 dedicated CI passed (run 52267389540), as did PREVIEW-5, Phase 2.1A and Stage 3; live NODE gates skipped.
- 6G.3: related record identity, bounded distinct source/origin counts, continuation notice, returned directed lineage edges and geographic basis, temporal precision and policy revision. Four regression cases added. No inferred relationships or API changes. Related-record continuation is disclosed, not fetched by the UI.
- 6G.3 dedicated CI passed (run 52268431916); general CI still running at review; live NODE gates skipped.
- 6G.4: four mocked page integration tests cover authentication before data access, invalid range, independent failure, exact catch-all canonical subject and IP-only routing. Dedicated CI now also triggers on Discovery route changes. Live Node, browser and related-record pagination acceptance remain open.
- Next: 6H Geography after CI.

## 6H progress
- 6G.4 dedicated CI passed (run 52268691167), as did PREVIEW-5, Phase 2.1A and Stage 3; live NODE gates skipped.
- 6H.1: existing Discovery geography section exposes separate observed infrastructure, reported target and reported activity classes. Selected class is validated and requested once, retained with range changes, and mismatched payloads remain unknown. Three integration regression cases added. No new endpoints or geolocation inference.
- 6H.1 dedicated CI passed (run 52274339010); general CI still running at review; live NODE gates skipped.
- 6H.2: accessible country distribution table with all returned rows, deterministic entity-count ordering, relative bars against largest returned value, exact source and origin counts, empty/zero handling and no global share or additive totals. Three regression cases added. No geographic map assets or new API calls.
- 6H.2 dedicated CI passed (run 52274718366); general CI still running at review; live NODE gates skipped.
- 6H.3: separate historical assertions from current snapshots, preserve observation precision, show independent assertion record UTC time, location codes and assertion ID; disclose 50-row bound and missing country-aggregate provenance. Three regression cases added. No inference of historical location from current snapshots or unvalidated provider data.
- 6H.3 dedicated CI passed (run 52275017655); general CI still running at review; live NODE gates skipped.
- 6H.4: eight regression cases check schema rejection, all three exact geography classes and UTC HTTP windows, encoded entity geography reads, nonempty country distribution, independent geography failure and entity temporal grouping. Existing dedicated CI includes both test suites. Live Node and browser acceptance remain open; no geographic map fabricated.
- Next: 6I Changes and provenance after CI.

## 6I progress
- 6H.4 dedicated CI passed (run 52275840785), Phase 2.1A and Stage 3 passed; live NODE gates skipped. PREVIEW-5 full suite had one failure in tests/knowledge-graph-layout.test.tsx (reset DELETE failure layout assertion; 1778 tests passed). Failed verify job rerun requested, outcome pending. No graph changes in this phase.
- 6I.1: shared factual change preview and full feed, returned-page bounds, date-only versus instant UTC, generated time, entity/revision identity, exact numeric values, independent unavailable/empty states and range navigation. Four regression cases added to dedicated CI. Continuation disclosed but not fetched; facts only, no inferred incidents.
- 6I.1 dedicated CI passed (run 52278051568); general CI still running at review; 6H.4 failed verify job rerun still in progress.
- 6I.2: verified the Node measurement API accepts time bounds, limit and opaque cursor (not measurement filter). Added current-returned-page measurement filtering, validated cursor and fixed UTC window, next/first page links, reset on range change, independent no-match state and five regression cases. No Node mutation, no global filtering claims.
- 6I.2 dedicated CI passed (run 52278577218); general CI still running at review. The previous 6H.4 PREVIEW-5 failed verify rerun passed (run 52275840771).
- 6I.3: fact entity type and creation time, explicit fact vs bucket revision distinction, authoritative Node bucket measurement/revision, calculation and knowledge times, fingerprints and allowlisted input references instead of raw JSON; navigation context remains explicitly unverified and omitted on mismatch. Three new cases; provenance suite included in dedicated CI. Node does not expose a complete historical fact revision chain; no fact IDs sent to bucket provenance.
- 6I.3 dedicated CI passed (run 52279281960); general CI still running at review; live NODE gates skipped.
- 6I.4: eight acceptance cases for authentication before requests, real next-link traversal with anchored window, failed continuation recovery, provenance authorization, unverified zero context, 100-input bound, exact HTTP endpoint and rejection of over-limit responses. Existing dedicated CI runs all suites. Live Node, browser, full historical fact chain and immutable pagination snapshot remain unverified/unavailable; no new API or database changes.
- Next: 6J Sources and reliability after CI.

## 6J progress
- 6I.4 dedicated CI passed (run 52279581451); general CI pending; live NODE gates skipped.
- 6J.1: existing authenticated GET /v1/sources registry joined by exact source key with independently retrieved status. Source class, observation basis, collection mode, semantic limits, version and recovery strategy displayed; registry-only and status-only rows retained. No inferred credibility score. CI pending.

- 6J.1 dedicated CI passed (run 52279885287); general CI pending at review.
- 6J.2: independent status snapshot UTC, last attempt and last success, returned-row health/freshness distributions, unknown states and three regression cases included in dedicated CI. No inferred freshness thresholds or credibility score. Live Node acceptance pending.

- 6J.2 CI still running at review (52280213669).
- 6J.3: separate coverage, availability and historical recovery distributions; returned identity and missing definition/status counts; suppress failed registry/status payloads independently; explicit no-zero-activity and no-confidence-score semantics. Three regression cases added to existing dedicated suite. Live Node acceptance pending.

- 6J.3 dedicated CI queued at review (52280353802).
- 6J.4: six regression cases for exact identity join, dual failure, authentication, independent registry/status success and total failure. Fixed early Global View unavailable gate to preserve successful independent reads. Route tests use mocked Node and non-source visual components; live/browser acceptance pending. Next 6K.1.

## 6K progress
- 6J.4 dedicated CI passed on 1800afc; general CI pending and live gates skipped.
- 6K.1: align navigation with actual section order, remove version suffix from Global View heading, distinguish unavailable source status from zero returned rows, wrap long measurement identifiers and add navigation order regression. No global styling or public demo changes. Browser acceptance pending.

- 6K.1 dedicated CI passed on 510b05d; general CI pending.
- 6K.2: stable navigation return anchor, return links after three analytical lanes, concise observation/coverage review guidance, regression test for return target and degraded guidance. Existing range selection retained; no new API calls. Browser acceptance pending.

- 6K.2 dedicated and general CI passed on cbede62; live gates skipped.
- 6K.3: isolated static synthetic preview on /demo, three independent illustrative bar charts and accessible tables, explicit missing bucket and coverage semantics. Two regression cases included in dedicated CI. No Node/Supabase access or persistence added. Not a full authenticated UI replica; browser acceptance pending.

- 6K.3 dedicated, PREVIEW-5 and Phase 2.1A CI passed; Stage 3 failed, cause not yet verified; live gates skipped.
- 6K.4: responsive demo padding, wrapping actions, bounded cards, adaptive chart grid and mobile section navigation. Static source review only; viewport/browser verification remains open for 6L.3. No deployment.

## 6M redesign
- 6M.0 static CITEM capability audit recorded in docs/PREVIEW_6M_ARCHITECTURE.md. No runtime changes. Upstream records contract and live acceptance pending. Next 6M.1 after approval; 6L final acceptance deferred until redesign is complete.

- 6M.1: seven allowlisted query views, server-side selected panel only, shared UTC anchor, scoped vulnerability/threat queries, range-preserving links and legacy fragment redirect. Overview temporary existing observation/change panels; discovery/profile entry points pending dedicated phases. Source isolation and navigation tests updated. CI and browser pending.

- 6M.1 dedicated CI passed on 8f5dc3c; general CI pending at review.
- 6M.2 compact overview: four independent Node comparison period KPIs, gap-aware sparklines, percentage changes, Discovery new entities and returned source health snapshot; four series in one request and four comparison calls. Factual changes retained below pending 6M.3. Two dashboard regressions added. No unsupported combined totals or news. CI/browser pending.

- 6M.3: verified Node read-api.ts at fd440c6: records filters sourceKey/recordKind/entityId/from/to/cursor/limit; received_at range, UUID descending order, nextCursor. Six source-specific pages of 10 records, validated optional timestamps, sample sorted by receipt time, 12 displayed, independent failure/truncation notice, deterministic comparison developments. Not globally latest; lane links only, no news or Node modifications. Two regression cases added. CI/live pending.

- 6M.4: analytics and four allowlisted source tabs per vulnerability/threat workspace; selected source only queries up to 50 received records, page-local case-insensitive filter, source isolation and truncation notice. No global search, CVSS/EPSS per-CVE claims or pagination yet. Two regression cases added. CI/browser pending.
