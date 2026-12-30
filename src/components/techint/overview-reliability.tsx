import type { NodeSourceStatusView } from "./node-global-view";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import { formatUtc } from "./visual-format";

export function OverviewReliability({sources, series, sourcesUnavailable, coreUnavailable, routingUnavailable}: {sources: readonly NodeSourceStatusView[]; series: readonly NodeMeasurementSeries[]; sourcesUnavailable?: boolean; coreUnavailable?: boolean; routingUnavailable?: boolean}) {
  const counts = {COMPLETE:0,PARTIAL:0,DEGRADED:0,NO_COVERAGE:0,UNKNOWN:0};
  for (const item of series) {
    const latest = item.points.reduce<NodeMeasurementSeries["points"][number] | undefined>((a,b)=>!a || Date.parse(b.bucketStart)>Date.parse(a.bucketStart)?b:a,undefined);
    counts[latest?.coverage.status ?? "UNKNOWN"]++;
  }
  return <section aria-label="Data reliability" className="card panel-corners space-y-3">
    <h2 className="citem-section-title">Data reliability & limitations</h2>
    <p className="text-xs text-stone-400">Collection health and measurement coverage are evidence-quality indicators, not analytical confidence scores.</p>
    {(coreUnavailable || routingUnavailable) && <p role="status" className="text-sm text-amber-300">Some measurement lanes are unavailable. Counts below describe returned series only.</p>}
    <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
      {Object.entries(counts).map(([status,count])=><div key={status} className="rounded border border-stone-800 p-2"><p className="text-xs text-stone-400">{status.replaceAll("_"," ")}</p><p className="text-lg tabular-nums text-stone-200">{series.length ? count : "Unavailable"}</p></div>)}
    </div>
    <p className="text-xs text-stone-400">Latest returned bucket coverage across {series.length} returned measurement series; not a coverage percentage for the world.</p>
    <h3 className="text-sm font-semibold text-stone-200">Source freshness</h3>
    {sourcesUnavailable || !sources.length ? <p role="status" className="text-sm text-stone-400">Source health unknown.</p> : <ul className="grid gap-2 sm:grid-cols-2">{sources.map(source=><li key={source.sourceKey} className="rounded border border-stone-800 p-2 text-xs text-stone-400"><p className="font-medium text-stone-200">{source.displayName}</p><p>{source.operationalHealth} · {source.freshness ?? "UNKNOWN"}</p><p>Last success: {source.lastSuccessfulCollectionAt ? formatUtc(source.lastSuccessfulCollectionAt) : "Unknown"}</p></li>)}</ul>}
    <a href="#sources" className="text-xs text-amber-300">Inspect source status</a>
  </section>;
}
