# PREVIEW-3.1 visual analytical architecture

## Phase 3.1A

The session page continues to read the owned Investigation through requireOwnedProject, project/session-scoped queries and existing RLS. A pure projection builds discriminated RECORD_GROUPS and EXPLICIT_RELATIONSHIPS payloads from the active session entries, bounded at 600. The client receives only allowlisted display fields, stable session-entry identities and revisions. No new SQL or canonical persistence. Material pinned/current provenance and source/annotation/assertion grades are distinct; BEHAVIOR_ASSESSMENT remains an analyst interpretation.

The shared workspace uses separate workspace URL modes (visual, records, output, history), leaving the pre-existing SB mode unchanged. Legacy form URLs still open the existing record editing controls. Existing material picker, mutation forms, feedback, findings, relationships and history are retained. The visual inspector selects the exact session-entry ID, displays its revision and allowlisted rationale/status fields, traverses explicit within-session references, and opens the existing editor. The material editor retains richer provenance inspection.

Group counts are active session-record counts, not counts of independent evidence. The graph is a read-only bounded neighborhood of at most 48 records by default, with explicit stored reference roles and an accessible list; absent/archived/out-of-scope targets are reported, not invented. Search, filters, group collapse, selection, graph pan/zoom and panel visibility are presentation state only. The output mode is a live revision-scoped structured summary, not an export or frozen snapshot; actual renderers and immutable output persistence belong to 3.1I/J. History shows the existing paginated revision journal, not a reconstruction.

Later phases extend the shared architecture with method-specific contracts, external canonical relationship resolution, richer inspectors and output renderers. No changes to the report editor or Canvas persistence. Browser-level acceptance and actual responsive/graph performance measurement require a runnable development environment.
