# PREVIEW-4D behavioral assessments

Behavioral assessments are project-private analyst conclusions about one canonical Investigation Technique in an explicit Investigation scope. They do not replace the source annotation mapping, mapping context, source reliability, information credibility, analytical confidence or attribution.

## States and scope

`NOT_ASSESSED` is derived from the absence of a review; it is never stored as a factual state. Stored revisions use `SUSPECTED`, `ASSESSED_OBSERVED`, `INCONCLUSIVE` or `ASSESSED_NOT_OBSERVED`. Every revision requires an analyst context and rationale. Observed assessments require explicit supporting annotations and limitations. Not-observed assessments additionally require a bounded observation window, documented coverage and limitations; an unbounded absence claim is rejected.

The initial supported scope is `INVESTIGATION`. Actor- or campaign-specific conclusions are not inferred from Investigation-wide assessments. Explicit actor, campaign and malware technique relationships remain descriptive context.

## Persistence and freshness

Migration 096 adds one assessment identity per Investigation Technique and an append-only revision stream. Direct authenticated writes are denied; `save_technique_behavior_assessment_v1` validates `auth.uid()`, project and technique membership, active annotation references, status rules, expected current revision and request idempotency. The RPC has a fixed empty search path and default execution is revoked. Historical revisions are protected by the existing privileged-write guard.

Each revision pins the relevant technique definition and explicit supporting/contradicting annotation material. The current view recomputes only that bounded dependency fingerprint. Changes to referenced annotation wording, availability, credibility review, mapping provenance, technique identity or the relevant official definition produce `review_required`; the stored assessment is preserved. Unrelated records and UI activity do not mark it stale.

## Workspace and validation

`/projects/[id]?tab=mitre` remains valid and now opens Adversary Behavior Analysis with Matrix, Techniques and Profiles views. The matrix is derived from the installed Enterprise catalog, repeats multi-tactic memberships without duplicating Investigation records, collapses sub-techniques, distinguishes reference-only and assessed states, and keeps horizontal overflow local. Selecting a reference-only technique is read-only until the analyst explicitly adds it.

Run `npm test -- tests/preview4d-behavior.test.ts` plus the PREVIEW-4B/4C regression suites. The PostgreSQL harness executes `tests/preview4d-behavior-postgres-acceptance.sql` in both fresh and upgrade modes. Production migrations are not part of this draft workflow.

## Structured Analysis dependency

Migration 097 adds behavioral assessment revisions to the existing PREVIEW-3 canonical material contract. `MITRE` is taxonomy plus bounded explicit mapping context. `BEHAVIOR_ASSESSMENT` is a separate, analyst-selected material identity whose stored basis pins the exact immutable assessment review. Revising that assessment changes the live dependency, marks the selecting session Review Required and leaves the historical session and judgment basis unchanged. Sessions that reference only the technique are not made stale by assessment revisions.
