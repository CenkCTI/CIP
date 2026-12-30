import type { NodeComparison } from "@/lib/baykush-node/schemas";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import { formatMeasurement, formatUtc } from "./visual-format";

export function OverviewChanges({comparisons, series, labels}: {comparisons: readonly NodeComparison[]; series: readonly NodeMeasurementSeries[]; labels: Readonly<Record<string,string>>}) {
  const rows = comparisons.filter(c => c.comparisonStatus === "AVAILABLE" && c.absoluteDelta !== null && c.absoluteDelta !== 0);
  return <section aria-label="Period changes" className="space-y-3">
    <h2 className="citem-section-title">Observed period changes</h2>
    <p className="text-xs text-stone-400">Node-computed changes in reporting and observations, not a threat severity ranking. Different measurements are not aggregated.</p>
    {!rows.length && <p role="status" className="text-sm text-stone-400">No nonzero available comparisons returned. This does not establish absence of activity.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(c => {
        const unit = series.find(s=>s.measurement.measurementKey===c.measurementKey)?.measurement.unit ?? "Unit unavailable";
        const percent = c.previous.value === 0 ? null : c.percentChange;
        const lane = c.measurementKey.startsWith("ioc.") || c.measurementKey.startsWith("malware.") ? "malware-ioc" : "vulnerabilities";
        return <article key={c.measurementKey} className="card panel-corners min-w-0 space-y-2">
          <h3 className="text-sm font-semibold text-stone-200">{labels[c.measurementKey] ?? c.measurementKey}</h3>
          <p className="text-lg tabular-nums text-amber-300">{formatMeasurement(c.absoluteDelta)} {unit}</p>
          <p className="text-xs text-stone-400">Percentage change: {percent === null ? "Unavailable" : formatMeasurement(percent)+"%"}</p>
          <p className="text-xs text-stone-400">Current: {formatMeasurement(c.current.value)} · {formatUtc(c.current.from)} – {formatUtc(c.current.to)}</p>
          <p className="text-xs text-stone-400">Previous: {formatMeasurement(c.previous.value)} · {formatUtc(c.previous.from)} – {formatUtc(c.previous.to)}</p>
          <a href={"#"+lane} className="text-xs text-amber-300">Inspect measurement lane</a>
        </article>;
      })}
    </div>
    <p className="text-xs text-stone-400">{comparisons.filter(c=>c.comparisonStatus!=="AVAILABLE").length} returned comparisons unavailable.</p>
  </section>;
}
