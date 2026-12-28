# PREVIEW-6M — Information architecture redesign
## 6M.0 capability audit
Baseline: PR #111, feature/preview-6-global-techint, 6K.4 commit 5797dc1. Static CITEM client contract audit, not live Node acceptance. No runtime changes in this phase.

### Findings
Global page authenticates then starts eight query groups, including eleven comparison requests and two core measurement batches. All lanes render together. Discovery already has a separate authenticated route. Comparison helper resolves even if every comparison fails: the current all-rejected gate is insufficient. Fix during 6M.1. Use one explicit UTC anchor for range-aware calls; preserve independent partial success. Do not label local fallback time as Node generation time.

### Route and ownership proposal
Use /techint/global?view=overview|vulnerabilities|threats|infrastructure|discovery|profiles|sources&range=24h|7d|30d. Server allowlist, default overview, navigation links with aria-current, no hidden mounted panels. Existing discovery, entity, changes and provenance routes remain compatible. Map legacy fragments to relevant views via client compatibility redirect; preserve range and relevant deep links. Do not alter private /techint workspace. Route implementation to be decided in 6M.1 after checking existing layout.

| View | Existing contracts | Reuse | Limits |
|---|---|---|---|
| Overview | summary, comparisons, discovery summary, changes, source status | OverviewObservations, OverviewChanges, OverviewReliability, FactualChangesPreview | summary status semantics must be checked; no combined attack count |
| Vulnerabilities | seven vulnerability/exploitation measurement keys, comparisons | VulnerabilityGroups, ExploitationSignals, VulnerabilityPeriodAnalysis, NodeSeriesChart | CVSS, per-CVE EPSS, product search not guaranteed |
| Threats | four malware/IOC keys, comparisons | MalwareGroups, MalwareObservationSignals, MalwarePeriodAnalysis | reporting volume is not unique IOC count or attacks |
| Infrastructure | seven routing keys, routing status, geography map | InternetInfrastructureLane, geography distribution | distinct counts per bucket, no ASN inventory guarantee |
| Discovery | convergence, new entities, composition, top movers | DiscoveryWorkbench, DiscoverySummary | overlap is not attribution; bounded results |
| Profiles | entity, related records, lineage, geography, IP infrastructure context | existing entity route | exact canonical lookup; no guaranteed global search or saved profiles |
| Sources | sources, sources/status | SourceCatalog | no credibility score, error counts or record totals guaranteed |

### Record feed feasibility
recordsSchema guarantees id, sourceKey, sourceRecordId, canonicalKey, recordKind, entities, facts, referenceUrls. No typed timestamp or severity guarantee. getNodeRecords accepts raw query string; inspect upstream route before using filters, sort or pagination. Do not sort by invented timestamps or claim globally latest. changes endpoint is bounded factual changes, not all IOC/CVE publications. Use separate factual change feed until record contract is verified. General news is out of scope. Key developments must be deterministic and traceable (e.g. supported KEV additions, available comparison deltas, source overlap), not automatic threat severity.

### Semantic invariants
18 series = 7 vulnerability + 4 malware/IOC + 7 routing. 11 comparison keys only. EPSS retained scored record count is not probability; distinct routing populations not additive. Unknown != zero. No totals across incompatible units. Keep coverage, acquisition, time precision, revision/provenance and source labels. Geography classes separate. Authenticate before Node calls; server-only token; no public data exposure. Public demo remains synthetic.

### Phase gates
- 6M.1: allowlisted navigation, default overview, old deep links, per-view request isolation, auth and partial failure tests.
- 6M.2: bounded overview KPIs with authoritative scope, available deltas, independent compact trend, collection status; no detailed chart wall.
- 6M.3: inspect upstream records contract, bounded recent feed with explicit timestamp basis, deterministic developments, details links; unsupported items explicitly deferred.
- 6M.4: reuse vulnerability and threat panels; record explorer only for verified filters and typed fields.
- 6M.5: routing and geography separation; retain per-bucket semantics and accessible table.
- 6M.6: discovery navigation, bounded findings, profile links.
- 6M.7: type-aware profile entry and existing entity details; no unsupported timeline/search/persistence claims.
- 6M.8: source catalog and independent status/registry failure handling.
- 6M.9: responsive, keyboard, loading/error/empty, request count, regression and browser checks; finish 6L live Node/release gates before merge.

Deferred: news ingestion, saved profiles/watchlists, alerts, private investigation/evidence integration, new Node endpoints unless separately approved. No DB migrations or Node changes authorized by this audit.

## 6M.5 — Infrastructure & Geography
Implemented routing/network and geography subtabs with independent query groups. Geography requests only the selected validated assertion class and retains class and range in links. Reuses accessible country distribution with relative bars, counts and caveats; mismatched or unavailable results are unknown. Legacy Discovery route remains compatible. No unverified global map, new Node endpoints or ASN inventory introduced. Component tests added; CI and live browser acceptance pending.

## 6M.6 — Discovery workbench
Integrated Summary, Convergence, New entities, Composition and Top movers under Global Discovery. Only selected endpoint is called, with shared UTC anchor and validated section; history links retain the section. Detail panels reuse legacy workbench rendering and exact entity links; geography is available under Infrastructure. Requested limits are 50 for findings and 25 for top movers. No risk ranking, global search or saved profiles inferred. Legacy route remains compatible. Added component tests; 6M.5 dedicated CI passed, 6M.6 CI and browser acceptance pending.

## 6M.7 — Investigation Profiles
Added read-only exact canonical type/key entry under Global TechINT. Supported entry choices match the existing entity guidance (CVE, IP, DOMAIN, URL, HASH and digest types). Server validates type/key bounds and redirects via existing encoded entity route after authentication. No normalization, fuzzy search, external lookup, persistence or new Node endpoints. Existing entity evidence (related records, lineage, geography and IP routing context) is reused; the range is navigation only. Discovery links and return navigation retained. Added lookup/encoding/invalid-state tests. 6M.6 dedicated CI passed; 6M.7 CI and live browser acceptance pending.

## 6M.8 — Data Sources
Collection health defaults to compact summary and accessible per-source table, including freshness, coverage, availability, backfill, and UTC attempt/success times. Source catalog shows definitions and semantic boundaries separately. Both views use the same two independent registry/status queries to retain registry-only and status-only identities and accurately represent missing data; no other Node query groups run. Section and range retained in navigation. Legacy combined presentation remains available to other callers. No credibility score or unsupported statistics. Added tests for partial failures and subsection routing. 6M.7 dedicated CI passed; 6M.8 CI and browser acceptance pending.

## 6M.9 — UI regression and acceptance
6M.8 visual CI returned 125 passed / 1 failed: legacy source-route test expected semantic catalog content on the new default health tab. Updated acceptance to assert registry identity on health, semantics on catalog, and independent unavailable states on both. Added server route tests checking authenticated, isolated query groups for default overview, selected records, geography, discovery and profile entry. Range changes now preserve selected record source and filter. Main workspace/range links disable automatic prefetch to reduce unintended work; recent feed links go to the corresponding source explorer rather than generic analytics. Existing loading state explicitly distinguishes unknown from zero. Browser viewport/keyboard interaction and live Node acceptance remain outstanding; server-route/component tests do not establish browser performance or production readiness. Final CI pending; do not merge.
