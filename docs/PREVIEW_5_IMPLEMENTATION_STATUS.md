# PREVIEW-5 — Implementation status
## Phase 0 — Architecture audit / approval gate
Date: 2026-12-19. Base main: 29674d8530b50f899a702b3dfb9836c745f33c10. Draft PR #108.
Scope: read-only repository/database inspection and plan, not feature implementation.
Implemented: architecture plan and this status record only.
Changed files: docs/PREVIEW_5_INTELLIGENCE_PRODUCTION_ARCHITECTURE.md; docs/PREVIEW_5_IMPLEMENTATION_STATUS.md.
Database changes: none. Production records and report history untouched.

## Migration follow-up — important correction/refinement
Source inspection of main migrations 202607300022_phase2_1f_intelligence_products_versioning.sql, 202612020091_structured_judgments.sql and 202612020092_structured_analysis_integration.sql confirms the report/structured contracts described in the architecture audit. Additional search discovered **202612040101_preview31j_frozen_outputs.sql already on main**, independently of open PR #103. It defines structured_frozen_outputs, structured_history_read_v1, structured_frozen_freshness_v1 and structured_frozen_commit_v1, immutable trigger, owner-scoped read policy and service-role-only commit function. Live catalog SELECT confirmed frozen table, history RPC and freshness RPC all absent. This is repository/database drift, not a feature to rebuild and not authorization to apply the missing migration.
Phase 1 must inspect and reuse the existing frozen-output contract (including service-role boundary and payload verification) after reconciling its dependency chain on an isolated database. Do not invent a parallel SAT freeze table/algorithm where the existing contract suffices. New report-specific provenance should link validated immutable outputs and copy bounded safe snapshot fields, without rewriting the existing analytical output. Keep legacy reports working even when frozen-output capabilities are unavailable; report an explicit unavailable state, not synthetic success. No production migration/deploy until separately approved.
The migration files reviewed corroborate existing 4 KB reference snapshot cap, typed FKs, security-definer report RPC ownership checks, judgment revision identity and select-only RLS. Full migration history checksum comparison remains outstanding.

## Verification and tests
- GitHub main source/PR metadata/changed file inspection: successful.
- Supabase project, catalog, policies, functions, constraints, aggregate count and frozen-output existence SELECT queries: successful.
- Local git clone: failed, DNS could not resolve github.com.
- Lint, typecheck, unit, build, E2E, disposable migration, two-account RLS tests: NOT RUN.
- Browser/rendering acceptance: NOT RUN.
- Public repository documentation omits private investigation ID, counts and content.

## Security / remaining risks
External disclosure currently lacks an explicit allowlisted export projection. Legacy exports can include internal UUIDs. Report publication RPC accepts SAVED without an APPROVED gate; new review policy must preserve explicit independent workflow semantics. Common report locking and expected revision across content/reference writes need concurrency tests. Existing trigger function broad ACL needs least-privilege review; not a confirmed exploitable vulnerability. No security findings described as fixed.

## Next phase
Phase 1 not started. Before feature implementation: reconcile frozen-output migration and open PR contracts; confirm full migration sequence, storage policies and test fixtures; execute baseline tests in an environment with network/runner access. Implement additive revision-aware report provenance, transactional insert/link and version snapshots only after user approval. No production migration, merge, publishing or deployment. Subsequent reference, citation and export design documents are deferred to their relevant phases.
