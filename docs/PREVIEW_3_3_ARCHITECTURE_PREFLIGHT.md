# PREVIEW-3.3.0 — Intrusion & Threat Analysis architecture preflight

Status: repository and read-only database preflight completed; implementation and release acceptance are separate gates.
Baseline: main at `bd298aeba154be3d6a2c4ac6d901f501df0c3360` (PR #102 merged).
Scope: CİTEM only. Do not change BAYKUSH Node, collectors, production data, deployment or prior migrations.

## 1. Verified integration points

| Layer | Existing implementation | Required change |
|---|---|---|
| Method schema | `src/lib/analysis/structured/schema.ts`: SB/KAC/QIC/ACH/ISC, strict metadata/save schemas | Central typed registry with DM/CKC/POP, separate category, method-specific validation |
| Mutation API | `src/app/api/projects/[id]/analysis/sessions/route.ts`: requireOwnedProject, saveSchema, structured_save_v1 | Keep same endpoint and authorization; do not introduce independent CRUD |
| SQL persistence | Migration 086: sessions, entries, revisions, method CHECK, structured_method_entry_v1 dispatcher and structured_save_v1 | New forward migration; extend constraint and dispatcher, add explicit method/kind validation in subsequent phases |
| SQL invariant | Migration 092: structured_validate_entry_commit_v1 and reverse indexes | Preserve existing limits/ACH checks; add scoped reference/lifecycle constraints without weakening legacy checks |
| Material resolution | Migration 086 structured_material_v1; migration 097 adds ATT&CK-aware resolver; structured/queries.ts materialChoices | Reuse material lookup and pinned basis; extend narrowly only for verified canonical entities |
| Directory | analysis/page.tsx, structured/visual/overview-projection.ts, overview.tsx | Registry-driven grouping/selection; preserve existing five methods and synthesis |
| Workbench | analysis/[sessionId]/page.tsx explicitly dispatches existing methods | Add method-specific workspace with real actions; keep Visual/Records/Output/History shell |
| Shared projection | structured/visual/projection.ts hardcodes kinds and edge roles | Versioned record/relationship projection for new kinds; fail closed on invalid reference |
| Judgments | structured/judgments.ts; structured_judgment_sessions_v1 (092) | Reuse session/finding bases and add explicit pinned basis only where supported |
| History | structured/visual/history-model.ts, migration 101 journal replay and frozen outputs | Preserve exact journal reconstruction, archived records and pinned context; no current-state substitution |
| Output | structured/visual/output-model.ts hardcodes methods; output-render.ts controlled layouts | Preserve v1 packets and renderer; add versioned layouts and validation for new models in G |
| Portability | No CTM implementation found in main tree | Define typed reference/remapping contract; actual CTM import/export gate depends on PREVIEW-3.2 |

### Current safety boundaries
- structured_save_v1 is a SECURITY DEFINER RPC with explicit auth.uid/project owner check, fixed search_path, request hash and advisory lock, expected revision, session row lock and atomic journal. Preserve all of these; never grant direct table mutation to clients.
- Existing limits: 600 total entries including archived entries per session, 24,000-byte mutation payload, 32,768-byte stored entry, 65,536-byte journal change; history replay maximum 600 entries. Frozen payload/selection each 524,288 bytes in migration 101.
- Migration 092 enforces per-method caps and stale material checks for ACH. Do not replace these with weaker checks.
- Current UI material search is scoped to project, 20 records per page. Never use an unscoped UUID lookup.
- New method-specific references must be validated in SQL against project, session where appropriate, allowed kind, active status, and pinned revision as appropriate. Cross-session model links require explicit same-project resolution. Reject malformed, archived or foreign references; do not silently repair them.
- No automatic attribution, external scan, blocking, detection-rule deployment or AI-generated canonical assessment.

## 2. Canonical data map

The existing material type is a typed project-scoped reference, not a copied indicator or evidence record.

| Analytical use | Canonical record/type | Treatment |
|---|---|---|
| Diamond adversary | ACTOR / threat_actors; attribution hypothesis context | Unknown permitted; actor association is analyst assessment, not proven identity |
| Diamond infrastructure | INDICATOR / indicators; INFRASTRUCTURE_CLUSTER / infrastructure_clusters | Reuse indicator type/value; exact match is not actor attribution |
| Diamond capability | MALWARE / malware; MITRE / mitre_techniques; CVE / cves; BEHAVIOR_ASSESSMENT | Link actual capability evidence; distinguish reported and inferred |
| Diamond victim | No VICTIM material type in current resolver | Permit explicitly unknown or analyst-described target with evidence in B; no fake actor/IOC. Reuse an existing canonical target only after its schema/ownership is verified; new target registry is separate if needed |
| Event/phase evidence | EVIDENCE / evidence; TIMELINE_EVENT / timeline_events | Pin source records and keep event time separate from recording time |
| Source context | SOURCE, ANNOTATION, SOURCE_CLAIM, SOURCE_CLAIM_ASSERTION | Preserve existing source/annotation/assertion/lineage metadata |
| Campaign context | CAMPAIGN / campaigns | Link without merging distinct campaign/event assessments |
| Collection | INFORMATION_GAP / investigation_information_gaps; COLLECTION_REQUIREMENT / collection_requirements | Reuse FEEDBACK; no inferred gap completion |
| Analyst context | RESEARCH_NOTE / research_notes | Record reason, not a substitute for source evidence |
| Detection | MITRE/BEHAVIOR_ASSESSMENT/INDICATOR/MALWARE/EVIDENCE; existing preview-4g detection opportunities | Verify detection-opportunity canonical key and access contract before extending material resolver in E |

## 3. Shared analytical contract

Keep existing session lifecycle. Add method codes DM (Diamond Model), CKC (Cyber Kill Chain), POP (Pyramid of Pain), grouped as INTRUSION_ANALYSIS separately from STRUCTURED_ANALYSIS. JUDGMENT remains a synthesis output, not a session method. Registry holds code, title, purpose, output, category, supported entry kinds/views, history/export support. Expose only actually working actions; do not advertise incomplete model CRUD or export. In A, provide working session creation/metadata, common materials and revision history for all three with honest capability boundaries.

New records use the existing journal and canonical save path:
- DM_EVENT, DM_FEATURE, DM_RELATION, DM_THREAD, DM_GROUP, DM_MEMBERSHIP.
- CKC_PHASE_ASSESSMENT, CKC_ACTIVITY, CKC_CONTROL.
- POP_DETECTION, POP_COVERAGE_REVIEW, POP_PRIORITY.
- Existing MATERIAL, FINDING, FEEDBACK, RELATION continue to be shared.
- Distinguish shared project canonical records from session-local analytical assessments; linking same evidence to three sessions does not create three evidence rows. Cross-model projection is computed, not a separate source of truth.
- Each assessment must expose uncertainty, rationale, supporting/contradicting evidence, applicable temporal bounds, and information gaps. Pin references and distinguish stale, unknown and unavailable dependency states.
- Initial implementation caps (not benchmarks): 100 Diamond events, 24 features/event, 20 threads and 20 groups per session, 48 visible graph nodes/120 edges, 7 Kill Chain phases, 200 Pyramid detection assessments. All subject to 600 entry and byte limits. Report total vs displayed; avoid hidden truncation.

## 4. Phase gates

| Phase | Deliverable | Acceptance gate |
|---|---|---|
| 3.3.0 | This architecture preflight and canonical map | Reviewed repository constraints, actual DB dependency status, planned test/release boundaries |
| A | Registry, SQL/Zod method expansion, shared material/navigation and session creation | All 8 methods create correctly via canonical RPC; legacy five regressions; invalid kind/method and foreign material rejected; revision and replay tests |
| B | Diamond event board, meta-features, comparison and inspector | Unknown corner allowed; multiple features and explicit evidence; project-safe references; revision/history |
| C | Pivot, threads/groups and bounded graph | Recorded/exact/candidate separated; accept/reject rationale, branches, explicit grouping; no automatic attribution |
| D | Kill Chain workbench and defensive matrix | Independent phase assessments; UNKNOWN vs NOT_OBSERVED (requires interval/telemetry) vs NOT_APPLICABLE (requires rationale); ATT&CK suggestions not auto-approved; controls proposed/implemented/tested distinct |
| E | Pyramid, detection inventory, telemetry, coverage and priority | Six target-based tiers; no escalation from hash merely because linked to malware; friction/relevance/effort/coverage distinct; tested controls not fabricated |
| F | Cross-model linking, Send to Analysis, CKC × POP projection, judgments/feedback | One canonical evidence reused, scoped explicit links, no duplicated truth |
| G | Historical reconstruction, output renderers, frozen outputs, CTM reference contract | Old snapshots and v1 renderer unchanged; export provenance and redaction preserved; unresolved CTM implementation tracked separately |
| H | Security/performance/final acceptance | Fresh/upgrade PostgreSQL, two-owner RLS and direct RPC negatives, concurrency, typecheck/lint/full tests/build, accessible desktop/mobile, authorized live-like acceptance |

### Test plan
Use synthetic OPERATION NIGHT OWL for bounds and negative cases; separately use Ivanti and CTI Academy bank-account fraud fixtures for realistic workflows without claiming invented live evidence. Tests cover no automatic attribution, candidate rejection, activity-thread branch, unknown stages, rejection of NOT_OBSERVED without coverage, true detection tier, untested control state, same evidence across all models, stale source review, historical/frozen reproducibility, cross-project and second-owner denial, fresh and upgrade migration, keyboard/mobile accessibility and production build. Use existing preview31k and preview4 integration workflows as regression references; add targeted tests and disposable database coverage per implementation phase.

## 5. Read-only Supabase preflight (2026-12-09)

CIP remote catalog confirmed RLS enabled on structured_analysis_sessions, structured_analysis_entries, structured_analysis_revisions and structured_judgment_basis. Current sessions CHECK still accepts exactly the five original methods. structured_frozen_outputs was absent from the queried public catalog. Migration ledger includes structured core 086–092 and preview-4 093–099 under server-generated migration versions; QIC drilldown 100 and frozen outputs 101 were not present in the returned ledger. Both are committed on main.

Release dependency: reconcile/apply and verify 100 and 101 in an isolated environment before later migration deployment; do not blindly replay ledger aliases or assume a merged PR means database migration applied. Production rollout needs explicit authorization. This preflight made only metadata reads, no DDL or data mutation. No production data was read.

## 6. Current checkpoint

No new model runtime code, SQL, live migration, deployment or merge performed in 3.3.0. Repository source inspection and remote catalog/ledger queries were performed. Local checkout, TypeScript build, database test suite and authenticated UI were not executed in this checkpoint; preflight documentation is not implementation acceptance. Next phase is A only after owner approval. Do not merge this draft as a completed PREVIEW-3.3.
