# PREVIEW-6 · Global TechINT architecture and data audit

Reviewed CenkCTI/CIP at `8e29bd211a7f` and CenkCTI/BAYKUSH-Intel-Node at `fd440c6611c7` (read-only). Status describes source contracts, not deployed data. The Node runtime handlers take precedence over the early design in API_CONTRACT.md.

## Read path and ownership

- Keep `/techint` (local Supabase priority agenda) separate from `/techint/global` (Node). The TechINT layout and pages use `requireUser`. Preserve TechIntNav, NodeGlobalView, InternetInfrastructureLane, NodeDegradedState, DiscoverySummary and DiscoveryWorkbench.
- The server-only client under `src/lib/baykush-node` sends authenticated GET requests, validates v1 envelopes with Zod and maps failures. Production config requires an HTTPS origin, server token and explicit timeout. Never send credentials or private case content to a chart. Public `/demo` reads fixtures from `@/lib/demo/fixture`. Keep that entry separate.
- Global starts seven groups with `Promise.allSettled`. A failed core batch rejects the whole core group. If status and core both fail the page currently returns early, even if other groups succeeded. Preserve independent failure states and show unknown explicitly. Use one UTC anchor across range queries. The current calls default to separate clocks.
- Ranges are rolling 24h, 7d and 30d. The page requests AUTO, at most eight keys per request (8+3 core, 7 routing) and 1,000 points per series. Preserve bucket bounds, time axis, coverage, availability, acquisition basis, state and revision. Never infer zero from absent data or fill a gap with an interpolated value.

## Verified measurement inventory

All 18 keys in CİTEM `routing.ts` matched the public registrations assembled by Node `src/measurement/registry.ts` from `definitions.ts`, `node5-definitions.ts` and `node6-definitions.ts`. Prefixes in the table are literal. Use the returned resolution, unit and semantic descriptions. For these presets AUTO normally selects hourly buckets where supported and daily buckets for KEV and EPSS.

| Key or prefix with suffixes | Time basis | Display rule |
| --- | --- | --- |
| `vulnerability.cisa_kev.additions` | Dataset date | Added CVEs, no incident count |
| `vulnerability.nvd.publications` | Published | Published CVEs |
| `exploitation.epss.scored_records` | Dataset date | Last scored-row count, never sum or label as probability |
| `vulnerability.github_advisory.` + `publications`, `updates_observed` | Published / received | Separate advisories from revisions |
| `vulnerability.cisa_ics.` + `advisory_publications`, `advisory_updates_observed` | Published / received | Separate advisories from revisions |
| `ioc.threatfox.reporting_volume`, `malware.malwarebazaar.sample_reporting` | Effective | Reports and samples, no attack or infection estimate |
| `ioc.feodo_tracker.new_records_observed`, `ioc.sslbl.certificate_listings_observed` | Received | First observed records and certificate listings |
| `routing.ripe_ris.` + `update_messages`, `announcement_prefix_events`, `withdrawal_prefix_events` | Source observed | Additive only over fully covered, complete windows with compatible capture profiles |
| `routing.ripe_ris.` + `distinct_prefixes_observed`, `distinct_announced_prefixes`, `distinct_withdrawn_prefixes`, `distinct_origin_asns_observed` | Source observed | Per-bucket distinct counts only. Never sum across buckets |

## Capability matrix

Paths are relative to `/v1/techint` except sources. SUPPORTED means the client and handler exist. PARTIALLY_SUPPORTED flags missing controls or limited semantics. UNSUPPORTED marks an absent or invalid inference. NOT_VERIFIED requires live evidence.

| Capability | Endpoint and required fields | Status | Limit and implementation |
| --- | --- | --- | --- |
| Series and coverage | `measurements` with measurementKey, from, to, resolution → points, nullable value, coverage, revisionId | SUPPORTED | Reuse NodeSeriesChart inputs. Mark partial coverage and keep true zero visible. Series metadata lacks sourceKey. Use a verified key mapping or catalog. |
| Period comparisons | `comparison` per key → current, previous, comparisonStatus, reason, absoluteDelta, percentChange | SUPPORTED | 11 core keys only in CİTEM. Previous period has equal duration. Render only AVAILABLE deltas. A zero baseline yields null percent. Keep failed keys separate. |
| Routing deltas and distinct totals | `routing/status`, measurement points, capture profile and coverage | UNSUPPORTED | No routing comparison in current client. Generic Node SUM_EVENTS policy cannot establish exact range distinct counts. Show bucket trends and separate live stream from recovery. |
| Summary and dimensions | `summary` with range, `measurement-catalog`, `distributions` with key, dimension and time bounds | PARTIALLY_SUPPORTED | Summary uses Node's own clock. Catalog and distribution lack CİTEM wrappers. Validate allowed dimensions before adding bounded reads. Never extrapolate from a page. |
| Source reliability | `/v1/sources`, `/v1/sources/status` → sourceKey, freshness, operationalHealth, coverage, dataAvailability, lastSuccessfulCollectionAt, historicalBackfillStatus | SUPPORTED | Show operational state separately from technical activity. |
| Records | `records` filters sourceKey, recordKind, entityId, from, to, cursor, limit → rows and meta.nextCursor | PARTIALLY_SUPPORTED | Node filters receivedAt in [from,to), matches entity key and orders by descending UUID. Default 25, max 100. Replace raw query string at the UI boundary with typed filters. No global totals. |
| Changes | `changes` → measurement_key, fact_revision_id, event_time or event_date, numeric_value, meta.nextCursor | PARTIALLY_SUPPORTED | Node returns active public FACT rows only, at most 30 days and 100 rows per page. Only KEV additions among these 18 use FACT. CİTEM requests the first 25. Preserve date precision and opaque cursor. |
| Provenance | `provenance/measurement/{revisionId}` → measurement versions, revision, inputs, knowledge boundary | SUPPORTED | Link materialized bucket revisions only, up to 100 inputs. A fact revision is a different identifier. |
| Convergence | `discovery`, `convergence` → findingType, window, entity, sourceDefinitionCount, upstreamOriginCount, sourceClassCount | SUPPORTED | Separate source-system overlap, multi-origin, cross-class and concurrent movement. Use summary counts, label the 50-row list. Overlap alone cannot confirm a claim. |
| Novelty | `discovery/new-entities` → findingType, effectiveFirstSeenTime/Date, nodeDiscoveredAt, acquisitionBasis | PARTIALLY_SUPPORTED | Node defaults includeHistorical to false. Client omits it. Opt in explicitly before offering historical discovery and separate the two clocks. |
| Expansion and movers | `discovery/composition`, `discovery/top-movers` → new source, origin and class counts and keys | SUPPORTED | Client requests 50 and 25 respectively. Show positive expansion within each window. |
| Entity drill-down | `entities/{key}` and subresources with entityType → observations, related-records, lineage | PARTIALLY_SUPPORTED | Base lookup is by key with up to 50 observations. Use exact type and encoded key for related records (50, data.nextCursor) and lineage (depth 3, 100 nodes, truncated flag). No recursive client expansion. |
| Geography | `geography/map` by geoClass → country counts, entity `geography` → basis, precision, temporalPolicy | PARTIALLY_SUPPORTED | Up to 250 countries. Separate observed infrastructure, reported targets and reported activity. Aggregates omit temporal policy. Keep current snapshots out of historical claims and preserve provider credit. |
| IP context | Entity `infrastructure-context` → coveringPrefix, activityTypes, captureProfile, coverageStatus, acquisitionBasis | SUPPORTED | Client requests 250 rows over the last hour independently of the page range. Label that window. Routing movement cannot establish a hijack, outage or attacker location. |
| Production availability | Authenticated Node reads and deployment configuration | NOT_VERIFIED | No Node runtime settings available here. Check live contracts and data freshness separately before release. |

Server references are Node `src/api/{server,read-api,node7-read-api}.ts` and `src/measurement/{api,comparison,comparison-api,provenance-api}.ts`. Client references are `queries.ts`, `schemas.ts`, `measurement-schema.ts`, `routing-schema.ts` and `discovery-schema.ts`.

## Visualization decision and verification

Keep typed React SVG for 6A. The current server-renderable chart already handles gaps and revision links. It uses local-time titles and lacks a keyboard explorer, axis labels and an equivalent table. Add small client controls around serializable data, one focus target per series with arrow-key navigation, UTC labels, an expandable view and a table. Measure dense 30-day views before expanding many series simultaneously.

| Option | Next.js and TypeScript | Trade-off |
| --- | --- | --- |
| Existing SVG | Server rendering plus focused client interactions | No new dependency or license. We own axes, focus, tooltips and DOM cost. |
| Recharts | Typed React components with client-side responsive interactions | MIT. Convenient axes and tooltips, additional SVG and client code. Still needs table and coverage semantics. |
| Apache ECharts | Typed chart options, client initialization and disposal | Apache-2.0. Canvas and zoom suit dense data. More integration and accessibility work for this scope. |

Neither library is a direct dependency. No bundle benchmark was run. Reconsider if measured SVG performance requires it.

Use Vitest and Testing Library for schema, transport, query and SVG checks. The new `global-contract.test.ts` uses simulated responses. NODE-5 and NODE-7 live suites are opt-in. Reserve Playwright and authenticated deployment acceptance for a configured environment.
