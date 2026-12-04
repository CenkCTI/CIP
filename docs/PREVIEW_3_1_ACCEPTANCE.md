# PREVIEW-3.1 acceptance

## Phase 3.1A targeted automated checks

Run from the checked-out PR branch:

    npm ci --no-audit --no-fund
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx
    npm run typecheck
    npm run lint
    NEXT_TELEMETRY_DISABLED=1 npm run build

The dedicated GitHub Actions workflow runs the same commands. Synthetic fixtures cover deterministic projection, identity deduplication, explicit relationships, unavailable/empty/archived records, conflicting and cross-session inputs, pinned/current provenance, graph and group contract validation, bounded projections, local search and selection, existing edit/history slots, output preview and isolated graph rendering failures.

## Authenticated browser acceptance (pending)

Use a disposable authorized Supabase environment, never production data. Create a synthetic Investigation and at least one session per method. Add material and valid analytical records through existing forms.

- Open Visual and select records from different kinds. Verify exact inspector revision, rationale, material context and review state against Records mode.
- Open a saved idea beyond the first page, an assumption, QIC dimension, ACH cell, signpost observation, finding and material reference from the inspector. Verify the original editor or immutable record is reached, with no revision change until an explicit save. Verify existing conversion/judgment links and legacy hash links.
- Test search, record type, reset, grouping, graph selection, graph scope, zoom/pan/fit, accessible graph links, panel collapse, expansion, and empty/unavailable states. Compare the session revision before and after presentation-only actions.
- Review Output preview scope, filter disclosure and pagination. Open History and verify the actual journal and pagination. No download or frozen-output claim at this phase.
- Test 1366x768, 1920x1080 and about 390px mobile width, keyboard navigation, focus, contrast and local scrolling. Exercise a near-limit 300-idea session and 8x40 ACH matrix. Measure actual render performance.
- With a second test account, attempt unauthorized session and reference access. Verify project-scoped rejection and no leakage through the projection. Existing owner-scoped reads are reused; the actual multi-account browser scenario is not established by unit tests.

Later phases append method-specific acceptance; the full synthetic Investigation scenario, frozen exports and fresh/upgrade migration acceptance remain final integration work.


## Phase 3.1B targeted automated checks
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx tests/preview31b-projection.test.ts tests/preview31b-ui.test.tsx
    npm run typecheck
    npm run lint
    NEXT_TELEMETRY_DISABLED=1 npm run build

The dedicated workflow adds tests for grouped/state counts, deterministic order, preserved canonical references, rationale rules, distinct relationship roles, pinned origin text, six destination paths, unavailable/archived data, cross-session rejection, 300-idea map bounds, quick creation, drag and canonical refresh, conflict handling and exact retry, and read-only outputs.

### 3.1B authenticated browser checklist (pending)
Use an isolated authorized disposable database and two test users. In the synthetic Suspicious Authentication Activity Investigation, create an SB session and multiple provisional ideas across all seven categories. Verify quick keyboard submission, card/inspector selection, optional group creation, search and exact counts against Records. Drag one card to another group, use keyboard editor to move/reorder another, reload and verify persistence, and force a revision conflict from another tab to confirm original board remains unchanged. Test all four evaluation states, reject missing/short rationale, and verify saved evaluation after reload. Link a material and related idea, inspect focused Affinity Map including node selection, pan/zoom/fit and collapsed/expanded states. Convert through the existing canonical form to all six supported targets; inspect destination state, origin revision, original statement and exact link, edit the original idea and confirm prior conversion text remains unchanged; retry a conversion and verify no duplicate target. Archive a source idea or destination in the isolated test where supported and verify history/unavailability. Open four Output views with filters and compare actual saved scope/limitations/counts. Check that view changes do not increment the session revision. Test 300 ideas, mobile/desktop viewports, keyboard controls, drag/drop failure and second-account isolation. Final frozen exports are later phases.


## Phase 3.1C targeted verification
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx tests/preview31b-projection.test.ts tests/preview31b-ui.test.tsx tests/preview31-demo.test.tsx tests/preview31c-projection.test.ts tests/preview31c-ui.test.tsx
    npm run typecheck
    npm run lint
    NEXT_TELEMETRY_DISABLED=1 npm run build

### 3.1C authenticated acceptance (pending)
Use an isolated authorized disposable database and two test accounts. In the synthetic Suspicious Authentication Activity Investigation, create KAC assumptions spanning all canonical categories and assessment states, with a critical untested source-identity assumption. Link supporting and contradicting material, a canonical hypothesis, and a related SB session; create an ACH assumption reference to the critical assumption and a judgment with KAC/ACH session basis. Create unrelated ACH and judgment records to verify they are not falsely linked. Create or link a collection gap and requirement using the contextual feedback action. Verify counts, cell selection, filters, date categories, matrix/Records identity, exact graph roles, intermediate session nodes, zoom/pan/fit, accessible selection, pinned revisions, impact inspector and real destination links. Save an INVALIDATED assessment through the canonical editor, reload, verify matrix movement, ACH and judgment canonical review warnings, unchanged unrelated records, and original revision history. Ensure supported is not inferred, collection status remains unchanged, and filters/graph interactions do not create revisions. Exercise four live outputs, incomplete data, 200 assumptions, desktop/mobile viewports and second-account rejection. The preview-only KAC demo simulates this workflow locally but is not authenticated acceptance.


## Phase 3.1D targeted verification
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx tests/preview31b-projection.test.ts tests/preview31b-ui.test.tsx tests/preview31-demo.test.tsx tests/preview31c-projection.test.ts tests/preview31c-ui.test.tsx tests/preview31d-projection.test.ts tests/preview31d-ui.test.tsx
    npm run typecheck
    npm run lint
    NEXT_TELEMETRY_DISABLED=1 npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade

Both disposable PostgreSQL runs include tests/preview31d-postgres-acceptance.sql and the original 088 snapshot body for exact legacy parity. Authenticated browser acceptance (pending): on a disposable DB with migration 100 installed, create or select canonical sources, annotations and assertions including a repeated source and reviewed citation/independence, assess F/6 and leave distinct unassessed records, modify provenance and archive a source, verify distributions and all grade/stale/unavailable page totals. Confirm annotation grade 1 cannot be assigned. Inspect all seven dimension cards and preserved historical snapshot; change scope and confirm comparison warning. Verify actual lineage edge selection, review timestamps, source claim link and absence of inferred independence. Exercise 20-row pagination, invalid input, changed scope/token, 500-page cap, second-account rejection, four read-only live outputs and responsive keyboard/browser behavior. No live migration or authenticated browser test has been completed.


## Phase 3.1E acceptance
    npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx tests/preview31b-projection.test.ts tests/preview31b-ui.test.tsx tests/preview31-demo.test.tsx tests/preview31c-projection.test.ts tests/preview31c-ui.test.tsx tests/preview31d-projection.test.ts tests/preview31d-ui.test.tsx tests/preview31e-projection.test.ts tests/preview31e-ui.test.tsx
    npm run typecheck
    npm run lint
    npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade
    npx playwright install --with-deps chromium
    npx playwright test --config=playwright.preview31e.config.ts

Canonical fixture exercises all four cell states, invalid rationale, saved cell update, journal snapshot, stale hypothesis guard, immutable evidence revision and second-account RLS. Synthetic browser checks desktop keyboard/cell edit, sensitivity restoration, all five outputs, no API writes, mobile 390px local scrolling/sticky headers and 320 intersections. Browser job status at report cutoff: in_progress. Authenticated disposable database browser acceptance remains pending: create at least three M2A alternatives, add evidence with quality provenance and assumption link, save all consistency states, revise evidence/hypothesis and confirm warnings without changes, review parents and save new cell, inspect revisions and reject foreign account. Exercise real near-limit data and benchmark performance. No production writes or migration required by ACH.


## Phase 3.1F acceptance
    npm test -- tests/preview31f-projection.test.ts tests/preview31f-ui.test.tsx
    npm run typecheck
    npm run lint
    npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade

Verified fixture semantics: chronological event/record ordering, overlapping windows, no-record vs UNKNOWN vs negative, exact old definition, absent history, invalid negatives including missing monitoring source, append-only observation, collection feedback origin, revision preservation and owner isolation. Real authenticated browser acceptance pending: create signposts and monitoring refs, add observations with overlapping windows and independent states, revise definition, select history and verify original observation revision, append valid negative with coverage and reject invalid negative, navigate feedback and create requirement with correct origin, test second account and narrow viewport. No production writes.


## Phase 3.1G acceptance
    npm test -- tests/preview31g-projection.test.ts tests/preview31g-ui.test.tsx
    npm run typecheck
    npm run lint
    npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade
    npx playwright install --with-deps chromium
    npx playwright test --config=playwright.preview31g.config.ts

Fixture verifies saved role population and separation of direct/context/secondary edges, exact historical basis, canonical review and dependency mutation, immutable confidence/statement, unknown comparison and cross-owner rejection. Synthetic Chromium final run status at cutoff: success. Authenticated acceptance pending: create multiple SAT sessions and material/finding/hypothesis/gap basis, save DRAFT then IN_REVIEW and REVIEWED using existing editor; inspect role graph and context, change relevant dependency, verify Review Required and unchanged historical statement/confidence, compare two saved revisions and navigate original records, second-account rejection, narrow viewport and near-limit graph. No production writes or migration needed for G.


## Phase 3.1H acceptance
    npm test -- tests/preview31h-projection.test.ts tests/preview31h-ui.test.tsx
    npm run typecheck
    npm run lint
    npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade
    npx playwright install --with-deps chromium
    npx playwright test --config=playwright.preview31h.config.ts

SQL fixtures validate saved relationship scope, exact counts, collection feedback target lifecycle and owner isolation. Projection tests cover isolated/foreign records, current judgment version, bounded graph and full fixture metric counts. Desktop/mobile synthetic browser initial run passed; final rerun success. Authenticated acceptance pending: create multiple SAT sessions with a linked question and explicit relationships; create a hypothesis, reviewed judgment and collection feedback, compare project-wide counts against canonical queries; open selected nodes and method creation form; verify disconnected records and partial scope; resolve linked gap and verify outstanding count changes without deleting feedback; second-account and large-project latency verification. No production writes or migration required by H.


## Phase 3.1I acceptance
    npm test -- tests/preview31i-output.test.ts tests/preview31i-ui.test.tsx
    npm run typecheck
    npm run lint
    npm run build
    npx playwright install --with-deps chromium
    npx playwright test --config=playwright.preview31i.config.ts

Final Chromium run passed 6/6, creating and inspecting 24 real files; artifact https://github.com/CenkCTI/CIP/actions/runs/47364695973/artifacts/15855664002. Tests validate actual file signatures, nonempty pixels, dimensions, revision and record/exclusion population, output identity, no active markup, no API writes, confirmation and preview invalidation. Unit fixtures exercise all methods, redaction/escaping, manual exclusion, theme semantic equality, bounds and unavailable source. Authenticated acceptance pending: navigate actual owned projects, compare selected output to canonical saved revision and dependency provenance, verify second-account denial, inspect visual readability and near-limit cases. Browser export is local, no server write or new migration.


## Phase 3.1J acceptance
    npm test -- tests/preview31j-history.test.ts tests/preview31j-ui.test.tsx tests/preview31j-http.test.ts
    npm run typecheck
    npm run lint
    npm run build
    bash scripts/test-preview4b-postgres.sh fresh
    bash scripts/test-preview4b-postgres.sh upgrade
    npx playwright install --with-deps chromium
    npx playwright test --config=playwright.preview31j.config.ts

First complete J run passed 100 targeted tests and 4 Chromium downloads. Selection provenance DB fresh/upgrade passed; final pre-existing journal/erasure run status: postgres in_progress, verify success. Latest J verify/browser: verify in_progress, browser in_progress; API mock acceptance targeted passed. Actual authenticated integration remains open: install approved migrations in disposable verified environment, verify service-only writer configuration, create and inspect frozen SB/KAC/Judgment outputs through real routes, refresh from DB, mutate canonical source, verify frozen stored packet/fingerprint unchanged and current warning, cross-project and second account rejection, validate erasure and near-limit behavior. Do not apply unverified remote migration.


## Phase 3.1K acceptance
Dedicated CI: .github/workflows/preview31k-validation.yml. Full commands, observed outcomes, 40-step coverage map, synthetic evidence and exact outstanding authenticated manual checklist: [FINAL_ACCEPTANCE](PREVIEW_3_1_FINAL_ACCEPTANCE.md). Integrated fresh/upgrade full frozen packets passed at commit be47867. Latest K acceptance run 47373109115: verify failure, browser success, postgres success. Real authenticated remote environment acceptance and migration approval are not complete. Do not merge without explicit owner approval.


## Final hardening checkpoint

- Completed [47373109115](https://github.com/CenkCTI/CIP/actions/runs/47373109115): **20/20 Chromium tests passed**, both disposable DB modes and real six-method integration passed. [Browser evidence (screenshots, measurements, files)](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15859238333); [canonical export artifact](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15858314824). Near-limit target 5/5, measured 95.9 ms SB/600, 13.3 ms KAC/200, 34.8 ms ISC/600 + ACH/320. Verify stopped at React Compiler manual memoization lint error.
- Fix `a4038c4cfca261521e1ef8cd9973a2c1d4bab36d`: removed the redundant inner Timeline useMemo chain; parent filtered-lane memo, grouped overlap/indexing and 40-item pagination retained. A–F targeted regression, TypeScript and lint passed after fix. No functional or migration change.
- [Final code CI 47374177191](https://github.com/CenkCTI/CIP/actions/runs/47374177191) at checkpoint: browser success, verify in_progress, postgres in_progress. Final code targeted tests, TypeScript and lint passed; full-suite/build conclusion not yet observed.
- Vercel code preview READY: https://cip-8by40xsf0-cengo1.vercel.app/preview31-demo. Preview only, no production deployment. Live migration and actual authenticated isolated Supabase acceptance remain mandatory release blockers. PR stays Draft; no merge.
