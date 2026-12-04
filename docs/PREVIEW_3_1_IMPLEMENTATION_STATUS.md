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
