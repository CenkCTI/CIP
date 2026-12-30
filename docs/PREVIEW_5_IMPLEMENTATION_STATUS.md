# PREVIEW-5 · Phase 0 status

2026-12-19 · Base main 29674d8530b50f899a702b3dfb9836c745f33c10. Independent replacement for the audit in #108. Phase 1 authorized. See the latest entry below.

## Scope and changes

Documentation only. No application, schema, data, deployment or publication changes. The audit carries forward #108 and corrects the frozen-output dependency in the architecture itself. Proposed tables, workflow rules and tests remain unimplemented.

- [PREVIEW_5_INTELLIGENCE_PRODUCTION_ARCHITECTURE.md](PREVIEW_5_INTELLIGENCE_PRODUCTION_ARCHITECTURE.md)
- [INTELLIGENCE_PRODUCT_REFERENCE_MODEL.md](INTELLIGENCE_PRODUCT_REFERENCE_MODEL.md)
- [REPORT_CITATION_AND_PROVENANCE.md](REPORT_CITATION_AND_PROVENANCE.md)
- [REPORT_EXPORT_AND_DISCLOSURE.md](REPORT_EXPORT_AND_DISCLOSURE.md)
- PREVIEW_5_IMPLEMENTATION_STATUS.md (this record)

## Verification

- GitHub read checks succeeded for main, open PRs, both prior documents, requested source and documentation, renderers and selected migration SQL.
- Read-only live catalog queries confirmed report policies, version RPC locking and missing frozen output capabilities. Scoped aggregates agreed with the supplied baseline across all 14 categories. No investigation data is reproduced here.
- Local checkout failed during HTTPS access. No lint, typecheck, unit, build, browser, E2E, migration replay, concurrency or two-account RLS tests ran. Catalog inspection alone cannot establish runtime enforcement.

## Risks and next phase

Reconcile migration contents and dependencies, check storage policies and test baseline fixtures on a disposable database. Resolve the four-row capture constraint before promising full matrix support. Verify that publication policy binds to the exact approved version and that legacy reference writes cannot bypass concurrency checks. Keep internal exports restricted until external disclosure tests pass. Recheck overlapping PRs before coding.

Phase 0 closed. No production migration, deployment, merge or real report edits are authorized.

## Phase 1 · Analytical Reporting Foundation

**Scope and implemented features.** Backend only. The draft read returns draft revision, reference generation, current version number and the pinned vs latest source revisions. JUDGMENT resolves a precise revision and ordered basis. SESSION binds an existing frozen session output, including selection and renderer version. UNLINK removes only the scoped draft binding. The read action returns a legacy marker for pre-migration versions. The existing editor and its legacy RPC remain usable. No picker or new controls ship here.

**Changed files**
- supabase/migrations/20261219000100_preview5_report_provenance.sql
- src/app/projects/[id]/reports/provenance-actions.ts
- scripts/test-preview5-provenance.mjs
- docs/PREVIEW_5_IMPLEMENTATION_STATUS.md

**Architecture and database changes.** Proposed migration adds report_reference_state, report_analytical_references and report_version_provenance, composite keys, a frozen identity index, counters, triggers and RPCs. The version insert trigger captures both legacy and checked save paths in the existing transaction. Historical JSON has no live target joins. New saves compare the reviewed version number as well as draft and reference counters. Latest mutation receipt supports immediate retry. A changed generation requires reload. No migration applied to the live database.

**Security.** Owner-scoped reads, locked writes, typed target checks, no browser-authored snapshots. Maximum 100 links, approximately 1.2 MiB per snapshot and 4 MiB total. Oversize input fails atomically. Treat all copied material as internal, untrusted data. No external export of new fields. No security-definer helper grants to ordinary clients.

**Verification and results.** Targeted strict TypeScript compilation passed for the new actions and their direct source dependencies using the repository tsconfig. In an isolated checkout install @electric-sql/pglite@0.6.3 and pg locally without saving dependency changes. Run:
```sh
node scripts/test-preview5-provenance.mjs
node scripts/test-preview5-provenance.mjs --native
```
Both passed. Native mode requires initdb and pg_ctl on PATH under a non-root account. PostgreSQL 17.12 also passed concurrent unlink vs checked version (wait, reject stale write, no new version). Fixture covers missing prerequisite, legacy marker, cross-project and second-owner denial, anonymous access, stale counters, duplicate requests, frozen selection, oversized rollback, history immutability and source removal. It uses simplified prerequisite tables, simulated identities and the original version RPC and immutable guard from migration 022. This is not a full Supabase replay. Repository-wide lint, typecheck, build, Vitest, browser and live API tests were not run.

**Limitations and rollout.** The live schema lacks migration 101's frozen-output contract. The new migration stops before creating objects when that table is absent. Reconcile dependencies in staging and rerun against the complete migration chain before deployment. No automatic backfill. Disable new writes first on rollback and preserve snapshot readers. Legacy save clients benefit from automatic snapshots but do not send expected counters. Checked clients must flush autosave and submit the counters from the reviewed state. New reads expose revision differences, not a full dependency freshness audit. Legacy delete lock ordering and end-to-end autosave contention still need integration tests.

**Deferred work and next phase.** Phase 2 workspace UI requires approval. Phase 3 owns the picker, combined document insertion and binding, and complete matrix handling beyond existing packet limits. No merge, production migration, deployment or publication approved.

## Phase 2 · Production workspace UI

**Scope and implementation.** One keyed report editor hosts the report navigator, H1–H3 jumps and validated section append, word count, text search, focus and read-only draft preview. Desktop rails collapse independently. Below 1000 px of workspace width, each rail opens in place with a document return control. The inspector groups material previews, legacy insertion and reference actions, metadata, review, history, exports and management. Confidence is labelled as the latest saved version's value. Editor and lifecycle states remain distinct.

**Architecture decisions.** Keep the TipTap instance, autosave hook and version form mounted across panel switches. Flush before changing reports. Block failed or conflicted navigation. Use existing node types and renderers. Manual completion is session-only and keyed to the heading node. No analytical sufficiency inference. The existing lifecycle form still uses the legacy save RPC. Preview is a read-only document view, not a paginated export proof.

**Changed files**
- src/components/reports/report-editor.tsx
- src/components/reports/analytical-references.tsx
- src/components/reports/product-lifecycle.tsx
- src/app/projects/[id]/reports/[reportId]/page.tsx
- src/components/reports/report-navigator.tsx
- src/components/reports/production-workspace.css
- tests/report-production-workspace.test.tsx
- docs/PREVIEW_5_IMPLEMENTATION_STATUS.md

**Database and security.** No new migration or production write. Owner check precedes scoped reads. Read minimal fields for up to 100 recent report files and 50 judgments, sessions or claims per category. Current source selector retains its 200-row bound. Missing optional data or absent Phase 1 RPC does not block the original editor. Do not treat legacy counts as complete provenance. Material text is rendered as React text. New tabs use isolated opener behavior.

**Verification and results.**
- Targeted ESLint on all six changed TSX files and strict TypeScript for the report page, component dependencies and test passed. Partial local checkout with a declaration for the unrelated delete action and CSS import. Local lint used TypeScript 6 for compatibility. No dependency changes committed.
- Vitest report-production-workspace.test.tsx passed 3/3. Covered retained editor and form state, manual checks, pinned revision warning, read-only toggle, conflict handling and successful navigation after flush.
- Isolated Chromium smoke passed at 1370×850 and 375×760 with real TipTap, autosave, CSS and synthetic data. Checked cursor continuity after toggles, heading append/jump, reference type selection, mobile overflow, preview and conflict-blocked navigation. Mocked navigation and server responses. No authenticated full-app E2E, full build, repository-wide CI, assistive technology or live export verification performed locally.

**Known limitations and next phase.** Manual checks reset when the report closes or a heading changes. Search matches exact text within individual text nodes. Preview lists are bounded. Source coverage per section needs citation bindings. Templates, visual insertion and A4 preview remain in their later phases. Phase 3 requires approval before adding the unified IR-aware picker and transactional insertion/linking. The deployment prerequisite from Phase 1 remains open.


## Phases 3–5 — Material transfer, publication and visuals

### Phase 3
Added a paginated project-scoped material picker with direct/inherited IR filters, source, status, confidence, method, date and text filters. Selections persist across pages. Insert, link and combined actions use a report lock and revision checks. Judgment revisions and frozen session outputs retain their pinned identity. IOC tables support display defanging, selected columns and CSV export. ATT&CK output distinguishes reviewed behavior from catalog entries.

### Phase 4
Added citation registration, first-use numbering, bibliography rebuilding and orphan checks. Source claims and annotations can reuse their source's bibliography identity. Added product metadata, manual TLP selection and seven editable English/Turkish outlines. TLP follows FIRST TLP 2.0 and grants no access rights. Snapshot metadata and figures are captured with each new version.

### Phase 5
Added attack-chain and selected graph diagrams, timeline tables and diagrams, KAC/QIC/ISC tables and ACH matrix rendering. ACH preserves all loaded evidence and hypothesis coordinates, labels missing cells and supports explicitly excluded evidence for sensitivity views. PNG upload/paste is bounded and decoded on the server, with ancillary metadata removed. Figure captions, alternative text, size, alignment and export inclusion are stored with version snapshots. PDF, HTML and Markdown include opted-in figures.

### Changed files and database
New migration `20261219000200_preview5_production.sql` adds the material view, production state, immutable version capture and transactional transfer RPC. Application changes are in `src/lib/reports`, `src/components/reports`, report page/API routes and `use-autosave.ts`. Tests are in `tests/production-*.test.tsx` and `scripts/test-preview5-provenance.mjs`.

### Verification
- Targeted TypeScript and ESLint passed. Vitest passed 11/11 across four files.
- Disposable PostgreSQL 17.12 and PGlite contract tests passed, including stale transfer rollback, owner isolation, immutable snapshots and concurrent version rejection.
- Chromium synthetic-data smoke tests passed on desktop and mobile, including IOC insertion, citation generation, visual insertion and autosave continuity.
- Synthetic draft/version PDF, HTML and Markdown exports passed. PDF text and embedded image inspection confirmed Turkish text and figure inclusion settings.

### Limitations and rollout
Tests use a partial database fixture and mocked browser authentication/API responses. Full Supabase migration replay, authenticated end-to-end testing and repository-wide CI remain outstanding. The live database lacks the earlier frozen-output migration. Review and apply the dependency chain in staging first. No production migrations or data writes were performed.

Citation markers use existing bold/italic text formatting and are renumbered through the explicit rebuild action. Manually styled numeric markers can be interpreted as citations. Figures appear after the document body. The PNG path accepts bounded non-interlaced RGB/RGBA images. Canvas/graph output is a selected edge diagram with a corresponding table. Existing export formats remain available. Full DOCX, external disclosure enforcement and publication quality checks are scheduled for later phases. The existing version form still uses the legacy save workflow. No merge or deployment was performed.


## Phase 6 — Export and dissemination

Added a shared document projection, A4 browser preview, PDF contents outline and editable DOCX output using docx 9.18 (MIT). Word output uses native paragraphs, headings, tables, headers, footers, page fields and embedded approved figures. PDF, HTML and Markdown remain available. Preview supports draft, selected and authoritative versions.

The external profile removes links, UUIDs, email addresses, selected storage paths, internal metadata, reference appendices and figures. It defangs IPs and domain-like text. External downloads require a matching preview digest and explicit confirmation. Text still needs human review for sensitive prose and unfamiliar identifiers. External figures are currently excluded. No source is automatically approved for public disclosure.

Changed files include `src/lib/reports/dissemination.ts`, `src/lib/reports/docx.ts`, the export route, PDF renderer, preview component, workspace styles, dependency manifests and `tests/report-dissemination.test.ts`.

Verification passed for targeted TypeScript/ESLint, 13 Vitest tests and synthetic exports in all four formats for draft and selected version. Tests inspected editable Word XML and rejected unreviewed external downloads. Dependency audit reported zero vulnerabilities in the tested local installation.

Browser pagination is approximate. Full authenticated E2E, full Supabase migration replay, large-table PDF pagination and repository-wide CI remain unverified. No production migration, deployment or merge was performed.

## Phase 7 — Quality review and publication gate

Added a version-specific quality review with blocking integrity findings, advisory findings and an explicit analyst rationale. Approval is bound to the reviewed fingerprint. Publication recomputes the fingerprint and rejects changed or unapproved versions. The proposed migration removes authenticated access to the legacy publication RPC and exposes the reviewed publication wrapper.

The review checks frozen reference and citation integrity, figure metadata and selected source revision changes. These checks do not establish analytical correctness or automatically authorize external disclosure. Review decisions are immutable and owner-scoped.

Targeted TypeScript and ESLint passed. Six Vitest files passed with 14 tests. Disposable PostgreSQL and PGlite contract tests passed for review approval, owner isolation, publication bypass denial, changed review basis and existing transfer/concurrency checks. The review timing is a small synthetic fixture and does not establish production performance.

Full Supabase migration replay, authenticated end-to-end testing and repository-wide CI remain outstanding. Stage the complete migration chain and updated clients together because legacy publication calls will lose permission. No production migration, deployment or merge was performed.

## Phase 8 — Final acceptance and release readiness

Fixed the npm lockfile and PostgreSQL CI setup, mounted visual controls, and routed version creation through the checked workflow. The proposed review migration revokes direct legacy creation and publication RPC access. Internal DOCX and version exports now include frozen analytical provenance.

See [release readiness](PREVIEW_5_RELEASE_READINESS.md) for the 25-check traceability matrix, test evidence, and remaining staging blockers. Full repository migration replay passed on disposable PostgreSQL 16 with a Supabase-compatible fixture. Live inspection was read-only. The live schema lacks the frozen-output contract and its migration history differs from the repository. No production changes, merge or deployment were performed.

## PREVIEW-5.1 · Single report export panel · PR #110

The Export tab is the only report download surface. PDF is the default. DOCX, HTML and Markdown use the same draft or version. The three primary actions save pending edits, then download the draft, create a version, or create and download that exact version. History and Settings have no independent download actions. Only Review can issue an approved version.

- The editor derives assessment fields from Turkish or English headings and reports missing sections. An optional change note stays in history. The legacy RPC requires nonempty fields, so an em dash represents missing or oversized display fields. The full document remains in the immutable snapshot. The confidence rating is separate from prose. A clipped historical explanation cannot be reconstructed.
- The checked write compares draft revision, reference generation and version number. After a successful write, a failed download can be retried using the returned ID. External files require explicit review of the projected text and a matching digest.
- Pasted SRC labels can be linked explicitly from Export using unambiguous project matches. The resolver never guesses from row order. Automatic suggestions require a complete catalog of at most 500 sources. The transfer RPC processes at most 25 selections per click. Unknown or ambiguous labels require analyst review.
- Exports use frozen source details and included figures. Empty appendices, workflow labels in front matter, duplicate assessment text and raw provenance JSON are suppressed. Wide PDF tables repeat their identifying column and headers across groups. The PDF contents page uses measured heading locations for documents with three or more headings.

### Verification on disposable fixtures

Local checks used npm ci, ESLint, TypeScript, Vitest, a production build and Chromium with synthetic action and HTTP responses. The browser test exercises double-click protection, failed download recovery, external review, autosave conflicts, analytical transfers, IOC, citations, ACH, SAT, PNG and publication. PDF tests read rendered text and page numbers. PostgreSQL 16.16 passed the full migration replay, two-owner isolation and the fresh and upgrade test scripts. No production migration is required by this change.

Authenticated staging with a disposable project is still needed to verify the complete browser-to-Supabase flow in the target environment. No live investigation was edited or published.
