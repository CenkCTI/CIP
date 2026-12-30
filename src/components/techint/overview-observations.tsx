import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import { formatMeasurement, formatUtc } from "./visual-format";

export function OverviewObservations({series, labels}: {series: readonly NodeMeasurementSeries[]; labels: Readonly<Record<string,string>>}) {
  return <section aria-label="Latest technical observations" className="space-y-3">
    <div><h2 className="citem-section-title">Latest technical observations</h2><p className="text-xs text-stone-400">Latest returned bucket per measurement. Different units and time axes are not aggregated.</p></div>
    {series.length === 0 && <p role="status" className="text-sm text-stone-400">No measurement series returned; activity unknown.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {series.map(item => {
        const key = item.measurement.measurementKey;
        const latest = item.points.reduce<NodeMeasurementSeries["points"][number] | undefined>((a,b)=>!a || Date.parse(b.bucketStart)>Date.parse(a.bucketStart)?b:a,undefined);
        const lane = key.startsWith("routing.") || key.startsWith("internet.") ? "infrastructure" : key.startsWith("ioc.") || key.startsWith("malware.") ? "malware-ioc" : "vulnerabilities";
        return <article key={key} className="card panel-corners min-w-0 space-y-2">
          <h3 className="text-sm font-semibold text-stone-200">{labels[key] ?? key}</h3>
          <p className="break-all text-xl tabular-nums text-stone-100">{formatMeasurement(latest?.value ?? null)}</p>
          <p className="text-xs text-stone-400">{item.measurement.unit} · {latest?.coverage.status ?? "UNKNOWN"}</p>
          {latest && <p className="text-xs text-stone-400">{formatUtc(latest.bucketStart)} – {formatUtc(latest.bucketEnd)}</p>}
          <p className="text-xs text-stone-500">{item.measurement.represents}</p>
          <a className="text-xs text-amber-300" href={"#"+lane}>Inspect measurement lane</a>
        </article>;
      })}
    </div>
  </section>;
}
