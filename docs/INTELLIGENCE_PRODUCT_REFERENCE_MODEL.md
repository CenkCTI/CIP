# Analytical references · proposed contract

Phase 0 design only. Preserve the 13 legacy types and their existing validators. Expose one read model across both families with kind, target, pinned revision, display label, scope, source availability and review state. Identity includes project and report. Deduplicate identical bindings, allowing different revisions of one target.

| Material | Bind at selection | Retain in the immutable report version |
|---|---|---|
| Judgment | Resolve project + judgment + revision, check basis hash and owner | Statement, status, confidence and rationale, supporting, contradicting and limiting basis, unresolved gaps and timestamp |
| Brainstorming | Session revision and selected ideas | Ideas and attribution scope, clearly marked exploratory |
| KAC | Assumption IDs at session revision | Validity, consequences and challenges |
| QIC | Scope and dimension IDs | Assessment per dimension, missing inputs and limitations |
| ACH | Hypotheses, observations and cell coordinates | Full matrix by default, explicit exclusions for partial views, unknowns distinct from neutral scores |
| ISC | Selected signposts and observation window | Thresholds, observed state, review time and uncertainty |
| Source claim | Resolve claim, annotation and source within project | Approved excerpt fields, locator, reliability and credibility separately |

## Transaction boundary

1. Flush autosave and acquire the persisted draft revision. Reject pending conflicts. Preview is read-only. The client sends IDs, expected versions, operation and retry key.
2. Authenticate and recheck ownership server-side. Resolve frozen material through the trusted server path. Never expose the service role. Revalidate source identity, schema, selection and expected revision inside the binding transaction. A separately committed frozen output alone never implies report insertion.
3. Lock the owner-scoped report first. Compare document revision and a proposed reference generation counter. Route legacy direct insert/delete paths in version-actions.ts through the same serialization protocol, including database enforcement for older clients. Test lock order and retries before switching writers.
4. Insert writes validated prose only. Link writes provenance only. Combined mode commits both under one transaction. Reject retries with a changed payload. Return updated counters to autosave. Stale clients reload or reconcile explicitly.
5. Version creation checks both counters and copies the document, reference families, citation mapping and rendered material under that lock. Never resolve a historical version from current rows. Treat missing sources as unavailable and newer revisions as review prompts. Rebinding requires analyst action.

## Rollout

Exercise old-client writes against the additive schema first. Test owner A vs owner B, two projects of one owner, target deletion, duplicate retries, failed second writes, concurrent unlink/version and oversized input. Index project/report and target/revision lookups. Gate new writes until old and new readers agree. Disable new writes first on rollback, retain snapshot readers and all committed history. No destructive down migration.
