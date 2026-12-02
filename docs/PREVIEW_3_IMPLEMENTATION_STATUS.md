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

## Final integration evidence

| Check | Result |
| --- | --- |
| `npm run lint` | Exit 0. 45 existing warnings and zero errors. |
| `npm run typecheck` | Exit 0. |
| `npm test` | Exit 0. 1,485 passed and 12 skipped in 222 passing and five skipped files. |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Exit 0. The Analysis and Judgment routes were built. |
| Fresh disposable PostgreSQL 16 acceptance | Passed the Fusion and PREVIEW-2 baseline and all PREVIEW-3 slice and integration assertions through 092. |
| PREVIEW-2 upgrade replay on PostgreSQL 16 | Passed with 085 followed by the original 084 and then 086–092. |
| Concurrent session save | Two real connections raced for the same revision. The first save succeeded and the second returned SQLSTATE 40001. |
| Historical and security behavior | Owner state persisted; other users, cross-project references and direct writes were denied. Source and annotation review changes flagged the judgment without changing the prior confidence or basis. |
| Bounded SQL writes | The disposable fixture wrote 300 ideas and a complete active 8 × 40 matrix. Representative runs measured about 0.2–0.4 seconds for ideas and 0.4–0.6 seconds for the matrix. These timings are SQL fixtures, not browser measurements. |
| Privacy | New analytical and M2A history cascaded when an isolated owned project was deleted. The pre-existing Fusion activity-audit issue was reproduced separately on a project with audited children. |
| Authenticated browser | Pending. The cloud workspace had no confirmed authorized Supabase application test project or test-account credentials. |
| Deployment | No live schema or application deployment performed. |

Integration added collection backlinks, related judgment links, Fusion usage in opened inspectors, reference filtering, idea pagination, and a material review guard before new ACH evidence revisions. Known constraints and browser acceptance are described in [architecture](PREVIEW_3_STRUCTURED_ANALYSIS_ARCHITECTURE.md) and [acceptance](PREVIEW_3_ACCEPTANCE.md).
