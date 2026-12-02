# Analytical Judgments

A judgment is the analyst’s conclusion, with its question, alternatives, limitations, implications and conditions for reconsideration. Confidence is an optional low, moderate or high assessment on a draft. A reviewed conclusion requires an explicit confidence rationale. Confidence is separate from the probability of an event and from any source or assertion grade.

Create a draft from the directory or a SAT session. Choose any relevant session, hypothesis, information gap or specific analytical record. Supporting, contradicting and limiting references are explicit. Save In review to bind the selected dependencies to their versions. Inspect that basis and mark the judgment Reviewed. If the underlying basis changed, the database rejects the review until the current basis is saved and inspected.

Later changes surface as Review Required and leave the old narrative, confidence and basis intact. Reevaluation creates another immutable revision. The prior versions remain available from the revision list. Superseding a judgment requires selecting its replacement, and archival preserves its history.

Future Intelligence Products can read an exact revision from `GET /api/projects/{id}/analysis/judgments?judgmentId={id}&versionId={id}`. The owner-scoped response includes the statement, confidence, rationale, limitations and normalized version-specific basis. The current report editor, publication and finalized versions keep their existing behavior.
