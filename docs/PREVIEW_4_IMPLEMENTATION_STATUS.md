# PREVIEW-4 implementation status

## PREVIEW-4.0 — Remote repository preflight (partial)

- Baseline: main `ec10cf4d7b6f81e49cf2da5cdae1533266760af5`, verified through GitHub on 2026-12-02.
- PR #100 is merged/closed. Branch directly from the verified main commit, not a stacked PR. PRs #85, #96, #97 remain open and are not imported.
- Read AGENTS.md, package.json, PREVIEW-3 architecture/status, Stage 3 foundation, annotation credibility documentation, relevant source-processing code, source reader MITRE controls, Fusion types, and migrations 006, 058, 059, 092. Recursive main tree is not truncated. Main has migrations 001–092, including 084–092; open PR #96 includes 084; #85 includes its competing historical 069 and 068 work; #97 shows no migration in its returned diff. No new migration reserved or applied in this partial audit.
- Reuse `mitre_techniques` (unique project/technique ID), `source_annotation_outputs` (unique project/annotation/technique link and composite project foreign keys), existing actor/campaign/malware relations, owner checks, Fusion record identity and PREVIEW-3 sessions/judgments. No separate provenance ledger.
- Current source processing uses separate target creation and output insert, with compensation on failure. Atomic validated create-or-link remains required. Existing MITRE UI accepts free-text ID and AI normalization validates syntax, not catalog existence. Existing state is explicitly analyst-owned.
- PREVIEW-3 documented authenticated browser acceptance was unavailable; inherited results are not newly executed here.
- Official MITRE STIX repository release v20.1 (published 2026-11-05) verified via release API; annotated tag object fe094cfc533102f8eed3acefd89bb38a96fdf2c1. Upstream license requires reproduction of the copyright notice and license. Full Enterprise bundle retrieval failed because the connector response exceeded its limit; no verified dataset SHA-256 or installed catalog. Do not treat any fixture as official data.
- Environment: no /workspace/CIP checkout, terminal DNS cannot resolve github.com, no Docker CLI. Remote source inspection is not equivalent to a full working-tree audit. No authorized disposable CITEM DB established. npm lint/typecheck/test/build and migration/browser acceptance NOT RUN. No Node or production services started.
- Dependency decision: independent catalog tooling can be prepared without changing application behavior; database and application integration remain gated by full checkout, official dataset integrity and acceptance infrastructure.

| Slice | Status |
| --- | --- |
| 4.0 | Partial remote audit; local baseline and full source audit pending |
| 4A | Partial: pinned local-file importer, pure lookup/search and synthetic fixture checks; official data and integration pending |
| 4B | Not implemented |
| 4C | Not implemented |
| 4D | Not implemented |
| 4E | Not implemented |
| 4F | Not implemented |
| 4G | Deferred until P0 acceptance |

No production deployment, merge or migration execution. Draft PR only.

## PREVIEW-4A — Independent importer foundation
- Pinned upstream commit f59b03ecf828579d5f9e93683ce25b7e2e5fd9d7 and blob 4acfc94abd56693ca590ccab493c087deaa7cfb5, 55,277,605 bytes. Full raw fetch also exceeded connector limit. No official SHA-256 claimed.
- Added standalone STIX parser, offline import CLI, license, bounded search/lookup and synthetic fixture checks. Executed 13 pure JavaScript fixture checks in the available execution isolate; all passed. Node CLI, committed Node test runner, npm checks and full dataset import not executed. No application mutation or DB behavior changed.
- Official full-bundle validation and repository lint/typecheck/test/build remain mandatory gates before 4B. Historical tactic/sub-technique edge cases must be checked against the real pinned release.
