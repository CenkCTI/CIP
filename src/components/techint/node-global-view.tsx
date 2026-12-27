import { MalwarePeriodAnalysis } from "./malware-period-analysis";
import { MalwareObservationSignals } from "./malware-observation-signals";
import { MalwareGroups } from "./malware-groups";
import { VulnerabilityPeriodAnalysis } from "./vulnerability-period-analysis";
import { ExploitationSignals } from "./exploitation-signals";
import { VulnerabilityGroups } from "./vulnerability-groups";
import { OverviewReliability } from "./overview-reliability";
import { OverviewChanges } from "./overview-changes";
import { OverviewObservations } from "./overview-observations";
import { NodeSeriesChart } from "./node-series-chart";
import { InternetInfrastructureLane } from "./internet-infrastructure-lane";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import type { NodeRoutingStatus } from "@/lib/baykush-node/routing-schema";
import type { GlobalRange } from "@/lib/baykush-node/range";
import type { NodeComparison } from "@/lib/baykush-node/schemas";
import { NodeDegradedState } from "./node-degraded-state";
import { PeriodComparison } from "./measurement-visuals";
import { formatUtc } from "./visual-format";

export interface NodeSourceStatusView {
  sourceKey: string;
  displayName: string;
  operationalHealth: string;
  lastSuccessfulCollectionAt: string | null;
  freshness?: string;
  coverage?: string;
  dataAvailability?: string;
  historicalBackfillStatus?: string;
}

const metricLabels: Record<string, string> = {
  "vulnerability.cisa_kev.additions": "CISA KEV additions",
  "vulnerability.nvd.publications": "NVD CVE publications",
  "exploitation.epss.scored_records": "EPSS retained scored records",
  "vulnerability.github_advisory.publications": "GitHub reviewed advisory publications",
  "vulnerability.github_advisory.updates_observed": "GitHub advisory updates observed",
  "vulnerability.cisa_ics.advisory_publications": "CISA ICS advisory publications",
  "vulnerability.cisa_ics.advisory_updates_observed": "CISA ICS advisory updates observed",
  "ioc.threatfox.reporting_volume": "ThreatFox IOC reporting volume",
  "malware.malwarebazaar.sample_reporting": "MalwareBazaar sample reporting",
  "ioc.feodo_tracker.new_records_observed": "Feodo C2 records newly observed",
  "ioc.sslbl.certificate_listings_observed": "SSLBL certificate listings observed",
};

function freshness(value: string | null) {
  return value ? formatUtc(value) : "No successful collection reported";
}

function SeriesCard({ series, comparison }: { series: NodeMeasurementSeries; comparison?: NodeComparison }) {
  return (
    <article className="card panel-corners min-w-0 space-y-3">
      <div>
        <p className="citem-eyebrow">{series.measurement.measurementKey}</p>
        <h3 className="mt-1 text-base font-semibold text-stone-100">{metricLabels[series.measurement.measurementKey] ?? series.measurement.measurementKey}</h3>
        <p className="mt-1 text-xs text-stone-500">Unit: {series.measurement.unit}</p>
      </div>
      <NodeSeriesChart series={series} />
      <PeriodComparison comparison={comparison} unit={series.measurement.unit}/>
      <details className="rounded border border-stone-800 px-3 py-2 text-xs text-stone-400">
        <summary className="cursor-pointer text-stone-300">Measurement semantics</summary>
        <p className="mt-2"><strong className="text-stone-300">Represents:</strong> {series.measurement.represents}</p>
        <p className="mt-2"><strong className="text-stone-300">Does not represent:</strong> {series.measurement.doesNotRepresent}</p>
        <p className="mt-2">Time axis: {series.measurement.timeAxis} · contract {series.measurement.contractVersion} · calculation {series.measurement.calculationVersion}</p>
      </details>
    </article>
  );
}

export function NodeGlobalView(input: {
  generatedAt: string;
  range: GlobalRange;
  sources: readonly NodeSourceStatusView[];
  vulnerability: readonly NodeMeasurementSeries[];
  malwareIoc: readonly NodeMeasurementSeries[];
  routing: readonly NodeMeasurementSeries[];
  routingStatus?: NodeRoutingStatus;
  routingStatusUnavailable?: boolean;
  routingMeasurementsUnavailable?: boolean;
  sourcesUnavailable?: boolean;
  coreMeasurementsUnavailable?: boolean;
  comparisonsUnavailable?: boolean;
  comparisons: readonly NodeComparison[];
}) {
  return (
    <section className="space-y-5">
      <header id="overview" className="citem-page-header scroll-mt-24">
        <div>
          <p className="citem-eyebrow">CİTEM / TechINT / BAYKUSH Intelligence Node</p>
          <h1 className="citem-title">Global View v2</h1>
          <p className="citem-subtitle">Coverage-aware public technical measurements from the central BAYKUSH Intelligence Node. Vulnerability reporting, malware/IOC reporting, and Internet infrastructure observations remain separate semantic lanes.</p>
          <p className="mt-2 text-xs text-stone-500">Generated {formatUtc(input.generatedAt)} · range {input.range.toUpperCase()} · source status {input.sources.length}</p>
        </div>
      </header>

      {input.sourcesUnavailable ? <NodeDegradedState context="SOURCE STATUS" detail="Current Node source health is unavailable. This is not healthy collection, no coverage, or no activity." /> : null}
      {input.coreMeasurementsUnavailable ? <NodeDegradedState context="CORE MEASUREMENTS" /> : null}
      {input.comparisonsUnavailable ? <NodeDegradedState context="COMPARISONS" detail="One or more Node comparisons are unavailable. Available comparisons remain visible; missing comparisons are not zero change." /> : null}

      <section aria-label="Intelligence lanes" className="grid gap-3 sm:grid-cols-3">
        {([
          ["vulnerabilities", "Vulnerability & Exploitation", input.vulnerability.length, input.coreMeasurementsUnavailable],
          ["malware-ioc", "Malware & IOC", input.malwareIoc.length, input.coreMeasurementsUnavailable],
          ["infrastructure", "Internet Infrastructure", input.routing.length, input.routingMeasurementsUnavailable],
        ] as const).map(([id, label, count, unavailable]) => <a key={id} href={"#"+id} className="card panel-corners min-w-0 space-y-2 hover:border-amber-700 focus-visible:outline focus-visible:outline-amber-400">
          <h2 className="text-sm font-semibold text-stone-200">{label}</h2>
          <p className="text-lg tabular-nums text-amber-300">{unavailable ? "Unavailable" : count}</p>
          <p className="text-xs text-stone-400">{unavailable ? "Measurement retrieval failed" : "Returned measurement series"}</p>
        </a>)}
      </section>
      <p className="text-xs text-stone-400">Series counts describe returned data structure, not threat activity or global totals.</p>

      <OverviewReliability sources={input.sources} series={[...input.vulnerability,...input.malwareIoc,...input.routing]} sourcesUnavailable={input.sourcesUnavailable} coreUnavailable={input.coreMeasurementsUnavailable} routingUnavailable={input.routingMeasurementsUnavailable}/>
      <OverviewObservations series={[...input.vulnerability,...input.malwareIoc,...input.routing]} labels={metricLabels}/>

      <OverviewChanges comparisons={input.comparisons} series={[...input.vulnerability,...input.malwareIoc]} labels={metricLabels}/>

      <section id="vulnerabilities" className="space-y-3 scroll-mt-24">
        <div><p className="citem-eyebrow">Lane 01</p><h2 className="citem-section-title">Vulnerability & Exploitation</h2></div>
        {!input.coreMeasurementsUnavailable && input.vulnerability.length === 0 && <p role="status" className="text-sm text-stone-400">No vulnerability measurements returned for this range.</p>}
        <ExploitationSignals series={input.vulnerability}/>
        <VulnerabilityPeriodAnalysis series={input.vulnerability} comparisons={input.comparisons} unavailable={input.comparisonsUnavailable}/>
        <VulnerabilityGroups series={input.vulnerability} unavailable={input.coreMeasurementsUnavailable} renderSeries={series => <SeriesCard key={series.measurement.measurementKey} series={series} comparison={input.comparisons.find(item=>item.measurementKey===series.measurement.measurementKey)}/>}/>
      </section>

      <section id="malware-ioc" className="space-y-3 scroll-mt-24">
        <div><p className="citem-eyebrow">Lane 02</p><h2 className="citem-section-title">Malware & IOC</h2></div>
        {!input.coreMeasurementsUnavailable && input.malwareIoc.length === 0 && <p role="status" className="text-sm text-stone-400">No malware or IOC measurements returned for this range.</p>}
        <MalwareObservationSignals series={input.malwareIoc}/>
        <MalwarePeriodAnalysis series={input.malwareIoc} comparisons={input.comparisons} unavailable={input.comparisonsUnavailable}/>
        <MalwareGroups series={input.malwareIoc} unavailable={input.coreMeasurementsUnavailable} renderSeries={series => <SeriesCard key={series.measurement.measurementKey} series={series} comparison={input.comparisons.find(item=>item.measurementKey===series.measurement.measurementKey)}/>}/>
      </section>

      <section id="infrastructure" className="scroll-mt-24"><InternetInfrastructureLane series={input.routing} status={input.routingStatus} statusUnavailable={input.routingStatusUnavailable} measurementsUnavailable={input.routingMeasurementsUnavailable}/></section>
      <section id="sources" className="min-w-0 space-y-3 scroll-mt-24">
        <h2 className="citem-section-title">Sources & collection status</h2>
      {!input.sourcesUnavailable && input.sources.length === 0 && <p role="status" className="rounded border border-stone-800 p-3 text-sm text-stone-400">No source status records returned. Source health is unknown.</p>}
      <div className="grid scroll-mt-24 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {input.sources.map((source) => (
          <article className="card panel-corners" key={source.sourceKey}>
            <p className="citem-eyebrow">{source.displayName}</p>
            <p className="mt-2 text-sm font-semibold text-stone-200">{source.operationalHealth}</p>
            <p className="mt-1 text-xs text-stone-500">Last success: {freshness(source.lastSuccessfulCollectionAt)}</p>
            <p className="mt-1 text-xs text-stone-500">Freshness: {source.freshness ?? "UNKNOWN"}</p>
            <p className="mt-1 text-xs text-stone-500">Coverage: {source.coverage ?? "UNKNOWN"}</p>
            <p className="mt-1 text-xs text-stone-500">Availability: {source.dataAvailability ?? "UNKNOWN"}</p>
          </article>
        ))}
      </div>

      </section>
    </section>
  );
}
