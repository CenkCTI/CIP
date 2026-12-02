# PREVIEW-3 implementation status

## Repository and dependency preflight

- Integration baseline is main `80a8cfaad759f980495313ab5d4e1ff8f688e093`. PREVIEW-1 (#98) and PREVIEW-2 (#99) are in that baseline. The starting checkout was PREVIEW-2 `cc1e10d`, with generated `public/vendor/` left outside version control.
- The open PRs at preflight were #85, #96 and #97. Reviewed #96 at `c2d393506ea3f4ec1392b6c15685bd4f13e70f2d`. The branch incorporates the original M2A persistence, owner-scoped routes, UI, documentation and tests. The older navigation diff and standalone PR workflow are excluded. #97 and #85 remain separate.
- Keep the original `202611130084_stage4_2a_hypothesis_workbench.sql` as the sole creator of the M2A objects. Validate both normal filename order and an explicit `085 → 084` upgrade before ACH. Supabase CLI deployments with an already recorded 085 require reviewed inclusion of missing older migrations, rather than rewriting the ledger. Supabase CLI and an authorized live development ledger were unavailable in this task.
- Reuse owned-project Supabase access, the Fusion canonical inventory, Stage 4.1 A–F/1–6/lineage, PREVIEW-2 annotation assessments and existing Collection/Direction records. Analysis Canvas, attribution hypotheses and Intelligence Products retain their separate persistence.
- Workspace has Node 24, locked npm dependencies and a separate disposable CİTEM PostgreSQL 16 target. A Supabase runtime binding is present but is not confirmed as an authorized test project.
- Repository commands are `npm run lint`, `npm run typecheck`, `npm test`, and `NEXT_TELEMETRY_DISABLED=1 npm run build`.

## Slice checkpoints

| Slice | State | Acceptance |
| --- | --- | --- |
| 3A Shared Analysis Core | Validated core | 37 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL fresh and 085 → 084 upgrade passed |
| 3B Brainstorming and KAC | Validated | 14 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL conversion and revision acceptance passed |
| 3C QIC | Validated | 8 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL scope, deduplication and snapshot acceptance passed |
| 3D ACH | Validated | 16 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL membership, matrix revisions and dependency acceptance passed |
| 3E Indicators & Signposts | Validated | 10 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL coverage, immutable observations and feedback passed |
| 3F Analytical Judgments | Validated | 34 targeted Vitest tests, TypeScript, targeted ESLint, PostgreSQL revision, dependency change and reevaluation passed |

3A provided distinct sessions, three-panel workspace, immutable change history, reusable references, original record links, Fusion handoff, findings, feedback and relationships. The picker confirms one record at a time. Full authenticated browser acceptance was unavailable.
3B added separate editable brainstorm modes, categorized conversion to M2A, KAC and Collection, and revisioned assumptions. Signpost and draft judgment conversion are enabled with their own slices.
3C added Investigation and selected-material scopes, separate quality distributions, scoped corroboration validation, and historical snapshots. SQL acceptance counted 55 unreviewed passages across inventory-page boundaries and preserved the old fingerprint after a source provenance change.
3D reuses canonical M2A hypotheses, adds independently assessed matrix cells and diagnosticity, and provides an analyst-controlled sensitivity view. Local SQL acceptance preserved historical cells and caught a changed hypothesis and source. Browser and near-limit matrix performance acceptance remain pending.
3E added signpost definition and observation records, documented coverage and manual trigger assessment. SQL acceptance verifies Unknown versus Not observed, rejects unsupported absence, and creates a linked review requirement.
3F added owned judgment revisions, analyst confidence, exact historical basis, source and session change warnings, and an exact-version read endpoint for future Products. The SQL scenario reviewed a judgment drawing on four methods, changed source provenance, and confirmed the historical reviewed judgment and confidence survived reevaluation.
