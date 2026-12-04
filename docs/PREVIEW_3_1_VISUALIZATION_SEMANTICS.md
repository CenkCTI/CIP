# PREVIEW-3.1 visualization semantics

## Shared layer (3.1A)

- A record is an active, saved session entry, not a second canonical record or independently corroborated source. Session record counts must not be used as confidence, probability, truth or investigation completeness.
- A graph edge is an explicit, typed stored reference, directed from the referencing record to its referenced record. Related ideas are not causal or evidentiary claims. ACH evidence basis may reference a material entry or an analyst finding; that link is not an M2A evidence-role assessment.
- A missing or archived target is unresolved, not false or disproven. External canonical dependencies are not reconstructed from co-membership. Graph scope and omitted records/links are disclosed; use the original records to inspect complete references.
- Source A–F, annotation 1–6, assertion 1–6, and analyst confidence are different concepts. BEHAVIOR_ASSESSMENT is an explicit analyst interpretation rather than confirmed attacker behavior.
- Review Required marks a saved or detected dependency warning. Unavailable current provenance is not an empty or negative assessment; it cannot establish that the pinned assessment is current.
- Visual search, record filters, zoom, pan, group expansion, selection and layout are presentation only. Only existing authenticated revision-aware forms write analytical data.
- The output preview displays a live revision-scoped summary of actual selected records. It is not a frozen output, an export, or an intelligence judgment.
- History displays the original saved revision journal. Historical reconstruction is a separate later phase; never substitute current data for an older revision.

Method-specific semantics and export/frozen output contracts will be expanded in their implementation phases.


## Structured Brainstorming (3.1B)
- IDEA is provisional. UNREVIEWED, RETAINED, DEFERRED and DISCARDED are analyst prioritization/evaluation states, not truth labels. Non-UNREVIEWED states require the existing evaluation rationale.
- A group label and order organize ideas; they do not replace the canonical category. CONTAINS is organizational, RELATED_IDEA is an explicit recorded relationship, and CONVERTED_TO denotes a saved conversion transaction. Do not treat any of these as independent corroboration or causation.
- Conversion maps identify the exact pinned origin revision, original statement when available, conversion rationale and scope; current text and target status are separate. Missing journal rows or destinations are unavailable, never inferred.
- Counts are saved active ideas, with filtered totals disclosed. Collapsed graph groups hide ideas until expanded; expanded graph shows bounded related/conversion links with omissions. Output mode reflects saved state at current session revision and is not frozen or externally distributable.


## Key Assumptions Check (3.1C)
- Criticality and assessment are categorical and independent. SUPPORTED is an analyst assessment, not proof; INVALIDATED does not automatically invalidate conclusions. Review required is read from existing dependency mechanisms, not propagated by graph reachability.
- SESSION_CONTAINS is organizational; SUPPORTING and CONTRADICTING are distinct recorded reference roles; LINKED_HYPOTHESIS, RELATED_SESSION, ACH_DEPENDS_ON, JUDGMENT_SESSION_BASIS and COLLECTION_FEEDBACK retain their explicit meanings. Judgment session basis is not a direct dependency on every assumption.
- Review date categories are computed relative to displayed UTC date (past, today, upcoming, unscheduled); canonical review-required values remain separate. Unknown or partially unavailable dependency data is disclosed.
- Counts reflect active saved assumptions matching selected filters. Matrix highlights critical non-supported cells without numerical risk. Outputs are live previews, not frozen or externally distributable artifacts.


## Quality of Information Check (3.1D)
- Source, annotation, assertion and lineage populations are independent; grade F or 6 is an assessment, not an absence of assessment. Stale is an overlapping flag, never an additional grade. Archived sources are the canonical source Unavailable category.
- Counts and drill-down use identical canonical scope/identity rules. Selected-material scope uses the existing saved material-entry references. Server token and scope revision guard comparisons and pagination. If snapshot or drill-down is unavailable, show unknown/unavailable, not an invented zero.
- Lineage edges show documented directional relations only. Context changed is a warning based on recorded provenance/timestamps; eligible independent-observation relationship count uses the original canonical predicate. Missing edges, source count and publication count are not independent corroboration. Do not infer independence transitively.
- Historical comparison uses immutable saved dimension snapshot and assessment-time scope metadata. Matching scope definition/revision does not guarantee unchanged population. Scope changes suppress direct comparable-change interpretation. Outputs are live previews, not confidence scores or frozen artifacts.


## Analysis of Competing Hypotheses (3.1E)
- C/I/N/? represent saved categorical assessments; missing is distinguishable from explicitly saved NOT_ASSESSED and NEUTRAL. Count every included evidence intersection once per hypothesis. Stale/unknown are overlapping warnings; high-diagnosticity inconsistencies use the current evidence diagnosticity, with stale/unknown subsets disclosed. No probability, ranking or winner.
- Pinned hypothesis and current proposition remain separate; current observation/material context must not be presented as historical cell text. Canonical revision and material-token mismatches flag review, not automatic changes.
- Cell filters select rows containing matching intersections; other cells in those rows remain visible. Material filters follow direct or one explicit finding reference; assumption links remain session-level. No inferred dependencies.
- Sensitivity exclusion is a reversible scenario, not a write. Full/filtered distributions and excluded observations, rationale/limitations must accompany any future export.


## Indicators & Signposts (3.1F)
- Timeline distinguishes event date, documented window, recording timestamp and definition revision. Separate overlapping records remain visible; no interpolation/continuity or inferred negative. Event-only marker has no coverage interval. Coverage is signpost-level and source-specific coverage is unknown.
- Observation, trigger and coverage are distinct analyst-recorded states. Active signpost counts use last recorded revision, not latest event date; absent records are separate from UNKNOWN and NOT_OBSERVED. Archived signposts retain history but do not enter active queue.
- Historical definition is exact revision, current monitoring availability is not a historical snapshot. Missing definition is disclosed. Review flags do not rewrite observations. Collection feedback remains explicit; no automatic threat finding.


## Analytical Judgment (3.1G)
- Direct edges correspond one-to-one with stored role + record identity; multiple roles remain separate. SESSION membership is contextual, not a direct supporting claim. Secondary dependencies are explicit canonical references within the selected current session, not historical reconstruction or inferred evidence.
- Pinned basis is the assessment-time binding; current is a distinct live binding. Unknown reads and unavailable dependencies differ. Compare JSON structurally, preserve arrays. Changes flag review only, no automatic judgment/confidence changes. Session signatures signal changed inputs without identifying historical underlying changes.
- Confidence is analyst-authored LOW/MODERATE/HIGH or unassigned. Revision order and role counts are descriptive; no numeric confidence trend, score or weighting. Revision comparisons compare saved statements and saved bindings. Actual frozen exports deferred.


## Investigation Analysis Overview (3.1H)
- Exact counts are Investigation-wide descriptive populations, not filtered graph counts or a completion score. Unknown queries display Unavailable. Outstanding feedback is active links to open/partially resolved gaps or open/collecting requirements. Overdue is strictly before the displayed UTC date, counted by record family. Critical attention uses active CRITICAL assumption status or canonical dependency warning.
- Intelligence requirements correspond to the existing linked Investigation questions. Only explicit canonical relation, conversion, membership, basis and collection-link references generate edges. Shared ownership alone does not. Context edges distinguish containing-session and membership from direct analytical dependencies. Focus and sample bounds are disclosed; no complete transitive dependency graph claimed.


## Portable outputs (3.1I)
- Export source is an authorized saved revision projection, not a DOM screenshot or a frozen database snapshot. Output-local reference aliases avoid unnecessary internal IDs; exact numeric revisions and analyst-visible provenance are retained where captured. Historical current dependencies remain labeled as current, never invented as historical.
- Sectioned SVG/PNG visual geometry is controlled; JSON/HTML describe the same chosen section. All excluded references identify filter, manual exclusion or other section; manually excluded records require rationale. Aggregate rows retain original denominator, not inferred counts from displayed subset. ACH sensitivity uses explicit evidence exclusions and rationale with full and filtered populations; no winner or probability. Recorded intervals are not continuous inferred coverage. Relationship diagrams preserve explicit roles.
- Three themes change appearance only. Escaped text, fixed geometry, no active SVG markup/external resources, bounded rendering; oversize section fails instead of cropping. Analyst confirmation required because redaction cannot guarantee removal of all sensitive prose. No CSV or persistent frozen data in I.


## Historical and frozen outputs (3.1J)
- Historical reconstruction is journal-state as of an explicit revision, not a query against mutable current records. Archived entries retain saved values and lifecycle. Missing historical dependency context remains unavailable. QIC uses saved dimension snapshots separately; ACH uses saved cell states and pinned versions; ISC recorded dates and definition revision are retained without invented coverage or uncaptured historical definitions. Judgment uses exact direct basis.
- Frozen payload is immutable and revision-pinned; internal selection/provenance aliases map to saved source records, exported metadata uses sanitized local references. Current freshness is outside the payload, scoped to full captured source dependencies plus canonical review flag, and never modifies a historical statement, confidence or visualization. Historical does not mean incorrect.
- Semantic content is reproducible with stored schema v1; future rendering compatibility requires version-aware dispatch. PNG byte identity across browsers/font/renderers not promised. No PREVIEW-6 editor rewrite or current-data backfill.


## Final acceptance semantics (3.1K)
Invalid history/compare selection never silently renders current judgment. ISC pagination changes visible items only, not full filtered date domain, overlap interpretation or canonical record ordering. Export redaction affects the portable representation, not canonical source data. Review Required indicates dependency change, never automatic disproof, confidence or truth. Near-limit and integration evidence in final acceptance report.
