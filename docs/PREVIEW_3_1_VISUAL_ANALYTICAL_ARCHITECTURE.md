# PREVIEW-3.1 visual analytical architecture

## Phase 3.1A

The session page continues to read the owned Investigation through requireOwnedProject, project/session-scoped queries and existing RLS. A pure projection builds discriminated RECORD_GROUPS and EXPLICIT_RELATIONSHIPS payloads from the active session entries, bounded at 600. The client receives only allowlisted display fields, stable session-entry identities and revisions. No new SQL or canonical persistence. Material pinned/current provenance and source/annotation/assertion grades are distinct; BEHAVIOR_ASSESSMENT remains an analyst interpretation.

The shared workspace uses separate workspace URL modes (visual, records, output, history), leaving the pre-existing SB mode unchanged. Legacy form URLs still open the existing record editing controls. Existing material picker, mutation forms, feedback, findings, relationships and history are retained. The visual inspector selects the exact session-entry ID, displays its revision and allowlisted rationale/status fields, traverses explicit within-session references, and opens the existing editor. The material editor retains richer provenance inspection.

Group counts are active session-record counts, not counts of independent evidence. The graph is a read-only bounded neighborhood of at most 48 records by default, with explicit stored reference roles and an accessible list; absent/archived/out-of-scope targets are reported, not invented. Search, filters, group collapse, selection, graph pan/zoom and panel visibility are presentation state only. The output mode is a live revision-scoped structured summary, not an export or frozen snapshot; actual renderers and immutable output persistence belong to 3.1I/J. History shows the existing paginated revision journal, not a reconstruction.

Later phases extend the shared architecture with method-specific contracts, external canonical relationship resolution, richer inspectors and output renderers. No changes to the report editor or Canvas persistence. Browser-level acceptance and actual responsive/graph performance measurement require a runnable development environment.

Compatibility follow-up: record links target the existing exact editor/observation/history section, including paginated ideas, QIC dimensions and ACH intersections. Old bare hash links redirect only to known same-session record destinations. Multi-value ACH exclusions are preserved when changing workspace modes and cleared when directly opening a saved cell. Graph edge rendering is separately capped at 120 with explicit omission count. ACH evidence-to-finding links use a distinct EVIDENCE_BASIS relation rather than implying material-only support.

Projection hardening: graph nodes use bounded summaries rather than repeating inspector payloads. Validate unique graph identities, endpoints and exact record group membership. The relationship projection includes at most 24 outgoing links per entry (maximum 14,400) and reports the omitted count; rendered graphs are further capped at 48 nodes/120 edges. Original references remain unchanged and accessible via existing editors. Optional graph rendering failures are isolated from the accessible list and other workspace modes.


## Phase 3.1B — Structured Brainstorming
The shared Visual/Output slots now load the method-specific board. A typed projection reads saved IDEA and CONVERSION entries, validates idea data, sorts deterministically by group/order/ID, and separates active idea counts from conversion links. Selected record IDs feed the shared inspector. Records mode remains the canonical full editor. The original conversion statement is loaded from the exact immutable session-journal revision, not the current idea. Target status/title resolution batches project-scoped canonical reads; failed lookups remain unavailable.

Visual changes use the existing session writer and expected revision/replay ID. One save is in flight per board; pending writes wait for a refreshed canonical revision. A failed save does not alter board membership or state. Exact retries after ambiguous network failures reuse the request ID; conflicts require explicit reload. Group moves support drag to existing group headers plus keyboard editor, which also handles custom group labels and numeric ordering. No new tables or client-side persisted analytical state.

Affinity graph is lazy and bounded: question-to-group containment, group-to-idea containment, explicit related-idea and conversion edges are separate. Group overview expands to one group and page, with accessible list and omission disclosure. Live outputs use the same projections, not duplicated canonical storage.


## Phase 3.1C — Key Assumptions
A dedicated KAC projection validates canonical saved assumption fields, keeps stored dependency revision bindings and categorical states, and builds the 4×4 matrix and bounded explicit dependency graph. The shared workspace receives an optional KAC payload for Visual and Output; canonical Records and History are unchanged. Existing owner-scoped database reads resolve hypotheses, sessions, reverse ACH assumption references, current judgment SESSION basis and feedback. Query failures and missing review rows become unavailable/unknown, not false assurance. No new write endpoint. Contextual editor and feedback links use existing expected-revision forms. Demo KAC reuses the same pure projection and visual component, with an isolated local simulator; no production persistence.


## Phase 3.1D — Quality of Information
QIC uses the shared workspace optional QicData payload with four view routes. The existing snapshot RPC is still the authoritative population/count/token contract. Migration 100 extracts the unchanged scope-resolution CTE into a private security-invoker resolver and exposes only the narrow, owner-checked, token/revision-bound read RPC. The server validates current snapshot and request scope before retrieving a deterministic 20-row grade page. The client projection reconciles the result before displaying it; no population is reconstructed from Fusion pages. Historical dimension snapshots remain untouched. Demo uses fictional rows and an in-memory response simulator. Graph data comes from the same paginated canonical relationship rows. No production migration applied.


## Phase 3.1E — ACH
The shared workspace renders the ACH projection of canonical active membership/evidence/cell records. Current and pinned M2A versions and assumption dependencies are fetched project-scoped and in bounded batches. The matrix and profiles use the same pair map. Cell writes use the existing revision-aware MutationForm, no new endpoint or SQL. Sensitivity exclusions and rationale are local state; export/freeze is deferred. Demo has an isolated local writer and bounded 8 × 40 case. Chromium acceptance is isolated in playwright.preview31e.config.ts.


## Phase 3.1F — ISC
Shared VisualWorkspace renders projectIsc projection, exact signpost definition revisions from scoped journal reads and active immutable observations, including archived parent definitions for history. Chronological event-window lanes retain each record independently; latest recorded dashboard uses revision ordering. Existing MutationForm appends observations, Records preserves canonical definition edits, Collection Feedback uses existing form with origin ID. No new API, migration or collectors.


## Phase 3.1G — Analytical Judgments
The dedicated judgment detail workbench uses exact version-specific basis projection and canonical current dependency view; historical saved basis is fetched separately from live bindings. Graph uses direct role+record identities and distinct current session-membership/secondary edges. A maximum of 24 direct and 20 context nodes plus central judgment is rendered; paginated role list retains access to all direct records. Current context is limited to one explicitly linked SESSION and scoped project queries. Existing writer remains unchanged. Comparison fetches two immutable basis sets and paginated saved judgment revisions. Preview is a read-only synthetic simulator.


## Phase 3.1H — Investigation overview
The Structured Analysis directory calls owner-scoped overview queries using existing canonical count views and bounded graph seed/relationship reads. No new persistent model or writer. Graph projection uses kind+record identity and explicit typed edges, with current judgment version checks, a 48-node/120-edge display limit, one endpoint expansion and bounded focus reads. Existing directory stays functional independently of overview errors. Method selector opens existing form or Judgment directory, with no automatic method execution. Synthetic fixture uses the same graph/metric presentation.


## Phase 3.1I — Portable output studio
`output-adapters.ts` projects approved method-specific visual models into explicit section rows, fields, optional matrix/bar/relationship/interval geometry and dependency descriptors. `output-model.ts` defines strict versioned `citem.analytical-output.v1`, local refs, selection/exclusion reconciliation, sanitization and limits. `output-render.ts` renders fixed safe SVG, accessible HTML, JSON and browser PNG from the same validated packet. OutputStudio in existing Output mode generates a preview before any downloads, invalidates it on source/settings change, and uses client-only Blob URLs. No new API, storage or report editor changes. PREVIEW-6 read contract is portable; persistence is deferred to J.


## Phase 3.1J — Historical reconstruction and frozen output persistence
Migration 101 provides owner-checked canonical historical bundle resolver from journal prefix or exact judgment version/basis and service-only commit with exact source token. The application reconstructs approved saved-only projections, then server preview/confirmation resolves identical canonical content and persists a strict portable packet plus internal selected/excluded reference mapping. RLS owner reads, revoked direct writes, immutable history trigger and project cascade deletion. Source current freshness is a separate read; frozen renderer uses stored packet only. No current-data substitution or new report/editor dependencies. Frozen contract renderer/schema version 1; semantic rather than cross-browser byte-identical image reproducibility.


## Phase 3.1K — Final hardening
Historical record and ACH lookup maps, KAC/ISC indexed grouping, bounded ISC timeline pages retaining full domain, optional visual/output error boundary preserving canonical Records, QIC accessible selected tab. No canonical writer or data-authority replacement. See [final acceptance](PREVIEW_3_1_FINAL_ACCEPTANCE.md) and [output contract](PREVIEW_3_1_ANALYTICAL_OUTPUT_CONTRACT.md). Integrated PostgreSQL acceptance links all six methods, persists full frozen packets using canonical resolver and renderer, and verifies freshness independently.
