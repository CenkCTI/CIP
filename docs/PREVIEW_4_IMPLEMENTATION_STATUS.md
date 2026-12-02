# PREVIEW-4 implementation status

## PREVIEW-4.0 — Repository preflight

- Baseline: main `ec10cf4d7b6f81e49cf2da5cdae1533266760af5`, verified through GitHub on 2026-12-02.
- PR #100 is merged/closed. Branch directly from the verified main commit, not a stacked PR. PRs #85, #96, #97 remain open and are not imported.
- Read AGENTS.md, package.json, PREVIEW-3 architecture/status, Stage 3 foundation, annotation credibility documentation, relevant source-processing code, source reader MITRE controls, Fusion types, and migrations 006, 058, 059, 092. Recursive main tree is not truncated. Main has migrations 001–092, including 084–092; open PR #96 includes 084; #85 includes its competing historical 069 and 068 work; #97 shows no migration in its returned diff. No new migration reserved or applied in this partial audit.
- Reuse `mitre_techniques` (unique project/technique ID), `source_annotation_outputs` (unique project/annotation/technique link and composite project foreign keys), existing actor/campaign/malware relations, owner checks, Fusion record identity and PREVIEW-3 sessions/judgments. No separate provenance ledger.
- Current source processing uses separate target creation and output insert, with compensation on failure. Atomic validated create-or-link remains required. Existing MITRE UI accepts free-text ID and AI normalization validates syntax, not catalog existence. Existing state is explicitly analyst-owned.
- PREVIEW-3 documented authenticated browser acceptance was unavailable; inherited results are not newly executed here.
- Official MITRE STIX repository release v20.1 (published 2026-11-05) verified via release API; annotated tag object fe094cfc533102f8eed3acefd89bb38a96fdf2c1. Upstream license requires reproduction of the copyright notice and license. Full Enterprise bundle retrieval failed because the connector response exceeded its limit; no verified dataset SHA-256 or installed catalog. Do not treat any fixture as official data.
- Local checkout: `/workspace/CIP`, branch `feat/preview-4-processing-behavioral-enrichment`, synchronized to Draft PR #101 head `1476620a189188ea5e41be8ed031217a6e175bef` before 4C work. The superseded divergent local draft is preserved on local branch `backup/preview4-local-20261202` at `bfbd85b`; it was not pushed or mixed into the PR.
- Latest GitHub review on 2026-12-02: PR #101 remains Draft against main. PREVIEW-4A/4B checks passed. The two inherited red checks fail during PostgreSQL service installation on Ubuntu 26 before repository SQL or application tests execute; relevant PREVIEW-4 workflows are green.
- Dependency decision: 4C proceeded only after the checked-in official catalog, 4B mapping ledger, owner boundary and disposable PostgreSQL validation were available. No production service was started or modified.

| Slice | Status |
| --- | --- |
| 4.0 | Local and remote preflight complete |
| 4A | Catalog implementation and application CI passed; see run 46860126677 |
| 4B | Processing queue and catalog-backed atomic mapping implemented; isolated fresh/upgrade DB and targeted CI passed on c4d61d9; final regression/browser acceptance recorded separately |
| 4C | Implemented, locally validated and committed as `bb2c364`; CI pending |
| 4D | Implemented, locally validated and committed as `99d73ce`; CI pending |
| 4E | Implemented and locally validated; commit/CI pending |
| 4F | Not implemented |
| 4G | Deferred until P0 acceptance |

No production deployment, merge or migration execution. Draft PR only.

## PREVIEW-4A — Independent importer foundation
- Pinned upstream commit f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7 and blob 4acfc94abd56693ca590ccab493c087deaa7cfb5, 55,277,605 bytes. Full raw fetch also exceeded connector limit. No official SHA-256 claimed.
- Added standalone STIX parser, offline import CLI, license, bounded search/lookup and synthetic fixture checks. Executed 13 pure JavaScript fixture checks in the available execution isolate; all passed. Node CLI, committed Node test runner, npm checks and full dataset import not executed. No application mutation or DB behavior changed.
- Official full-bundle validation and repository lint/typecheck/test/build remain mandatory gates before 4B. Historical tactic/sub-technique edge cases must be checked against the real pinned release.

## PREVIEW-4A — continuation (2026-12-02)
- Fixed Node test/Vitest incompatibility observed in run 46855618247 (1,485 tests passed, catalog suite failed to load).
- Official full-bundle import succeeded in GitHub Actions runs 46859177323, 46859367672 and 46859741973. Pinned SHA-256: 539a843a7b53ed9749740b2123dddae3726b1a4831841c32aca740b011b910b5. Artifact SHA-256: 76ae2da5dbc9da3a93fc410e909ccd7df7490abdbfcd48f7dcf96afd9579c214. Deterministic two-pass import, 15 tactics, 867 technique records, 497 sub-techniques, 149 revoked, 12 deprecated, 16 historical sub-techniques with no active parent. No fabricated records.
- Added server-only offline loader, shared pinned release metadata, bounded gzip loading, artifact checksum verification, legacy resolution and targeted fixture tests. CI run 46859741973 passed targeted tests, official import and offline lookup. Generated gzip is attached to the branch with uncompressed checksum. No production changes, no DB migration, no 4B implementation.
- Full repository CI on final code remains to be verified; existing Phase 2.1A workflow failed before migration tests because PostgreSQL socket was unavailable (run 46859367772). No /workspace/CIP checkout or authorized browser/DB environment here. Do not equate catalog tests with end-to-end application or database acceptance. Do not start 4B until user directs and applicable gates are resolved.

## PREVIEW-4B — Processing & Enrichment (2026-12-02)
- Continued on PR #101 only, after official 4A catalog validation and full application CI (46860126677) passed. Main unchanged; 093/094 unreserved in main/open PRs at audit.
- Added Collection & Validation route /projects/[id]/processing, exact project-wide counts, bounded server filtering before pagination, separate eligibility, source/annotation quality, output types/counts and deep link opening existing Process / Extract. Source picker bounded to 200 (explicitly disclosed). Quality views unavailable => no fabricated grade/count, quality filter blocked, base queue remains readable.
- Shared Stage 3 dialog now uses one catalog-backed MITRE create-or-link panel, explicit selection, version, official metadata, context, rationale, project existence and quality. Accepted AI suggestions keep AI_SUGGESTED only when the exact suggested technique is selected. Server validates catalog membership; no client-supplied official metadata is trusted.
- Additive migrations 093/094: security-invoker queue views; 867 immutable catalog reference rows generated from checked-in A artifact and CI-compared; new nullable metadata on existing source_annotation_outputs; restrictive direct insert guard and explicitly owner-validated atomic map_annotation_attack_v1 RPC. Canonical unique constraints and existing provenance ledger reused; existing notes/legacy records preserved; analyst-owned processing state unchanged. No production migration/deployment.
- CI 46865161136 and 46865479629: targeted 35 tests, lint, typecheck, deterministic seed verification passed. Isolated PostgreSQL 16 fresh and upgrade complete migration chains passed owner/cross-user/anonymous checks, legacy preservation, create/link/replay, concurrent identical and competing mappings. Additional identity guard and picker tests are in the subsequent commit and must pass their own CI. Old Phase 2.1A installation workflow remains independently broken before SQL checks; 4B uses separate disposable PostgreSQL service.
- Full application regression/build and authenticated browser acceptance on final 4B are not claimed until verified.

## PREVIEW-4C — Fusion integration (2026-12-02)
- Added migration 095 with security-invoker, owner-filtered Fusion ATT&CK read models. Filter populations are limited to direct Investigation techniques, annotation mapping ledger rows and existing explicit actor/campaign/malware relationship rows. Source co-occurrence is intentionally excluded.
- Fusion Inventory accepts one exact normalized ATT&CK ID and applies the database containment predicate before ordering and pagination. If migration 095 is absent, the page keeps existing records readable and explicitly says the requested ATT&CK filter was not applied.
- Annotation and technique inspectors expose original source wording, exact annotation deep link, mapping origin/action, reporting context, analyst rationale, catalog version, official metadata and separate source reliability/information credibility. Technique inspection also lists explicit entity associations. Copy explicitly avoids claims of observation, corroboration, independence or attribution.
- Local validation: nine targeted Vitest suites passed (52 tests); typecheck, targeted lint and diff checks passed. Disposable PostgreSQL 16 fresh and upgrade paths both passed the full migration chain, mapping concurrency/replay tests, exact filter population, cross-owner isolation and anonymous denial. Production migrations were not applied.

## PREVIEW-4D — Behavioral analysis (2026-12-02)
- Preserved `/projects/[id]?tab=mitre` and replaced its primary surface with Adversary Behavior Analysis: dynamic catalog-derived Matrix, compact Techniques table, relationship profile context, official-detail inspector, project/catalog scope, tactic/platform/source/entity/mapping/assessment filters, collapsible sub-techniques and explicit reference-only creation. Existing analyst-authored technique CRUD and relationship editing remain available in the same destination.
- Added migration 096 with an owner-scoped assessment identity, immutable revision stream, current read model and fixed-search-path mutation RPC. `NOT_ASSESSED` remains derived absence. Observed and not-observed states enforce explicit supporting material; not-observed also requires a bounded observation window, coverage and limitations. Request replay is idempotent and stale expected revisions conflict.
- Freshness is limited to explicit dependencies: relevant technique/catalog definition, referenced annotation provenance/availability/credibility and mapping provenance. Changes preserve the historical assessment and expose Review Required. Assessment state remains separate from reporting context, source quality, confidence, corroboration and attribution.
- Local validation: ten targeted suites passed (56 tests), typecheck, targeted lint and the optimized Next.js production build passed. Disposable PostgreSQL 16 fresh and upgrade paths passed full migration, revision, replay, stale-write, unsupported-absence, immutable-history, cross-owner and anonymous checks. No production migration or deployment was performed.

## PREVIEW-4E — Structured Analysis integration (2026-12-02)
- Reused PREVIEW-3's canonical material resolver, session revisions, dependency freshness, method workspaces, findings, Analytical Judgments and Collection Feedback. Migration 097 preserves the existing resolver function identity and extends it with distinct `MITRE` taxonomy/mapping context and explicit `BEHAVIOR_ASSESSMENT` material.
- A MITRE material remains a canonical Investigation Technique with bounded explicit annotation-mapping context; it is not an observation. An analyst must explicitly select a behavioral assessment material to pin its current immutable review revision. A later assessment revision marks only sessions that selected that dependency as Review Required, preserves the old session basis, and propagates through the existing exact-version judgment dependency hash.
- Structured Analysis and Fusion now link to the explicit assessment dependency picker. Session material context labels taxonomy, mapping and analytical interpretation separately. ACH, KAC, QIC, brainstorming, signposts, judgments and collection feedback keep their existing semantics and do not receive automatic consistency, confidence or support changes.
- Local validation: Structured Analysis, Fusion and PREVIEW-4D targeted suites passed (23 tests), typecheck and targeted lint passed. Disposable PostgreSQL 16 fresh and upgrade paths passed exact revision pinning, dependent-session freshness, historical basis preservation and cross-owner denial. No production migration or deployment was performed.
