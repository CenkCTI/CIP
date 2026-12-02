# PREVIEW-3 · Structured Analytic Environment

An Investigation contains multiple independently created analytical sessions. The method is fixed when the session is created. The analyst chooses the question, scope, lifecycle and review date. Completion and freshness are separate.

```mermaid
flowchart LR
  D[Intelligence Direction] --> C[Collection and Validation]
  C --> F[Fusion canonical inventory]
  F <--> S[Structured Analysis Sessions]
  S --> J[Analytical Judgments]
  J -.exact revision read contract.-> P[Future Intelligence Products]
  S --> C
```

## Material and provenance

The picker uses the canonical Fusion view and dedicated selectors for assertion and infrastructure records. The Fusion inspector's Add to Analysis action can target an existing session or start a new one. The database resolves canonical identity from the owned Investigation and rejects duplicate active references. Removing a reference archives the link and leaves its original record available.

```mermaid
flowchart LR
  M[Canonical record] --> R[Session reference]
  S[Source reliability review] --> R
  A[Annotation credibility review] --> R
  Q[Assertion review and lineage] --> R
  R --> H[Revisioned assessment-time basis]
  M --> L[Current basis]
  H --> W[Compare]
  L --> W
```

Snapshots hold bounded labels, stable IDs, review IDs and version tokens. Source documents, geometry, payloads and private URLs stay with their existing owners. An unavailable original remains a historical reference. A changed canonical dependency prompts explicit review. Organizational links preserve a version pointer and stay outside automatic review calculations.

## Session history and method storage

```mermaid
erDiagram
  PROJECT ||--o{ SESSION : owns
  SESSION ||--o{ ENTRY : contains
  SESSION ||--o{ REVISION : journals
  REVISION ||--o| ENTRY : versions
```

The current session and entry rows project the latest saved state. Their changes and the corresponding immutable revision event are written together by the sole owner-checked RPC. The journal stores the post-change record at each session revision. Replaying ordered revisions reconstructs earlier state. An assessment references the journal via session, stable object ID and revision. Archiving preserves the entry and its history.

Method kinds use separate strict server and database contracts. SB ideas and KAC assumptions can refer to material and link follow-up work. QIC stores evaluated scope and independent quality distributions. ACH distinguishes hypothesis membership, evidence observations, matrix cells and assumptions. ISC stores signpost definitions and append-only observations.

```mermaid
flowchart LR
  H[M2A canonical hypothesis] --> HV[Immutable hypothesis version]
  HV --> M[ACH membership]
  F[Selected material or finding] --> E[Evidence observation revision]
  M --> CELL[Analyst consistency cell]
  E --> CELL
```

ACH's cell rationale is independent of M2A evidence roles and diagnosticity. It supports a temporary sensitivity view. Neither ACH nor QIC calculates a truth score. QIC counts canonical IDs at the selected scope and retains a digest of the provenance used for the assessment.

## Judgment basis

```mermaid
flowchart TD
  J[Judgment] --> R[Immutable judgment revision]
  R --> B[Version-specific basis]
  B --> S[Session and method record revisions]
  B --> H[Canonical hypothesis versions]
  B --> M[Material provenance and information gaps]
  B --> C[Compare against current inputs]
```

The analyst assigns confidence and authors all conclusions. An In review revision captures the proposed basis. A later Reviewed save requires explicit rationale and verifies the same basis fingerprint. Evidence or provenance changes produce a separate review state. Later changes leave historical text, confidence and provenance readable. Dependency resolution traverses one explicitly linked session and its immediate canonical inputs, with no recursive traversal. Report consumers can read an exact judgment revision via the private read endpoint.

## Collection Feedback

```mermaid
flowchart LR
  R[Session finding or method record] --> L[Feedback link with analyst rationale]
  L --> G[Existing or new Information Gap]
  L --> C[Existing or new Collection Requirement]
  G --> S[Collection Planning]
  C --> S
  S --> R
```

New gaps and requirements use the existing records and creation semantics. Creation and linking are transactional. Analysts can navigate between a focused Collection record and the originating analyses. The system leaves gap resolution and collection satisfaction to the analyst.

## Deployment and security

The version sequence is 081–083, the original M2A 084, PREVIEW-2 085 and the PREVIEW-3 migrations 086–092. Both fresh order and a disposable upgrade with 085 already applied before 084 were tested. An existing Supabase ledger must be inspected before applying older missing migrations. Only include unapplied versions from the verified branch. Environments that already applied the original 084 continue using its tables and data. For rollback, revert application code while retaining the analytical revision history. Review a separate forward remediation if necessary.

New project-scoped analytical tables enable RLS. Authenticated users get owner-scoped reads. Privileged writers verify ownership and referenced projects, use a fixed search path, capture actor and revision server-side and enforce request replay and optimistic concurrency. Anonymous execution and direct writes to the new history are denied. Reads are scoped to the Investigation. Production Supabase received no migration.

## Bounds and verification limits

The default preview bounds are 30 sessions per directory page, 25 judgments, 20 materials per picker page, 15 revision events per history page, 600 total entries per session, 300 ideas, 200 assumptions, 100 signposts, and an active ACH matrix of up to 8 alternatives × 40 observations. One material selection is confirmed at a time. Judgment basis selectors show capped recent candidates and retain existing selections. Hypothesis and collection selectors also use explicit bounded result sets. Large selector UX and authenticated browser and rendering performance remain unverified.

Feature availability, verified commands and unresolved release checks are recorded in [the implementation status](PREVIEW_3_IMPLEMENTATION_STATUS.md) and [the acceptance checklist](PREVIEW_3_ACCEPTANCE.md).
