# Threat Behavior Profiles — PREVIEW-4F

Existing Actor, Campaign and Malware detail pages contain a read-only profile. The source of associations is always the existing canonical entity-to-technique relationship tables; an annotation mention never creates membership or an attribution finding. Migration 098 creates security-invoker views and a read-only comparison function. The profile does not create, revise or duplicate assessments.

## Interpretation and boundaries
- Unique technique totals use canonical Investigation UUIDs; official tactic memberships may exceed unique techniques. Unresolved legacy records count once and are not assigned fabricated tactics. Parent relationship and official definition links come from the verified offline ATT&CK artifact.
- Entity and technique links to an identical annotation expose context (original mapping wording, origin, rationale, source link, separate quality). They are not an independently proven entity–behavior relationship. Existing entity provenance and timeline relationships are also retained.
- All assessment revisions currently have Investigation scope. The profile shows current revision, time context, limitations and Review Required explicitly as Investigation context, not actor/campaign/malware-specific findings. Malware capability is not observed use.
- Comparison is descriptive: exact shared and exclusive totals, no inference from absence. Lists show the first 50 items per group; source contexts are inspected separately via the two profiles. Entity selector shows first 100 per type. Profile technique pages show 25 records; source contexts show at most 100 per page with an explicit truncation notice.

## Verification
Dedicated PREVIEW-4 CI runs the real migration chain in a disposable PostgreSQL 16 service, fresh and upgrade. The 4F SQL acceptance tests cover multi-tactic unique counts, explicit relationships, exact co-linked annotation context, comparison, cross-project rejection and anonymous denial. Profile rendering tests distinguish missing data from zero and Investigation context from entity observations. Authenticated browser acceptance against a runnable private test deployment is separate and not claimed. No production changes.
