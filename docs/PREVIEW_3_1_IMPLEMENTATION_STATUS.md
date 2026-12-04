# PREVIEW-3.1 implementation status

## Phase 3.1.0 — Repository and Dependency Preflight

Date: 2026-12-04.
Status: Preflight completed for remote repository and read-only database inspection; runtime baseline partially validated (no local checkout). No application feature has been implemented in this phase. Owner requested an explicit stop between phases.

### Repository baseline

- Repository: CenkCTI/CIP; main at `5bbda6f8e9ab8711438f9cccc3fafcbe7e0256b2`.
- PR #101 merged into main on 2026-12-04 10:28:28 UTC; merge SHA equals inspected main. No stacked branch is required. Branch `feat/preview-3-1-visual-analytical-workbench` created from that exact commit.
- Open PRs #96 (M2A, original 084 migration) and #85 (AI multilingual/RAG, older 069 migration) remain separate. Their changed filenames include no new migration above 099. The original 084 is already present in main; do not re-import #96 or duplicate its persistence.
- Repository tree was inspected at the pinned baseline, as were AGENTS.md, package.json, PREVIEW-3 architecture/status/acceptance and all six method documents.
- Stack: Next.js App Router, strict TypeScript, Zod 4, Tailwind, Supabase SSR, Vitest/RTL and Playwright. Existing dependencies include @xyflow/react 12.11.2, @napi-rs/canvas 0.1.80, @react-pdf/renderer, pdf-lib, TipTap table extensions. No dependency additions justified at preflight.

### Reuse map and architecture decisions

| Existing implementation inspected | PREVIEW-3.1 reuse |
| --- | --- |
| `src/app/projects/[id]/analysis/[sessionId]/page.tsx` | Owner-checked server data boundary; bounded entries (600), dependencies, revision paging, QIC snapshot and method-specific workspaces. Add a visual presentation layer, not new canonical writes. |
| `src/lib/analysis/structured/schema.ts`, `queries.ts` | Existing Zod schemas, methods and material families, scoped picker, original material links including BEHAVIOR_ASSESSMENT. |
| `src/components/analysis/structured/session-tools.tsx`, `mutation-form.tsx` | Existing entry/archival/material/feedback actions; expected session revision and request replay ID. Keep full records/forms accessible. |
| `brainstorm-workspace.tsx`, `qic-workspace.tsx`, `ach-workspace.tsx`, `signposts-workspace.tsx` (structured components) | Reuse current idea and assumption contracts, canonical QIC snapshot, ACH sensitivity and dependency warning behavior, immutable signpost observations. |
| `src/app/projects/[id]/analysis/page.tsx` | Owner-scoped directory with exact count, search, method/status/review filtering and 30-session pagination; overview in 3.1H. |
| `src/app/projects/[id]/judgments/[judgmentId]/page.tsx`, `judgment-editor.tsx` | Exact version-specific basis, 15-revision history pagination and explicit review state. Historical requested-version fallback to current data needs review in 3.1G/J; do not label a fallback historical. |
| `src/components/canvas/canvas-workspace.tsx` | Existing ReactFlow provider, viewport, zoom and fit-view patterns. Keep analytical projection graphs separate from persisted Canvas scenes; never autosave presentation state as analytical records. |
| `src/components/fusion/fusion-inventory.tsx`, `fusion-document-picker.tsx` | Canonical inventory and bounded document selector. Do not treat a page of inventory as full project totals. |
| `supabase/migrations/202612020097_preview4e_structured_attack_integration.sql` | Owner-checked structured_material_v1 resolves BEHAVIOR_ASSESSMENT to pinned immutable assessment revision; MITRE taxonomy is not confirmed behavior. |
| `src/components/reports/report-editor.tsx`, `src/lib/reports/render.ts` | Existing ATT&CK/Fusion document insertion, autosave, safe HTML/Markdown/PDF rendering and appearance support. Preserve existing report contract. Assess controlled SVG/PNG rendering in 3.1I. |

Canonical Fusion, project ownership, source A–F, annotation/assertion 1–6, source lineage, M2A hypotheses, session journal, judgment basis, collection feedback and Canvas remain authoritative. No new persistence is needed for Phase A. Use deterministic typed projections, explicit relationship semantics, separate UI-only state, and distinguish unknown/empty/unavailable. No automatic analytical confidence or invented edges. Frozen output persistence is deferred to Phase J after contract review. PREVIEW-5 and full PREVIEW-6 are not dependencies.

### Migration and live schema preflight (read-only)

Repository migrations 084–099 exist; highest is 099. Supabase project CIP is ACTIVE_HEALTHY (PostgreSQL 17.11); no development branches listed. The ledger returned 37 entries, not a one-to-one filename ledger. PREVIEW-3 versions 202612020086–092 are recorded, as is 202611130084. Annotation credibility table exists with RLS; older ledger reconciliation is not assumed complete.

| Repository migration | Actual recorded remote version |
| --- | --- |
| 093 processing queue | 20261202123357 |
| 094 ATT&CK mapping | 20261202131903 |
| 095 Fusion behavioral enrichment | 20261202131914 |
| 096 behavior assessments | 20261202131917 |
| 097 structured attack integration | 20261202131919 |
| 098 threat profiles | 20261202131921 |
| 099 detection opportunities | 20261202123650 |

Do not replay these migrations by filename or repair the production ledger in this initiative. When a future phase needs a migration, recheck main and open PR reservations; the next candidate sequence is 100, not an allocated version. Preserve normal fresh order and the previously documented 085 → 084 upgrade path. No migration in preflight.

### Tests and verification

- Executed local environment probes: git/node/npm available (Node 22.16.0); no CIP checkout found at the checked paths; git ls-remote failed DNS resolution for github.com. No psql, Docker or Supabase CLI found on PATH. Remote connector reads/writes work. Local git status, lint, typecheck, unit, build and database/browser tests cannot be run against a checkout here.
- GitHub Actions evidence from merged PR #101 head `c217bf42a89f4ab4846476d3fd79fdf9a5655c27`, not fresh PREVIEW-3.1 tests:
  - [PREVIEW-4B validation](https://github.com/CenkCTI/CIP/actions/runs/46894734879): verify and postgres jobs succeeded. Workflow runs targeted tests, lint, typecheck, and disposable PostgreSQL 16 fresh/upgrade acceptance.
  - [Fusion Workspace](https://github.com/CenkCTI/CIP/actions/runs/46894735053) and [Phase 2.1A](https://github.com/CenkCTI/CIP/actions/runs/46894735093): PostgreSQL installation steps failed; not SQL acceptance failures.
  - [Copilot UI validation](https://github.com/CenkCTI/CIP/actions/runs/46894735026): full suite 1520 passed, 1 failed, 12 skipped. Failure: `tests/knowledge-graph-layout.test.tsx` — preserves current layout when reset DELETE fails; expected x:30,y:40, received x:0,y:0. Do not assume flaky or suppress it. Recheck at next runnable baseline.
  - No push workflow runs returned for inspected merge SHA. Full regression cannot be certified green.
- Existing PREVIEW-3 documentation reports earlier tests and SQL bounds (300 ideas, 200 assumptions, 100 signposts, 8 × 40 ACH, 600 entries). These are historical evidence, not tests executed in this phase.
- Phase A should add targeted deterministic projection/interaction tests and run them plus lint/typecheck via a runnable checkout or branch-scoped CI. Final integration needs full npm test/build and isolated PostgreSQL fresh/upgrade acceptance; authenticated browser acceptance requires an authorized disposable environment and two test accounts.

### Security validation and limitations

- Read-only catalog query confirmed RLS enabled on all six Structured Analysis/Judgment tables inspected, annotation credibility reviews and behavior assessment tables. All eight inspected structured views plus the behavior assessment current view have security_invoker=true. This confirms configuration, not complete authorization testing.
- Server pages use requireOwnedProject; existing mutation forms carry revision and replay identity. Preserve server-side project-scoped checks and RLS. No service-role bypass.
- No production data rows queried or modified; no DDL, migrations, deployment, merge or Node changes. No Supabase test branch created. Existing baseline Fusion activity-audit deletion issue remains documented; do not weaken privacy protections to fix it.
- No visual output generated during preflight, by design. No synthetic records created in live environment.

### Files, commit and continuation

- Added `docs/PREVIEW_3_1_IMPLEMENTATION_STATUS.md` only. No application changes.
- Commit: this preflight report's containing Git commit (exact SHA recorded by GitHub/PR; a commit cannot contain its own final hash).
- Next phase: 3.1A Shared Visual Analysis Architecture. Start from the preflight branch, inspect full session rendering and types, introduce typed discriminated projection contracts and tests, then integrate a reusable visual/records workspace with canonical selection and inspector; preserve history and mutation pathways. Only expose functional controls; do not create decorative output or pretend unavailable data is empty. Stop at Phase A acceptance/report and await owner's next instruction.


---

## Phase 3.1A — Shared Visual Analysis Architecture

Date: 2026-12-04.
Status: Implemented and validated by targeted automated CI; authenticated browser, multi-account and full final acceptance remain pending. Owner requested a stop before 3.1B.

### Implementation

- Shared session workspace integrated into the existing owner-checked route, supporting Visual (default), Table / Records, Output and History modes. Existing material picker, editors, lifecycle controls, collection feedback, findings, relations and revision journal remain available. Distinct workspace parameter preserves existing method-specific navigation.
- Strict discriminated Zod record-group and explicit-relationship projections; exact stable entry identity, revision and canonical source metadata; deterministic grouping and explicit stored references. Deduplicate identical records, reject conflicts/cross-session inputs, validate group membership and graph endpoints. No fabricated edges or analytic scores.
- Read-only React Flow relationship graph with fit, zoom, pan, selection, bounded direct neighborhood, explicit labels and accessible record/link list. Presentation state does not write analytical records. At most 24 outgoing projected links per record, 48 rendered nodes and 120 rendered edges; omission counts distinguish unresolved references and bounded display. Rendering failure isolated from record access.
- Search, type filters, reset, pagination, collapsible panels/groups, workspace expansion, record inspector with saved revision, rationale, current/pinned material availability/version and distinct quality fields, review warnings and contextual navigation to existing exact record editors. Existing conversion, judgment, legacy hash and ACH links retained. Immutable observations/conversions remain read-only.
- Output mode produces a live revision-scoped structured summary and scope/limitation disclosure. Not a portable file, frozen output, or historical reconstruction; those belong to 3.1I/J. History displays the actual existing journal.
- No new dependencies, migrations, production writes or deployment initiated. Verified live migration ledger includes 086–099 (093–099 under previously recorded server versions); catalog confirms structured_material_v1, structured_material_base_v1 and structured_qic_snapshot_v1. No pending SQL migration for this phase.

### Principal files

- src/lib/analysis/structured/visual/projection.ts
- src/components/analysis/structured/visual/visual-workspace.tsx
- src/components/analysis/structured/visual/relationship-graph.tsx
- src/app/projects/[id]/analysis/[sessionId]/page.tsx
- Existing structured workspace components (SB/KAC, ACH, QIC, ISC, session-tools) and judgments.ts: focused canonical navigation only.
- tests/preview31a-projection.test.ts; tests/preview31a-workspace.test.tsx
- .github/workflows/preview31a-validation.yml
- docs/PREVIEW_3_1_VISUAL_ANALYTICAL_ARCHITECTURE.md; docs/PREVIEW_3_1_VISUALIZATION_SEMANTICS.md; docs/PREVIEW_3_1_ACCEPTANCE.md

### Verified evidence

| Check | Result |
| --- | --- |
| [Final dedicated Phase A CI](https://github.com/CenkCTI/CIP/actions/runs/47326100897) | Success for implementation SHA 641c848e5f71ae8379cd55ae33c17236769ab9d7 |
| npm ci --no-audit --no-fund | Success |
| npm test -- tests/preview31a-projection.test.ts tests/preview31a-workspace.test.tsx | 13/13 tests in 2 files |
| npm run typecheck | Success |
| npm run lint | Success; 0 errors, 45 warnings (same baseline count) |
| NEXT_TELEMETRY_DISABLED=1 npm run build | Success |
| [PREVIEW-4 compatibility regression](https://github.com/CenkCTI/CIP/actions/runs/47326100819) | verify and disposable PostgreSQL fresh/upgrade jobs succeeded |
| [Legacy Phase 2.1A CI](https://github.com/CenkCTI/CIP/actions/runs/47326100879) | Existing PostgreSQL installation failure; not a new migration failure |
| [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47326100794) | See cutoff details below |

Full regression workflow still running at the phase report cutoff; no full-suite pass claimed.

### Security and limitations

No new RPC, direct database writer, service-role bypass or private export endpoint. Existing requireOwnedProject, project/session predicates, RLS and expected-revision/replay-ID writers remain the authority. Projection checks same-session entries and canonical identity; unit tests verify conflicting/cross-session rejection, no arbitrary payload copying, no presentation mutation. These tests are not a substitute for real multi-account authorization testing. Authenticated browser acceptance at all three resolutions, interactive React Flow behavior in a real browser, and measured near-limit rendering remain pending. Use the manual acceptance steps in PREVIEW_3_1_ACCEPTANCE.md. Full source lineage, method-specific workspace and external dependency graph resolution remain future slices; do not treat the shared graph as an exhaustive investigation map. Output is live only. Earlier baseline KnowledgeGraph layout failure is not claimed fixed.

### Commits and next phase

- 2c3a7752a5044576a699941b6c0133be92f8cb2d — shared canonical visual workspace.
- 6e55df97c7786c5973823d879238002b0105df3d — focused editor links and bounded rendering.
- 641c848e5f71ae8379cd55ae33c17236769ab9d7 — contract validation, graph failure isolation, tests and acceptance docs.
- This report is the documentation-only follow-up on the same Draft PR #102.
- Next: 3.1B Structured Brainstorming Visual Workbench (Quick Idea Board, Affinity Board/Map, Decision Board and Conversion Map). Reuse canonical IDEA/CONVERSION and existing revision-aware mutation mechanisms. Do not start until owner directs continuation.


---

## Phase 3.1B — Structured Brainstorming Visual Workbench

Date: 2026-12-04. Same Draft PR #102. Implementation complete for the shared visual boards and live outputs; targeted automated verification recorded below. Real authenticated browser acceptance and final integration remain separate. Stop before 3.1C.

### Source and implementation
- Followed PREVIEW-3.1 specification sections 14–20: Quick Idea Board, Affinity Board, interactive Affinity Map, Decision Board, Conversion Map and Structured Brainstorming Summary. Existing seven idea categories, four evaluation states, 300-idea/600-entry limits, immutable session revision journal and canonical IDEA/CONVERSION storage preserved.
- Quick creation accepts statement and optional initial group/category, defaults to UNREVIEWED, preserves speculative status, supports keyboard form submission and selection into the shared inspector. Actual group/category/state counts, search/filter, pagination and full editor navigation.
- Affinity Board groups on saved group/category/order with deterministic tie-breaker, collapsible groups and explicit ungrouped records. Custom labels live on canonical ideas; no empty group entities are persisted. Drag cards to existing group headers or use the keyboard-accessible selected-idea editor to move/reorder by canonical numeric order. Group moves use explicit save; no optimistic board mutation. No automatic status transitions on drag.
- Affinity Map uses a lazy React Flow graph with analytical question, analyst-defined groups, focused group ideas and bounded explicit related/converted links. Collapse to overview, focus/expand groups, node selection, zoom/pan/fit, accessible nodes and labeled relationships. Containment is organizational only. At most 24 groups per overview page, 24 ideas per focused page, 12 displayed conversion nodes and 96 related edges. Omitted links disclosed; original record relationships remain intact.
- Decision Board has UNREVIEWED, RETAINED, DEFERRED, DISCARDED columns, actual and filtered counts, linked materials, evaluation rationale, saved conversion counts and applicable dependency warnings. Explicit state changes require existing rationale validation. Retained is not true and discarded is not disproven.
- Conversion Map resolves six existing canonical destination types through batched owner/project-scoped reads (80 IDs per batch). KAC/ISC target entries must match the pinned target session and kind. It reads the exact original IDEA statement from the same-session immutable journal at originRevision; current idea revision is separately visible, no historical fallback to edited text. Missing and archived destinations are disclosed; no fabricated record or automatic conversion. Existing conversion form and transactional duplicate prevention are reused via direct focused Evaluation/Records navigation.
- Output mode supplies Affinity Diagram, Evaluation Board, Conversion Map and Structured Brainstorming Summary as live, read-only board previews with analytical question, scope, revision, included records, filter disclosure and limitations. Actual SVG/PNG/HTML/JSON files and frozen output persistence remain 3.1I/J.
- No new migration, dependency or persistence layer. No production Supabase changes, merge, production deployment or BAYKUSH Node changes initiated.

### Security and write semantics
Visual board writes use the existing owner-checked /api/projects/{id}/analysis/sessions endpoint, strict IDEA schema, expected session revision, UUID request ID and existing RPC authorization. Canonical field data including material/related references remains intact during edits. The board updates from refreshed server props only. An ambiguous network failure allows exact retry with the same request ID; a conflict requires reload and reconciliation. The original Table/Records path and immutable history remain available. No client local storage of analytical content. Batch resolution selects only same-project target data; the historical statement reader checks session, origin ID, record kind and exact revision. Real multi-account authorization remains pending.

### CI evidence
- Implementation commits: 99dbcb10d7d7a75d855fa7c5ad59a7ac52c6a31e (boards and projection); 74a776081e69b4668bfa5ba03f1076e5ce5c9555 (pinned conversion origins and safe group moves); 5d924f54f22ce4ce43a1945fda25f8cf43b876ad (bounded reads, drag persistence, conflict/retry and conversion tests).
- [Dedicated 3.1B CI](https://github.com/CenkCTI/CIP/actions/runs/47328016487) at final implementation SHA: success. npm ci, targeted 3.1A/B tests, typecheck, lint succeeded; production build success.
- 2026-12-04T11:45:37.0735173Z  Test Files  4 passed (4)
- 2026-12-04T11:45:37.0736143Z       Tests  26 passed (26)
- 2026-12-04T11:46:37.2042764Z    44:5  warning  Unused eslint-disable directive (no problems were reported from 'react-hooks/set-state-in-effect')
- 2026-12-04T11:46:37.2194423Z ✖ 45 problems (0 errors, 45 warnings)
- 2026-12-04T11:46:52.7815488Z ✓ Compiled successfully in 14.7s
- 2026-12-04T11:47:21.4766253Z   Finished TypeScript in 28.7s ...
- [Prior implementation CI](https://github.com/CenkCTI/CIP/actions/runs/47327697387) completed success: 23/23 tests, typecheck, lint (0 errors, 45 warnings), build.
- [PREVIEW-4 compatibility regression](https://github.com/CenkCTI/CIP/actions/runs/47328016351) at final implementation SHA: verify job and disposable PostgreSQL 16 fresh/upgrade jobs succeeded. No live database writes.
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47328016234) at report cutoff: success. Do not claim a full-suite pass unless that run is green. Prior full regression was canceled by subsequent commits; historical KnowledgeGraph failure not claimed fixed.
- [Legacy Phase 2.1A workflow](https://github.com/CenkCTI/CIP/actions/runs/47328016240): existing PostgreSQL installation failure, not a Phase B schema failure.

### Remaining limitations
Authenticated real-browser testing (including React Flow interaction, desktop drag/drop, responsive sizing, keyboard navigation), multi-account checks, actual server reload/transaction persistence of all six conversion families in an isolated synthetic Investigation and measured near-limit performance remain pending. The UI tests exercise synthetic canonical refresh props, not a live authenticated database. The graph shows bounded selected-group relationships rather than an exhaustive cross-group graph; linked ideas outside the scope remain inspectable through cards and canonical records. Reordering is explicit numeric order; ties are stable ID order, not automatic bulk renumbering. Conversion creation opens the existing focused evaluation form rather than reimplementing its transaction; immutable outputs/export remain later phases. No new SQL required.

### Continuation
Report and updated architecture/semantics/acceptance documents are committed on the same PR #102. Next is 3.1C Key Assumptions Visual Workbench. Do not start until owner directs continuation.


---

## Phase 3.1C — Key Assumptions Visual Workbench

Date: 2026-12-04. Same Draft PR #102. Implemented the method-specific KAC workspace and live outputs; targeted CI passed. Stop before 3.1D.

### Scope and implementation
- Followed specification sections 21–26. Reuses canonical ASSUMPTION records, existing strict validation, necessity, criticality and assessment enums, pinned hypothesisVersion/sessionRevision, owner-scoped record editor and revision-aware writer. No new schema, migration, RPC or dependency.
- Criticality × Assessment Matrix: all 16 categorical cells, actual saved counts, cell selection and record navigation. Filters for criticality, necessity, assessment, review-required state, overdue/due/upcoming/unscheduled review date and linked hypothesis; text search and 20-record pagination. Critical non-supported cells highlighted with textual attention indicator. No numerical risk score, supported is an analyst assessment rather than proof.
- Dependency map: project-scoped explicit links only. KAC session contains assumption; supporting and contradicting material links remain distinct; hypothesis and related-session links use existing stored IDs. Reverse ACH dependency records are read by assumptionId and checked against pinned targetSession and actual ACH parent session. Judgment links are read from the current SESSION basis view; the session remains an explicit intermediate node, not an invented direct assumption dependency. Collection feedback is linked only to the actual originId and current target state. Current judgment review and ACH review states come from existing views. Missing or partial lookup results are disclosed. Judgment linkage is scoped to explicit session basis for this phase, not exhaustive traversal of all judgment basis families; direct hypothesis-basis and broader judgment dependency analysis remain outside this bounded slice. No recursive propagation or automatic invalidation.
- Impact Inspector: full saved assessment fields, rationale, supporting/contradicting references, invalidating conditions, impact if false, validation plan, pinned revisions, linked records, session-mediated judgment basis and review warnings. Edit uses existing canonical Records form; contextual Collection Feedback link opens the existing creation/linking form with exact assumption origin.
- Validation Tracker: critical untested, challenged, invalidated, due/overdue/upcoming and recorded review-required assumptions; validation plans and actual linked gaps/requirements. No auto-completion of requirements or assumption support.
- Four live output previews: matrix, dependency map, critical assumption register, validation and impact summary. Outputs disclose question, scope, limitations, source session revision, date reference and filters. No write controls in outputs; navigation to saved records remains. Export and frozen reconstruction remain 3.1I/J.
- Performance: 200 active assumptions/600 session entries remain existing limits. Queries are batched (80 identifiers per request, bounded result caps); graph overview shows up to 24 assumptions plus explicit session-basis nodes, focused neighborhood caps rendered nodes/edges at 48/120 with omissions. Accessible relationship lists, keyboard selection, graph lazy load and failure fallback. No per-node network queries or browser storage of analytical content.

### Demo
The existing preview-only synthetic route now includes a KAC tab at /preview31-demo?method=kac. Seven fictional assumptions, five sample material references, two sample feedback records, sample hypothesis/ACH/session/judgment links, and local history. Local assessment simulator validates an assumption update without API/network/database writes, and the same KAC projection updates matrix counts. Demo dependency warnings are synthetic illustrations, not live canonical verification. Reset discards in-memory edits; no production route. Previous demo JSX apostrophe lint issue corrected in this phase.

### Validation evidence
- Implementation commits: a755ceb85ff455c1e72a84ba131fa9eca69fd774 (KAC visual implementation), eb937d820f7c7b5be32edfb9e4953eed117958dc (synthetic KAC and dependency reconciliation), c92cd25719e16a5ff13878db49071e8c4b0112d8 (React Compiler memoization fix).
- [Final dedicated 3.1C validation](https://github.com/CenkCTI/CIP/actions/runs/47331864157) at final implementation SHA: completed success. npm ci, targeted tests across 3.1A/B/C and demos, typecheck, lint, production build passed.
- 2026-12-04T12:11:21.1519059Z  Test Files  7 passed (7)
- 2026-12-04T12:11:21.1519835Z       Tests  38 passed (38)
- 2026-12-04T12:11:58.5439238Z ✖ 45 problems (0 errors, 45 warnings)
- 2026-12-04T12:12:09.0661536Z ✓ Compiled successfully in 9.8s
- 2026-12-04T12:12:25.7436155Z   Finished TypeScript in 16.7s ...
- [PREVIEW-4 compatibility regression](https://github.com/CenkCTI/CIP/actions/runs/47331864139) verify and isolated PostgreSQL fresh/upgrade jobs passed.
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47331864144) at report cutoff: in_progress. Do not claim a full-suite pass before the complete job succeeds.
- [Legacy Phase 2.1A](https://github.com/CenkCTI/CIP/actions/runs/47331864146) still failed at PostgreSQL 16 installation, before SQL acceptance. This is separate from the successful PREVIEW-4 disposable PostgreSQL tests.
- Preview deployment for implementation SHA: cip-5z1wxcsqx-cengo1.vercel.app; state at report cutoff READY. Browser acceptance not performed.
- No new migration required or applied. No live Supabase writes, no production deployment or PR merge, no BAYKUSH Node changes.

### Remaining acceptance and continuation
Targeted tests exercise categorical aggregation and invalidation on synthetic data, filter semantics, exact roles, session-mediated judgment edges, exclusion of unrelated records, feedback availability, cross-session rejection, partial review state, 200-assumption bounds, matrix/inspector controls, output read-only behavior, and no-network demo invalidation. Authenticated real browser acceptance, two-account authorization checks, real canonical edit/invalidation and reload with affected ACH/judgment review flags, real immutable journal history, and measured near-limit performance remain pending. A real PostgreSQL integration test of the new reverse lookup loader has not been run against authenticated customer data; existing RLS and project predicates are reused. The demo is not a replacement for that acceptance. See PREVIEW_3_1_ACCEPTANCE.md for reproducible manual checks. Phase 3.1D (QIC) not started; wait for owner's explicit continuation.


---

## Phase 3.1D — Quality of Information Visual Dashboard

Date: 2026-12-04. Same Draft PR #102. Implemented the method-specific QIC dashboard and live outputs; dedicated CI and disposable PostgreSQL fresh/upgrade passed. Stop before 3.1E.

### Scope and implementation
- Followed specification sections 27–34. Reuses canonical structured_qic_snapshot_v1, QIC_SCOPE and QIC_DIMENSION, saved analyst assessments and review metadata. Four independent distributions: source reliability A–F, annotation credibility 1–6, assertion credibility 1–6, recorded lineage. Canonical counts and denominators only; no averaging, new quality model, confidence derivation, or independent corroboration inference. Grade F/6 remain distinct from Not evaluated; annotation grade 1 remains prohibited by the canonical writer. Stale counts overlap grades and unavailable subjects; the source Unavailable category is the existing archived source count.
- Migration supabase/migrations/202612040100_preview31d_qic_drilldown.sql extracts the exact existing population resolver into a private, non-API-exposed security-invoker schema; existing aggregate RPC signature, JSON and token format are preserved. Public read-only structured_qic_drilldown_v1 validates caller ownership, project/session/method, saved QIC scope revision, canonical token, family, grade and bounded page. Same scope resolver, RLS, exact count, ordered canonical IDs and 20-row response. No write permission or new stored record family. No production migration applied. UI validates response identity, token, scope revision, count, filter and page size; unavailable or changed inputs are not represented as empty or zero.
- All seven dimension cards display actual analyst states, rationale, limitations, linked material, review date, saved scope and immutable assessment-time snapshot. Contextual canonical editing uses the existing Records workspace. Historical quality comparison shows saved vs current grade distributions, counts, stale reviews, scope definition/revision, saved timestamp and current read timestamp. Changed/incomparable scope is explicitly flagged; no quality improvement claim or synthetic deltas.
- Source Assertion Lineage Map uses actual current lineage rows and explicit CITES, DERIVED_FROM, SHARES_PRIMARY_SOURCE, INDEPENDENT_OBSERVATION, UNCLEAR relations with saved rationale, review timestamp/revision and context-change warning. Eligible independence is derived only from the existing canonical snapshot predicate. A missing edge is unknown, not independent. Graph is lazy and bounded to 20 reviewed relations/40 assertion nodes on the selected server page, with accessible records and source-claim links. No transitive inference.
- Four live output previews: Information Quality Dashboard, Source Assertion Lineage Map, Historical Quality Comparison, Information Quality and Limitations Summary. Frozen output/export remains future phases. No new dependency. Query computation still resolves the entire canonical scope to maintain exact totals/token; large-scope latency and limits have not been benchmarked. Pagination has a 500-page cap per category, explicitly disclosed by UI.
- Read-only live Supabase catalog confirmed the existing 088 snapshot definition and absence of the new drilldown function/private schema. No live database writes, schema changes, production deployment, PR merge or Node changes. Migration file uses repository numbering because this remote connector session lacks a local CLI checkout. Real-record drill-down/lineage requires the migration in the target database; before then the existing aggregate works and unavailable drill-down is disclosed. Supabase changelog markdown could not be retrieved; current database-function/RLS documentation was checked. 

### Demo
The existing preview-only synthetic route includes /preview31-demo?method=qic. Five sources, 26 annotations, six assertions, three reviewed example relationships, seven dimension assessments and a historical snapshot. Local pagination/filtering simulates the exact read response and uses the real visual projector; scope-change toggle demonstrates non-comparability. No real review, network writes or Supabase access. The demo is fictional and cannot prove real authenticated UI behavior.

### Validation evidence
- Implementation commits: 7fb327c8f847306f3914c56adbe861bdf6894217 (QIC projection/UI and migration), 202e895ede1b4eef40c33d0c6811c60044b30516 (demo and tests), c3e5ab8fac6d59883ccf4f6ef685ac8b5a09ec86 (accessible labels/scope revision), 78efc8b1036117e7fa5c2769177a0222ee329a0b and 1edc2b96fe68bb52b170b093439f94fe0078bcef (SQL fixture disambiguation and transaction timing).
- [Dedicated 3.1D validation](https://github.com/CenkCTI/CIP/actions/runs/47334734451) completed success: npm ci, targeted 3.1A–D and demo tests, typecheck, lint, production build.
- 2026-12-04T12:29:57.2034323Z  Test Files  9 passed (9)
- 2026-12-04T12:29:57.2034789Z       Tests  48 passed (48)
- 2026-12-04T12:30:39.9915193Z ✖ 45 problems (0 errors, 45 warnings)
- 2026-12-04T12:30:51.7389712Z ✓ Compiled successfully in 11.0s
- 2026-12-04T12:31:11.8957742Z   Finished TypeScript in 20.2s ...
- [PREVIEW-4/3.1D compatibility regression](https://github.com/CenkCTI/CIP/actions/runs/47334734566) passed both verify and isolated PostgreSQL 16 fresh/upgrade; both emitted PREVIEW_31D_POSTGRES_ACCEPTED. Real canonical test compares the original 088 SQL body under a test-only name against the new resolver for SELECTED and INVESTIGATION, verifies exact token/distributions, deduplication, 20-row pages, no duplicate page IDs, per-category reconciliation, grade F/6, annotation grade-1 rejection, CITES not independent, review/archived changes, stale token/revision rejection, preserved saved snapshot, bounded page and cross-owner/anon denial. Independent-observation eligible positive example is synthetic demo only; canonical predicate is unchanged.
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47334734352) at cutoff: in_progress. Do not claim a completed pass prematurely.
- [Legacy Phase 2.1A validation](https://github.com/CenkCTI/CIP/actions/runs/47334734416) failed at PostgreSQL 16 installation before acceptance, separate from successful disposable PostgreSQL tests.
- Preview deployment: cip-hhnxvf007-cengo1.vercel.app; state at report cutoff: READY. Prior code-identical preview (only SQL test changed subsequently) cip-1c3c855bk-cengo1.vercel.app was READY. Authenticated browser route rendering has not been independently verified.

### Remaining acceptance and continuation
Targeted tests and database fixture checks passed. Real browser use with authenticated accounts, real data migration/deployment, additional selected lineage/independence and unavailable-record edge cases, measured near-limit performance and mobile usability remain separate checks. No production database update was authorized or performed; new read RPC must be installed before actual records can be drilled down. No 3.1E implementation; wait for owner's explicit continuation.


---

## Phase 3.1E — Visual Analysis of Competing Hypotheses

Date: 2026-12-04. Same Draft PR #102. Owner authorized 3.1E and requested re-verification and remediation; no 3.1F changes.

### Implementation and audit
- Specification sections 35–41: method-specific interactive ACH matrix, sticky row/column headers and local scroll region, four canonical states with C/I/N/? symbols, explicit missing vs saved not-assessed, diagnosticity and review warnings, evidence/member/cell selection, arrow/Home/End navigation. Existing M2A canonical hypotheses, saved membership and evidence/cell revision model retained.
- Cell inspector shows current saved evidence observation, rationale, diagnosticity rationale, saved hypothesis version/proposition and current revision, saved cell version/evidence revision, assessment rationale, material and quality context (pinned material reference distinct from current quality, not reconstructed historical cell context). Missing historical propositions are disclosed. Existing MutationForm sends only authorized ACH_CELL payload with session expected revision and request ID; no optimistic cell reassessment; archived, unavailable and stale parent records cannot be edited until reviewed. Original Records and History available.
- Hypothesis profiles give C/I/N/? counts with evidence intersections denominator, stale/unknown overlays, missing vs saved not-assessed, high-diagnosticity inconsistencies and stale/unknown subsets. The latter use current row diagnosticity, not a reconstruction of past diagnosticity. Never rank alternatives, calculate probabilities or select a winner.
- Diagnosticity filters high/medium/low/unassessed, state, review, member, relevant material (direct or one explicitly recorded supporting/contradicting finding link), search and session-level assumption dependencies. Cell state/review filters select matching evidence rows; other intersections remain visible. ACH assumption links are session-level, not invented evidence-to-assumption edges.
- Sensitivity comparison is reversible local exclusion of observations, independent of explorer filters; full/filtered populations, excluded IDs/text, analyst exclusion rationale/limitations and descriptive count deltas. No canonical writes. Five live outputs: ACH Evidence Matrix, Hypothesis Comparison Profile, Diagnosticity Summary, Sensitivity Comparison, Unresolved Contradictions and Assessment Gaps Summary. Actual exports and frozen history remain phases 3.1I/J; preserve exclusion rationale and exact excluded observations in those future outputs.
- Bounded canonical projection: 8 hypotheses, 40 evidence rows, 320 active intersections, 600 session entries. Project-scoped current and pinned hypothesis queries and assumption lookups, batched IDs. No added dependency, database migration or API. No Supabase production writes, merge, production deployment or Node changes. QIC migration 100 from 3.1D remains a separate release gate.
- Audit remediation: React refs render lint failure fixed in b835ac30933a5f2558735ee0ac6c8da837abc0c2; 4135237897a187986c8012912464c174c6a02cc9 adds stale high-diagnosticity breakdown, explicit finding material filter, missing version warning, filter/denominator disclosure, removes new unused import, adds Playwright acceptance; acd955572d1c3012659266520dcb576fe5fb35b5 wires Chromium job.

### Demo
Preview-only /preview31-demo?method=ach uses three alternative hypotheses and six observations for the fictional authentication investigation; exercises all four states, missing intersections, stale cells and a review-required KAC dependency. Load 8 × 40 matrix populates 320 saved cells. Local assessment edits validate rationale and increment simulated history; sensitivity never writes. Demo uses real visual projector/components and in-memory records, not real customer data.

### Verified evidence
- [Initial corrected implementation CI](https://github.com/CenkCTI/CIP/actions/runs/47343083838): 60/60 targeted tests, typecheck, lint (0 errors, 46 warnings), production build. [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47343083916): 1581 passed, 12 skipped, 0 failed, build passed.
- [Audit code CI](https://github.com/CenkCTI/CIP/actions/runs/47348531828) on 4135237: 61/61 targeted tests, 11 files, typecheck, lint (0 errors, 45 existing warnings), production build success. Final workflow-only commit [CI](https://github.com/CenkCTI/CIP/actions/runs/47348676612) at report cutoff: verify success; browser in_progress. Browser job exercises actual desktop/mobile Chromium against isolated synthetic demo, not an authenticated database-backed session.
- [Final PREVIEW-4/3.1D/E compatibility](https://github.com/CenkCTI/CIP/actions/runs/47348676496): verify and isolated PostgreSQL fresh and upgrade jobs passed. Existing 3.1E PostgreSQL fixture validates 3 hypotheses, 3 evidence rows, 8 saved cells spanning all four canonical states, missing cell, rationale validation, saved cell change/history, obsolete hypothesis write rejection, preserved old evidence revision, and second-account row isolation. No live DB changes.
- [Final full regression](https://github.com/CenkCTI/CIP/actions/runs/47348676719) at report cutoff: in_progress. The prior full suite passed; do not claim new run passed before completion.
- Legacy Fusion PostgreSQL job (47343083930) and Phase 2.1A (47343083890) failed at runner PostgreSQL cluster 16 main initialization, before SQL acceptance. These are pre-existing workflow infrastructure failures, not new ACH SQL failures. Not modified outside phase scope.
- Preview deployment cip-np4bkieof-cengo1.vercel.app was READY for the audited application code 4135237; acd9555 changes only CI. Actual Vercel authenticated rendering not independently tested.

### Remaining gates
Authenticated end-to-end testing against a real disposable Supabase-backed Investigation, actual Vercel authenticated interaction, measured large-scope latency and performance profiling remain final acceptance tasks. Do not equate synthetic browser tests with live account testing. Check any still-running CI listed above before merge. No 3.1F implementation; stop until explicit authorization.


---

## Phase 3.1F — Indicators & Signposts Visual Monitoring

Date: 2026-12-04. Same Draft PR #102. Owner authorized 3.1F after 3.1E. No 3.1G changes.

### Implementation
- Specification sections 42–49: five method-specific views (Observation Timeline, Trigger Dashboard, Monitoring Coverage Timeline, Signpost Review Queue, Change and Monitoring Limitations Summary) use canonical signpost definitions and immutable observations. Manual monitoring only; no scheduler, collector, PREVIEW-5 or Node dependency.
- One chronological swimlane per signpost, separate event date/window and recording timestamp; independent rows preserve overlapping windows and expose overlap among displayed records. Event-only markers do not represent a coverage interval. Missing observation, explicit UNKNOWN, and supported NOT_OBSERVED remain separate. No inferred continuity or interpolated absence. Filters by signpost, query, state, trigger, coverage, date-window overlap and attention.
- Dashboard uses latest recorded observation by canonical revision, not latest event date. Denominator is active signposts; observation, trigger and coverage are independent categorical distributions, with no-record count separate. Archived definitions and their immutable observations remain visible in historical timeline; not in active dashboard/queue. Coverage is signpost-level, not source-specific. No automatic findings.
- Inspector shows current definition, baseline, expected, trigger, monitoring material/current availability and pinned grade, planned window, implications, alternatives, review date, hypothesis/assumption references, observation rationale, dates, coverage and definition version. Bounded owner/project/session-scoped historical definition retrieval by exact recorded revision; missing history disclosed instead of substituted. Linked hypotheses/assumptions fetched in batches. Complete paginated session history remains available separately.
- New observation uses existing MutationForm / authorized structured_save_v1 ENTRY OBSERVATION writer with expected session revision and request ID, never edits old observation. Canonical server enforces adequate coverage, defined valid window and available monitoring source constraints for NOT_OBSERVED / NOT_MET. Review queue uses persisted trigger states, missing observation, overdue and changed dependency flags, unknown/partial/inadequate coverage; explicit collection feedback links preserve originating signpost/observation. No new SQL migration or API. No live Supabase writes; previous QIC migration 100 remains separate.
- Synthetic demo 4 signposts, 6 recorded observations including overlapping windows, late-entered event, all observation states, independent coverage/trigger states, an unobserved signpost, a revised definition and sample linked collection requirement. Local append-only simulator, negative validation, reset; no real feedback creation in demo. Five live outputs; exports/frozen history deferred to 3.1I/J.
- Implementation commits: 1e1e5970daf48360e7734d155261c6cf69105bba, 088dc3f2d47cd5768ce802e4f84b58caf53472fb, 6fd524528b5c664416f60e9a32607af62faf7f02. First DB fixture used foreign source and was correctly rejected MATERIAL_UNAVAILABLE; corrected to owner-scoped fixture before QIC archive step. Corrected demo historical definition and event-only coverage rendering.

### Verification
- [Dedicated 3.1F CI](https://github.com/CenkCTI/CIP/actions/runs/47354322609): targeted tests and typecheck/lint passed; verify success, build success at checkpoint. 70/70 targeted tests passed.
- [PREVIEW-4/3.1D/E/F regression](https://github.com/CenkCTI/CIP/actions/runs/47354322868): verify and disposable PostgreSQL fresh/upgrade passed. Both emitted PREVIEW_31F_POSTGRES_ACCEPTED. Canonical fixture creates two signposts, rejects insufficient coverage, absent window and absent monitoring sources for negatives, saves/replays immutable observations, preserves overlapping windows, verifies prior definition journal revision and rejects observation rewrite, creates feedback with observation origin, verifies overdue and cross-account RLS.
- 3.1E previously pending Chromium acceptance [run 47348676612](https://github.com/CenkCTI/CIP/actions/runs/47348676612) now confirmed success (browser and verify).
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47354322894) at report cutoff: in_progress.
- Preview deployment cip-p1b6kmpup-cengo1.vercel.app state READY. Synthetic demo route /preview31-demo?method=isc. No production deploy or merge.
- Real authenticated browser workflow, measured large-lane performance, source-specific coverage (not in canonical model), and actual exports remain pending or out of scope. Referenced definition revisions only are loaded in inspector, full revision history paginated separately. Review queue latest-record flags do not imply continuous monitoring or resolve overlapping interpretations. Do not equate fixture tests with live account testing.

Stop before 3.1G until explicit authorization.


---

## Phase 3.1G — Analytical Judgment Argument Mapping

Date: 2026-12-04. Same Draft PR #102. Owner authorized 3.1G; no 3.1H implementation.

### Implementation
- Specification sections 50–56. Existing analytical judgment writer, immutable judgment revisions and version-specific canonical basis retained. Dedicated Visual / Table-Records / Output / History navigation on judgment detail; prior editor, attach-session behavior and revision links preserved. Current Records link does not pin the old version on refresh after save.
- Exact direct roles SUPPORTING, CONTRADICTING, LIMITATION, SESSION, HYPOTHESIS, GAP. Verify complete saved role/record population against judgment data; reject duplicate, foreign or mismatched bindings. Separate current SAT session membership and explicitly recorded secondary dependencies from direct basis; never infer direct supporting evidence from membership. Session context fetched only when explicitly selected from the saved SESSION basis, with project/session scoping, up to 600 canonical entries, 20 visible context records and 40 secondary edges. Direct basis graph/list paginated 24 per page; max 180 saved relationships. Accessible expandable role groups and inspector, filters by role, method, changed state and search. Graph lazy-loaded using existing React Flow; fallback list.
- Inspector exposes judgment statement, question, lifecycle, categorical analyst confidence and rationale, alternatives, limitations, implications, change conditions, exact saved revision and basis roles. Pinned binding/current binding and original record links. Method basis distribution counts are descriptive, not weights or confidence. Non-SESSION method labels are current containing-session context.
- Evolution timeline uses 15 saved immutable revisions per page, chronological within page; two exact revision snapshots can be compared with saved basis changes by role + record ID (added, removed, changed, unchanged). Historical confidence/statement never rewritten. History selected revision remains accessible when live dependency read unavailable; live data not presented as historical snapshot.
- Change Impact Summary uses canonical dependency view/current review flag; compares saved binding and current provenance with order-insensitive JSON object equality. Explicit change categories include session/hypothesis/assumption revisions, QIC revision, source/annotation/assertion review, reporting lineage, material availability/version, behavioral assessment context/revision, and session-input signature change. Signature changes do not reconstruct underlying historical dependencies. Missing live binding distinguished from unavailable comparison. Review Required means review, not false conclusion or adjusted confidence.
- Five required live outputs: Argument Map, Analytical Basis Map, Key Judgment Summary, Judgment Revision Comparison, Change Impact Summary. Actual exports and frozen output history remain 3.1I/J. No new SQL, migration, API, collector, production deployment, or live Supabase writes. Existing QIC migration 100 separate.
- Synthetic preview /preview31-demo?method=judgment: 3 saved revisions, 9 exact latest direct roles, 3 SAT sessions, source, behavior, hypothesis, finding, assumption and gap. Local dependency change simulation updates source quality, hypothesis, assumption, behavioral assessment and KAC session while preserving reviewed statement and LOW confidence. Shared preview A–G navigation added in response to prior difficulty finding demos; no investigation overview work. Read-only fixture, no real editor or writes in demo.
- Commits: 6479d482279f1b9ebfb8c3a47be66f8644cf35e2, 39eae27444ff68abae8519efc4ee73b9cd59a1a2, 3e66c96451a4d2d2d9897dec94258aebaca49053, 1127f48f82160fc8d860e1f70dbadfcca62ccb35, 034da0a0b12c603a75b75e980043720a5e760255, b7194535f4d2f5519eaf3a67035e656e6664e7dc. First desktop Chromium failure: mismatched synthetic session title; mobile passed. Fixture title aligned, rerun recorded below.

### Verification
- [3.1G targeted CI](https://github.com/CenkCTI/CIP/actions/runs/47358261285) and [basis map/browser update verify](https://github.com/CenkCTI/CIP/actions/runs/47358575175): 79/79 targeted tests, 15 files, typecheck, lint (0 errors, 45 existing warnings), production build success. First browser job 1 passed/1 failed due to inconsistent fixture session title; corrected fixture in final code commit.
- [Final code CI](https://github.com/CenkCTI/CIP/actions/runs/47358869580): verify success; browser success at report cutoff. Synthetic desktop/mobile acceptance is not a real authenticated project workflow.
- [Final PostgreSQL fresh/upgrade](https://github.com/CenkCTI/CIP/actions/runs/47358869668): postgres job passed, canonical fixture creates two SAT sessions and six role-specific saved basis records, reviews judgment, changes hypothesis revision, validates Review Required, preserved historical binding/statement/confidence and owner isolation. Previous [regression](https://github.com/CenkCTI/CIP/actions/runs/47358575125) verify and postgres passed.
- [Final full regression](https://github.com/CenkCTI/CIP/actions/runs/47358869378) at cutoff: in_progress. Preview cip-nlr807g7y-cengo1.vercel.app state READY for final code.
- Remaining: real authenticated browser workflow against disposable Supabase, actual preview session interaction, large graph/revision latency profiling, broader canonical dependency variants and final integration acceptance. No independent live account test or live database mutation. Historical nested SAT membership is not reconstructed; current context explicitly labeled. Earlier QIC migration 100 remains separate. Stop before 3.1H until owner authorization.


---

## Phase 3.1H — Investigation Analysis Overview

Date: 2026-12-04. Same Draft PR #102. Owner authorized H; no 3.1I implementation.

### Implementation
- Specification sections 57–61. Enhanced existing Structured Analysis directory with deterministic task-to-method selector; all five SAT methods plus Analytical Judgments remain selectable. Existing Create Analysis Session form, linked question choices, material handoff, filters, pagination, routes and canonical writer preserved. Suggested method preselects the creation form but does not create records automatically.
- Investigation-wide exact project-scoped count queries against existing canonical tables/views, independent of graph or directory pagination: five session methods, four session lifecycle states, non-archived review-required sessions, canonical hypotheses, judgment lifecycle, critical assumptions needing attention, outstanding collection feedback and overdue review-date counts by family. Critical assumptions are active CRITICAL records with UNTESTED/CHALLENGED/INVALIDATED or canonical review_required. Outstanding feedback counts active FEEDBACK links to live OPEN/PARTIALLY_RESOLVED gaps or OPEN/COLLECTING requirements, not unique targets. Deferred/stopped/closed and unknown statuses are excluded, unknown count reads display Unavailable. Overdue means date before displayed UTC date, separate session/assumption/QIC dimension/signpost families, not a deduplicated total; active entries may belong to archived sessions. No completion or productivity score.
- Investigation Analysis Map: current Intelligence Question records (existing requirements/question model), sessions, canonical hypotheses, current judgments, gaps, collection requirements, collection feedback. Explicit relationships derived from stored question IDs, RELATION, ACH membership, assumption/signpost hypothesis references, assumption related session, MATERIAL gap/requirement roles, recorded conversions, FEEDBACK targets, current judgment version-specific basis, and requirement-gap links. Dashed context edges identify session membership/containing-record relationships; no shared-project inferred edge. Only same project scoped endpoints and matching current judgment basis version. Unrelated records can appear as isolated nodes.
- Graph is bounded to 48 nodes/120 edges. Current directory page max 30 sessions, bounded seeds of eight per non-session family, 300 selected-session relationship entries, 300 current judgment basis rows, 100 requirement-gap links, optional 100 focus-related entries, one endpoint expansion of up to 40 missing IDs per family. Focus prioritizes adjacent records and edges; not a complete reverse dependency traversal. Scope/omissions/failed reads disclosed, exact metrics not based on samples. Lazy React Flow, filters, expandable accessible record groups, selectable inspector, original record navigation and directory-only fallback. Existing session groups collapse by method; search/method/status/review required filters remain server-side.
- Synthetic /preview31-demo?method=overview: six core sessions spanning all methods, one isolated session, one hypothesis, one reviewed judgment, two feedback records, one question/gap/requirement. Large mode adds 60 isolated synthetic sessions to demonstrate graph bound; metrics count full fixture population, directory retains six core sessions and explicitly labels scope. Shared A–H demo index. No API/database writes, real session creation or autonomous monitoring from demo.
- Commits: 1369090a2c1b5ebb11aa3e3ad131958065413a67, 669a0ba9902e9ddea3eb0383134b2cfb09d130c8, 40010eaabb75abd87fbef9406ff9b79dfe41c94d, d024a88a7e9185dceed73fff7d00606b7bd78b6d, 8ee2a7f59a5517a385b5d355dac7485e1729457d. Initial CI 85/86 tests: shared synthetic sessions array polluted by negative cross-project test, corrected fresh per-call copies and regression assertion. Initial desktop/mobile browser tests passed. Final run below.

### Verification
- [Initial H CI](https://github.com/CenkCTI/CIP/actions/runs/47361013312): desktop/mobile browser passed, 85 passed and one fixture mutation failure corrected in final code. [Initial PREVIEW-4 regression](https://github.com/CenkCTI/CIP/actions/runs/47361013225): verify and PostgreSQL fresh/upgrade passed.
- [Final H CI](https://github.com/CenkCTI/CIP/actions/runs/47361463103): verify in_progress, browser success at report cutoff. Do not equate synthetic UI with actual authenticated project.
- [Final PREVIEW-4 PostgreSQL](https://github.com/CenkCTI/CIP/actions/runs/47361463009): postgres passed fresh/upgrade. Fixture creates three sessions and a single explicit relationship, checks question and method population, unrelated session remains without links, creates feedback/requirement-gap link, resolving gap reduces outstanding open feedback count but leaves immutable feedback entries, validates cross-owner isolation.
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47361462985) at cutoff: in_progress. Preview cip-n6wdrx48g-cengo1.vercel.app state BUILDING for final code.
- Remaining: real authenticated browser flow with live disposable project and PostgREST exact-count query verification, large-investigation latency/DB load profiling, final integration. Existing QIC migration 100 not applied to live database. No new SQL schema, API, collector, production deploy, merge or live Supabase writes. Stop before I.

### 3.1H final observed checkpoint

Targeted test step, TypeScript and lint passed; browser passed; GitHub production build success.  Test Files  17 passed (17);       Tests  86 passed (86); ✖ 45 problems (0 errors, 45 warnings); ✓ Compiled successfully in 12.0s Final code preview cip-n6wdrx48g-cengo1.vercel.app READY. Final PREVIEW-4 verify and PostgreSQL passed. Full regression cancelled, not claimed passed. Authenticated browser and real PostgREST query verification remain open. No 3.1I implementation.


---

## Phase 3.1I — Visual Output Studio and Export

Date: 2026-12-04. Same Draft PR #102. Owner authorized 3.1I; no 3.1J implementation.

### Implementation
- Specification sections 62–69. Shared Create Analytical Output studio in Output mode of every SAT workbench and Judgment workspace. Existing live visual previews, canonical records, writer and history remain available. No database or API writes, report editor changes, new packages or migrations.
- Source adapter consumes validated shared projection and actual method-specific SB/KAC/QIC/ACH/ISC and judgment projections. Reject unavailable or mismatched method projection; output record selection scoped to authorized projection, not arbitrary supplied data. Affinity/decision cards, conversion/dependency edge diagrams, descriptive bar distributions, assumption/ACH matrix, manual observation/coverage intervals, judgment direct basis arrows and revision comparisons. QIC reporting lineage distribution is descriptive; selected drill-down exports only retrieved/reconciled page. Relationship outputs are sectioned explicit edge diagrams, not an unrestricted reproduction of React Flow. Aggregate bars retain original population denominator and are not recalculated by section filters. ACH sensitivity supports separate evidence exclusions and rationale, uses canonical sensitivity helper, records full/selected counts and deltas, no assessment mutation.
- Studio controls visualization, title, caption, appearance Light/Original, Forest, Night, search, group, Review Required, individual record selection, exclusion rationale, and section size 1/2/4. Exact source revision, question, scope, dependency references, legend and limitations remain visible. Generates validated preview with exact structured JSON and controlled SVG; settings/source changes invalidate existing preview. Analyst acknowledgement required before download; no fake persistence.
- Contract `citem.analytical-output.v1`, strict Zod schema, unique output identity, creation timestamp, source method/title/revision/time, output type/layout/appearance, question/scope/caption, filters/legend/limitations/warnings, included row records and explicit excluded local references (FILTER/ANALYST/OTHER_SECTION). Reconciles included/excluded population; local reference/version aliases replace internal UUIDs/tokens; only allowlisted projected fields. Detected private URLs/paths/credential-like text withheld; analyst-authored content can still contain sensitive information, review required. Raw owner identifiers and source payloads not serialized. Aliases local to output, not stable canonical identifiers across exports.
- SVG renderer controlled escaped text and fixed geometry; no scripts, external resources, event attributes, arbitrary HTML or foreignObject. Width 1440, height <=8192, conservative text wrapping, explicit scope, legends, warnings, exclusions; fails closed when safe size exceeded, choose smaller section, no silent record cropping. PNG native browser Canvas rasterizes the exact generated SVG (not UI screenshot); image dimensions and PNG signature verified, canvas reset and object URLs revoked. JSON versioned structured content; HTML accessible headings, labeled metadata, tables/list/relationships, restrictive CSP, no active scripts. CSV optional not implemented; no misleading graph flattening.
- PREVIEW-6 consumption contract prepared as portable output identity, validated rendered payload, accessible summary, selected dependency references, presentation config, provenance and limitations. No persisted frozen output/reconstruction, report editor or TipTap changes; persistence and exact historical provenance remain 3.1J. Judgment summary includes bounded dependency descriptors, full role records available in separate basis output. Dependency version aliases are local within a file; current context is not historical reconstruction.
- Shared demo index now includes I Output Studio at /preview31-demo?method=studio and direct six-method Output links. All synthetic, no live data. 
- Commits: 5b116d80124b4da40c573f8edec034a1717b3979, 40b4a838a0c34e5c1e63930633b5cb3365abc786, 34cd6ae2a64c33f96621fffbb4ebc17ca6ae5d9b, fefca5a8426cba6fb2ad67a30587280bfedc8c03. Initial test failure: prior A output placeholder assertion and overbroad escaped onerror regex, corrected to current behavior and actual tag/attribute semantics. Early controlled renderer bound added.

### Verification
- [Initial I CI](https://github.com/CenkCTI/CIP/actions/runs/47364368172): 92/94 targeted tests before two corrected assertions; 6/6 real browser download tests passed.
- [Final I CI](https://github.com/CenkCTI/CIP/actions/runs/47364695973): targeted test step passed, typecheck passed; verify success, build success, browser success at checkpoint. Six Chromium tests generate/download SVG PNG JSON HTML for each of the five SAT methods plus Judgment, validate SVG bounds and content, PNG signature/dimensions and decoded nonuniform pixel population, JSON revision/schema/population and same output identity in SVG/HTML, authorization acknowledgement, preview invalidation, no API writes. Light/Forest/Night covered. [Actual 24 generated files (GitHub artifact)](https://github.com/CenkCTI/CIP/actions/runs/47364695973/artifacts/15855664002), 3,934,106-byte ZIP upload verified. Synthetic desktop downloads, not live authenticated acceptance or visual design review.
- [PREVIEW-4 regression](https://github.com/CenkCTI/CIP/actions/runs/47364367942): PostgreSQL fresh/upgrade passed and typecheck passed. [Final regression](https://github.com/CenkCTI/CIP/actions/runs/47364695947): verify success, postgres success at checkpoint. No schema change for I.
- [Full regression](https://github.com/CenkCTI/CIP/actions/runs/47364696405): in_progress. Final code preview cip-aubvfkqu5-cengo1.vercel.app state READY at report cutoff.
- Remaining: real authenticated disposable-project export and cross-account navigation acceptance, visual review of actual downloaded figures, broad optional-output/near-limit/browser compatibility profiling. File outputs carry selected live projection and provenance limitations, not immutable persisted historical reconstruction. QIC migration 100 remains separate/unapplied to live project. No production deploy, merge, or live writes. Stop before J.


---

## Phase 3.1J — Historical Reconstruction and Frozen Analytical Outputs

Date: 2026-12-04. Same Draft PR #102. Owner authorized 3.1J; no 3.1K implementation.

### Implementation
- Specification sections 70–75. Actual canonical structured_analysis_revisions stores complete CREATE/METADATA session and ENTRY/ARCHIVE entry snapshots, each with a unique session revision. Migration 101 reconstructs a bounded complete prefix: verify contiguous revision count, CREATE at revision 1, scoped session/entry identity and revision for each event, latest metadata and latest saved entry per identity, including archived entries. Selected revision timestamp is the journal saved_at, not a fabricated old live timestamp. Bounds: <=10,000 revisions, <=600 entries, <=2 MiB bundle. Fail closed on missing/inconsistent history. No current dependency substitution. Judgment history uses exact saved version and role-specific basis, <=180 links.
- Dedicated owner-scoped History page for both sessions and judgments, linked from existing workspace. Paginated revision list, selected scope, comparison of metadata fields and added/removed/changed/archived/unchanged saved records, read-only workbench. Saved-only visual adapters cover SB affinity, KAC counts, saved QIC dimension populations, ACH saved cells, ISC observation windows and judgment summary/role arrows; generic saved records include archived state and explicit active-record relationships. Historical source quality, hypothesis and observation definition versions are exposed only where pinned. External historical dependencies and complete historical observation definitions/linked SAT contents are not reconstructed when unavailable. No historical live freshness assertion. 
- Additive migration `202612040101_preview31j_frozen_outputs.sql`: read-only RLS owner SELECT, no authenticated/anon direct write grants, no service_role direct table writes, immutable trigger; project deletion cascade preserved by existing project-scoped history trigger. Explicit same-project foreign keys to source session/judgment. Source token hashes canonical journal snapshot, not mutable live state. Exact immutable output payload, source revision/identity, output ID, type, creator/time, schema/renderer v1, SHA-256 content fingerprint, internal selected/excluded reference mapping and source token. Canonical record keys remain internal, not in downloadable output. No external storage. 
- Authenticated API uses existing origin/content-type/24 KB request validation and owner authorization. Strict input configuration only, no client snapshot payload. PREVIEW resolves canonical historical bundle and creates a validated bounded packet and receipt; FREEZE independently re-resolves bundle, recreates packet and compares receipt content fingerprint, requires explicit confirmation, rejects mismatches/expired receipt, then calls service-role-only commit function. DB checks owner, exact canonical source token, packet/selection bounds, source method/revision and idempotent output identity. Server-only service role existing configuration is required for real writes. Exact selected source revision is immutable even if a newer revision is created concurrently. 
- Frozen library and detail viewer render stored validated packet only, never current canonical values. Separate current freshness RPC reports latest source revision, historical state, changed/unavailable material/relations/hypothesis/assumption or judgment basis and canonical current review flag, across full saved source (not exhaustive selected-only dependency traversal). Current freshness does not alter payload; unavailable reads are disclosed. Renderer v1 semantic reproducibility; no promise of byte-identical raster across browsers or future renderer versions.
- Existing portable SVG/PNG/JSON/HTML output renderer retained; backward compatible optional captureMode FROZEN marks immutable packets. Frozen preview and download require analyst inspection. PREVIEW-6 stable read contract stored in payload; report editor and Node untouched. 
- Synthetic /preview31-demo?method=history, common A–J navigation, all six method fixtures and locally simulated source revision change, saved output list, fingerprint, freshness, re-download. In-memory only, reload clears; not a live persistence test.
- Migration reservation inspected branch, main sequence, open PR #96 and #85, remote ledger read only: 100 is the existing unmerged QIC migration, next repository sequence 101. CLI unavailable in this connector-only session; used existing naming convention. Neither 100 nor 101 applied to remote Supabase. No production deploy/merge. 
- Commits: 631ad0e1211971a6da285e9757c54cc0dc6ceaca, 2f2358629ea22bf2ce53b826d9e47192704ef2b2, 78d13f9919613350bd79ec9791d819b36655ae50, 4809847fb969fd02da96fa8e63dedebf3257dee0, c44deae8559d8e91387855cd591dc170bc11371a, 4a46bdcfc37e7aac2423e3e8ad9306590cb82de3, 70a0482d0788d25b04e69a4042a2af49603b1eae, c9677eca28409fc7199ccea95b270d6a01802345, a95d63152ca770b3be28c608583922410ad52e20.

### Verification
- [First complete J CI](https://github.com/CenkCTI/CIP/actions/runs/47368264348): 100/100 targeted, 21 files, typecheck, lint (0 errors, 45 existing warnings), production build success; Chromium 4/4 (SB/KAC/ACH/Judgment). Earlier JSX-in-try lint issue fixed. Real downloaded before/after JSON files byte-equal, SVG source identity retained, PNG signature verified. [Actual browser artifact](https://github.com/CenkCTI/CIP/actions/runs/47368264348/artifacts/15856578965). Synthetic browser only.
- [Selection provenance SQL regression](https://github.com/CenkCTI/CIP/actions/runs/47368864058): fresh and upgrade passed PREVIEW_31J_POSTGRES_ACCEPTED. Real canonical SB and KAC histories, actual judgment saved basis, three persistent SQL frozen records, replay, bad token rejection, privileged writer authorization, archived revision reconstruction, old payload/selection equality and current freshness, owner isolation, anon/direct mutation denial. SQL fixture uses a minimal packet envelope to test database, full strict packet exercised by TS/browser. [API and selection CI](https://github.com/CenkCTI/CIP/actions/runs/47368864034): browser in_progress, verify success; targeted test step passed (includes three mocked server API authorization/receipt tests). 
- [Latest J CI](https://github.com/CenkCTI/CIP/actions/runs/47369038717): verify in_progress, browser in_progress; [latest PostgreSQL regression with pre-101 real journal and isolated project erasure](https://github.com/CenkCTI/CIP/actions/runs/47369038571): postgres in_progress, verify success at report cutoff. Earlier PostgreSQL runs passed. Latest full regression validate success; previous broad regression cancelled. App-code preview cip-hb8v4uqt6-cengo1.vercel.app READY; final test-only commit preview cip-ev1pxevmz-cengo1.vercel.app READY.
- Remaining: real authenticated browser/API/Supabase integrated save and second-account read using disposable remote project; live migration approval/config verification, broad regression, historical scalability and raster visual review. New migration not deployed. Freeze implementation based on exact saved journal revision rather than arbitrary live projection or unrecorded dependency history. Stop before K.

### 3.1J final observed validation

API/selection CI verify complete: 103/103 targeted tests, 22 files, TypeScript, lint 0 errors/45 existing warnings, production build successful. Full regression 47369038575 passed: 1624 passed, 12 skipped, 256 files passed/5 skipped, production build successful. Final-code preview cip-ev1pxevmz-cengo1.vercel.app READY. Last observed job statuses: 47369038717: verify in_progress, browser success; 47369038571: postgres in_progress, verify success; 47368864034: browser in_progress, verify success.  Real authenticated remote integration and migrations 100/101 remain pending; stop before 3.1K.


---

## Phase 3.1K — Security, performance and final acceptance

**Status: implemented but partially validated.** Owner authorized final acceptance, explicitly prohibited merge without approval. See [final acceptance report](PREVIEW_3_1_FINAL_ACCEPTANCE.md), [output contract](PREVIEW_3_1_ANALYTICAL_OUTPUT_CONTRACT.md), [security and export](PREVIEW_3_1_SECURITY_AND_EXPORT.md). All twelve phase implementations are present; release gate remains open.

### Changes / architecture
Historical navigation fail-closed, projection indexing, QIC accessible tab selection, paged ISC timeline, optional visualization error boundary, export sanitization and 512 KiB limit, API security regression, integrated real canonical database and renderer fixture, near-limit and responsive test gate. Existing canonical writers and semantics preserved, no new migration in K. Principal files and commit list in final report.

### Analytical output and tests
- Earlier complete K verify run [47371760829](https://github.com/CenkCTI/CIP/actions/runs/47371760829), commit b52ee9d: 5/5 hardening tests, full regression **1629 passed, 13 skipped**, 257 files passed/6 skipped; typecheck, lint (0 errors, 45 existing warnings), production build passed. One skipped test is the explicitly gated real PostgreSQL integration, separately executed in the database job. Initial combined browser suite: 17 passed, 3 failed due to missing QIC selected-tab accessibility state; fixed in 8a451b5. Initial DB guard rejected a literal-dollar database name; fixed in be47867 without relaxing loopback/name checks.
- [Integrated PostgreSQL run 47372449205](https://github.com/CenkCTI/CIP/actions/runs/47372449205), commit be47867: fresh and upgrade both passed all migrations and canonical D–J SQL checks, including pre-existing journal reconstruction and isolated project erasure. Integrated fixture and one end-to-end database/renderer test passed in each mode (846 ms and 836 ms for the test body). Six full-schema frozen outputs, KAC mutation, dependency warnings, unchanged original payload/SVG, a seventh newer output, second-owner rejection. [Canonical export files](https://github.com/CenkCTI/CIP/actions/runs/47372449205/artifacts/15858279534) contain real JSON/SVG/HTML files from isolated canonical records, not screenshots or mock storage.
- The previous ISC UI assertion held a detached DOM region after filter-triggered pagination remount; test now queries the mounted region (8cb7fe0), retaining the expected one observation. This is a test update to the intended UI lifecycle, not removal of the filter assertion.
- Latest code + test commit 8cb7fe0a89fa1093dc7cf9b2aacaab95c79d5ceb: [final acceptance run 47373109115](https://github.com/CenkCTI/CIP/actions/runs/47373109115), observed at report cutoff: verify failure, browser success, postgres success. Check that run for final conclusions, not a prior green check.
- Earlier complete browser evidence for I: [24 real export files](https://github.com/CenkCTI/CIP/actions/runs/47364695973/artifacts/15855664002); J: [frozen output files](https://github.com/CenkCTI/CIP/actions/runs/47368264348/artifacts/15856578965). First K browser evidence [47371760829 artifact](https://github.com/CenkCTI/CIP/actions/runs/47371760829/artifacts/15860181053) includes failure evidence; it is not a clean acceptance artifact. Final K browser job uploads its own screenshots, viewport measurements and downloads.
- Legacy Phase 2.1A job [47372449582](https://github.com/CenkCTI/CIP/actions/runs/47372449582) failed before tests because PostgreSQL cluster '16 main' does not exist. This pre-existing infrastructure problem is not represented as a product regression or a passing test; do not silently disable the job. The dedicated K DB job uses its own PG16 service.

### Security / known issues
Authenticated remote browser/API, actual second-account login, manual readability/accessibility, live migration 100/101 approval/configuration and rollout remain pending. No remote writes. No merge. Existing legacy PostgreSQL cluster installation failure is disclosed. Next: finish release gate only with authorized isolated environment and explicit owner approval.


## Final hardening checkpoint

- Completed [47373109115](https://github.com/CenkCTI/CIP/actions/runs/47373109115): **20/20 Chromium tests passed**, both disposable DB modes and real six-method integration passed. [Browser evidence (screenshots, measurements, files)](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15859238333); [canonical export artifact](https://github.com/CenkCTI/CIP/actions/runs/47373109115/artifacts/15858314824). Near-limit target 5/5, measured 95.9 ms SB/600, 13.3 ms KAC/200, 34.8 ms ISC/600 + ACH/320. Verify stopped at React Compiler manual memoization lint error.
- Fix `a4038c4cfca261521e1ef8cd9973a2c1d4bab36d`: removed the redundant inner Timeline useMemo chain; parent filtered-lane memo, grouped overlap/indexing and 40-item pagination retained. A–F targeted regression, TypeScript and lint passed after fix. No functional or migration change.
- [Final code CI 47374177191](https://github.com/CenkCTI/CIP/actions/runs/47374177191) at checkpoint: browser success, verify in_progress, postgres in_progress. Final code targeted tests, TypeScript and lint passed; full-suite/build conclusion not yet observed.
- Vercel code preview READY: https://cip-8by40xsf0-cengo1.vercel.app/preview31-demo. Preview only, no production deployment. Live migration and actual authenticated isolated Supabase acceptance remain mandatory release blockers. PR stays Draft; no merge.
