import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import { formatMeasurement, formatUtc } from "./visual-format";

const metrics = [
  {key:"routing.ripe_ris.update_messages",title:"BGP UPDATE messages",note:"Review message volume alongside collector coverage and capture profile. One message may describe multiple prefix events."},
  {key:"routing.ripe_ris.announcement_prefix_events",title:"Announcement prefix events",note:"Review advertised reachability and relevant routing history. Events are not distinct prefixes or confirmed hijacks."},
  {key:"routing.ripe_ris.withdrawal_prefix_events",title:"Withdrawal prefix events",note:"Review withdrawn reachability alongside announcements and independent availability evidence. Withdrawals alone do not establish outages."},
] as const;

export function RoutingActivitySignals({series}: {series: readonly NodeMeasurementSeries[]}) {
  return <section aria-label="Routing activity review signals" className="space-y-3">
    <h3 className="text-base font-semibold text-stone-200">Latest routing activity observations</h3>
    <p className="text-xs text-stone-400">Latest returned bucket for each measurement, not a range total or a global Internet count. Compare only compatible capture populations and time windows.</p>
    <div className="grid gap-3 xl:grid-cols-3">{metrics.map(metric=>{
      const item=series.find(s=>s.measurement.measurementKey===metric.key);
      const latest=item?.points.reduce<NodeMeasurementSeries["points"][number] | undefined>((a,b)=>!a || Date.parse(b.bucketStart)>Date.parse(a.bucketStart)?b:a,undefined);
      return <article key={metric.key} className="card panel-corners min-w-0 space-y-2">
        <h4 className="text-sm font-semibold text-stone-200">{metric.title}</h4>
        <p className="break-all text-xl tabular-nums text-stone-100">{formatMeasurement(latest?.value ?? null)}</p>
        <p className="text-xs text-stone-400">{item?.measurement.unit ?? "Unit unavailable"} · {latest?.coverage.status ?? "UNKNOWN"}</p>
        {latest && <p className="text-xs text-stone-400">{formatUtc(latest.bucketStart)} – {formatUtc(latest.bucketEnd)}</p>}
        <p className="text-xs text-stone-400">{metric.note}</p>
        <a href="#routing-activity" className="text-xs text-amber-300">Inspect activity history</a>
      </article>;
    })}</div>
  </section>;
}
