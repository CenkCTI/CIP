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
