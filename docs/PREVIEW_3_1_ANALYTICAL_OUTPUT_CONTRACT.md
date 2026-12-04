# PREVIEW-3.1 analytical output contract

## Data authority and format

The canonical Investigation, SAT and Analytical Judgment writers remain authoritative. The shared visual projections and method adapters in src/lib/analysis/structured/visual/ derive read models, never a competing analytical database. Output Studio uses output-adapters.ts, output-model.ts and output-render.ts. Historical output uses history-model.ts, exact saved journal or judgment basis and migration 101.

The strict Zod portable contract is citem.analytical-output.v1 (schemaVersion 1). The optional captureMode FROZEN distinguishes persistent revision capture from the backwards-compatible live export (absence means live). Consumers must validate the schema and distinguish capture mode; they must not recreate saved outputs from current records.

| Field | Contract |
|---|---|
| outputId, createdAt | UUID and ISO timestamp; stable identity for a saved output |
| source | method SB/KAC/QIC/ACH/ISC/JUDGMENT, sanitized title, positive source revision, recorded updatedAt |
| type, layout, appearance, title | explicit output type; CARDS/BARS/MATRIX/RELATIONSHIPS/TIMELINE; LIGHT/FOREST/NIGHT |
| question, scope, caption | analyst-facing selected context |
| filters, legend, limitations, warnings | required interpretation and selection context |
| population, section, excluded, rows | exact candidate population, section position, local refs R0001 etc.; each ref occurs once in included or excluded; exclusion reason FILTER/ANALYST/OTHER_SECTION |
| rows | title, group, review, bounded fields/dependencies, optional count, matrix, role relationship, recorded interval |
| accessibleSummary | readable text alternative |

The candidate population is the selected output projection, not necessarily every record in the Investigation. Aggregate denominators remain explicit. Manual exclusions require rationale; excluded refs do not reveal hidden text. A section includes 1, 2 or 4 rows (max 4); population <=2000; matrix <=8 columns; fields <=40, dependencies <=600 per row; strict text bounds and 512 KiB serialized UTF-8 envelope. Empty selections, duplicate refs, inconsistent population and oversized content fail rather than being silently truncated. SVG has bounded geometry; oversized sections must be narrowed. The same validated packet drives SVG, PNG (browser canvas rasterization), JSON and accessible HTML. No remote resources or arbitrary URL fetching. Theme does not change semantics. CSV is deferred.

## Frozen capture and PREVIEW-6 handoff

Owner-scoped structured_history_read_v1 returns exact revision snapshots, source token and bounded canonical context. History is fail-closed on missing/inconsistent journal prefix, never filled from today's values. For judgment, use exact saved basis. Unrecorded historical external dependencies are explicitly unavailable. The application preview generates an output ID/timestamp and SHA-256 of stable canonicalized JSON. FREEZE re-resolves the source, recomputes packet and hash, checks receipt/confirmation and calls service-only structured_frozen_commit_v1; the RPC checks project owner and exact source token. The DB stores its own SHA-256 content fingerprint of the persisted JSON representation; do not assume the preview receipt and DB fingerprint use the same serialization.

The immutable stored packet, identity, source revision, renderer/schema version, timestamp and internal selected/excluded canonical record mapping are the persisted handoff for future Intelligence Production. Local portable aliases are not canonical IDs. Internal selection mapping is private; PREVIEW-6 must resolve it under project authorization. Freshness is a separate current dependency query, not part of a rewritten packet. Later revisions generate new output identities. Reopening historical output uses stored validated payload; no current-value substitution. Semantic reproducibility is supported with renderer v1; cross-browser raster byte identity and future renderer compatibility require explicit version handling.

PREVIEW-4 material/dependency and judgment basis remain existing canonical sources. PREVIEW-6 report editor, distribution approvals, release redaction policies and external delivery are out of scope. See SECURITY_AND_EXPORT and FINAL_ACCEPTANCE for release gates.