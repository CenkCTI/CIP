import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import type { NodeComparison } from "@/lib/baykush-node/schemas";
import { formatMeasurement, formatUtc } from "./visual-format";

type Point = NodeMeasurementSeries["points"][number];
const coverageStyles = {
  COMPLETE: "bg-emerald-500/60",
  PARTIAL: "bg-amber-500/60",
  DEGRADED: "bg-orange-500/60",
  NO_COVERAGE: "bg-stone-700",
} as const;

export function CoverageTimeline({ points }: { points: readonly Point[] }) {
  const counts = { COMPLETE: 0, PARTIAL: 0, DEGRADED: 0, NO_COVERAGE: 0 };
  for (const point of points) counts[point.coverage.status]++;
  return <section className="space-y-2 text-xs">
    <h4 className="font-medium text-stone-300">Returned bucket coverage</h4>
    {points.length ? <>
      <div className="flex h-2 overflow-hidden rounded bg-stone-900" aria-hidden="true">
        {points.map(point => <span key={point.bucketStart} className={coverageStyles[point.coverage.status]} style={{ flex: "1 1 0%", minWidth: 0 }} title={formatUtc(point.bucketStart) + " · " + point.coverage.status}/>)}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-stone-400">
        {Object.entries(counts).map(([status, count]) => <span key={status}>{status.replaceAll("_", " ")}: {count}</span>)}
      </div>
      <p className="text-stone-500">{points.length} returned buckets; not a measure of global activity.</p>
    </> : <p className="text-stone-500">No coverage buckets returned.</p>}
  </section>;
}

export function MeasurementSparkline({ points }: { points: readonly Point[] }) {
  const valid = points.filter(p => p.value !== null && p.coverage.status === "COMPLETE");
  if (!valid.length) return <p className="text-xs text-stone-500">No complete observations for trend.</p>;
  const max = Math.max(0, ...valid.map(p => p.value ?? 0));
  const min = Math.min(0, ...valid.map(p => p.value ?? 0));
  const scale = max - min || 1;
  let previous: Point | undefined;
  let path = "";
  const markers: { x: number; y: number; key: string }[] = [];
  points.forEach((point, index) => {
    if (point.value === null || point.coverage.status !== "COMPLETE") {
      previous = undefined;
      return;
    }
    const x = 4 + index * 152 / Math.max(1, points.length - 1);
    const y = 36 - ((point.value - min) / scale) * 32;
    const adjacent = previous && Date.parse(previous.bucketEnd) === Date.parse(point.bucketStart);
    path += (adjacent ? " L" : " M") + x + " " + y;
    markers.push({ x, y, key: point.bucketStart });
    previous = point;
  });
  return <svg viewBox="0 0 160 40" className="h-10 w-full max-w-40" role="img" aria-label="Complete bucket trend, gaps not interpolated">
    <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" className="text-amber-400"/>
    {markers.map(marker => <circle key={marker.key} cx={marker.x} cy={marker.y} r="1.3" className="fill-amber-400"/>)}
  </svg>;
}

export function MeasurementKpi({ series }: { series: NodeMeasurementSeries }) {
  const latest = series.points.reduce<Point | undefined>((current, point) => !current || Date.parse(point.bucketStart) > Date.parse(current.bucketStart) ? point : current, undefined);
  return <section className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-2">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="text-xs font-medium text-stone-400">Latest returned bucket</h4>
        <p className="break-all text-xl font-semibold tabular-nums text-stone-100">{formatMeasurement(latest?.value ?? null)}</p>
        <p className="text-xs text-stone-400">{series.measurement.unit} · {latest?.coverage.status ?? "UNKNOWN"}</p>
        {latest && <p className="text-xs text-stone-500">{formatUtc(latest.bucketStart)} – {formatUtc(latest.bucketEnd)}</p>}
      </div>
      <MeasurementSparkline points={series.points}/>
    </div>
    <CoverageTimeline points={series.points}/>
  </section>;
}

export function PeriodComparison({ comparison, unit }: { comparison?: NodeComparison; unit: string }) {
  if (!comparison || comparison.comparisonStatus !== "AVAILABLE") return <section className="rounded border border-stone-800 p-3 text-xs text-stone-400">
    <h4 className="font-medium text-stone-300">Period comparison unavailable</h4>
    <p>{comparison?.reason || comparison?.comparisonStatus || "No comparison returned by Node."}</p>
  </section>;
  const percent = comparison.previous.value === 0 ? null : comparison.percentChange;
  return <section className="space-y-2 rounded border border-stone-800 p-3 text-xs text-stone-400">
    <h4 className="font-medium text-stone-300">Node-computed period comparison</h4>
    <div className="grid gap-2 sm:grid-cols-2">
      {([["Current period", comparison.current], ["Previous period", comparison.previous]] as const).map(([label, window]) => <div key={label} className="min-w-0">
        <p>{label}</p><p className="break-all text-lg font-semibold tabular-nums text-stone-100">{formatMeasurement(window.value)} {unit}</p>
        <p className="text-stone-500">{formatUtc(window.from)} – {formatUtc(window.to)}</p>
      </div>)}
    </div>
    <p>Absolute change: {formatMeasurement(comparison.absoluteDelta)} {unit}</p>
    <p>Percentage change: {percent === null ? "Unavailable" : formatMeasurement(percent) + "%"}</p>
    {comparison.previous.value === 0 && <p>Zero baseline; percentage change is undefined.</p>}
  </section>;
}
