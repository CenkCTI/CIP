import Link from "next/link";
import type { GlobalRange } from "@/lib/baykush-node/range";
import type { NodeComparison } from "@/lib/baykush-node/schemas";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import type { NodeSourceStatusView } from "./node-global-view";
import { MeasurementSparkline } from "./measurement-visuals";
import { formatMeasurement,formatUtc } from "./visual-format";
export const overviewKeys=["vulnerability.nvd.publications","vulnerability.cisa_kev.additions","ioc.threatfox.reporting_volume","malware.malwarebazaar.sample_reporting"] as const;
const cards=[
  ["CVE publications","NVD","vulnerabilities"],
  ["KEV additions","CISA KEV","vulnerabilities"],
  ["IOC reports","ThreatFox","threats"],
  ["Malware sample reports","MalwareBazaar","threats"],
] as const;
export function GlobalOverviewDashboard({range,series,comparisons,sources,sourceTime,newEntities,measurementsUnavailable,comparisonsUnavailable}:{range:GlobalRange;series:readonly NodeMeasurementSeries[];comparisons:readonly NodeComparison[];sources?:readonly NodeSourceStatusView[];sourceTime?:string;newEntities?:number;measurementsUnavailable?:boolean;comparisonsUnavailable?:boolean}){
  const href=(view:string)=>`/techint/global?view=${view}&range=${range}`;
  return <section className="min-w-0 space-y-5" aria-label="Threat landscape summary">
    <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="citem-section-title">Threat landscape</h2><p className="text-xs text-stone-400">Selected period · {range.toUpperCase()} UTC · independent reporting metrics, not attack totals.</p></div><Link href={href("sources")} className="text-xs text-amber-300">Collection details →</Link></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{overviewKeys.map((key,i)=>{
      const [label,source,view]=cards[i];const c=comparisons.find(x=>x.measurementKey===key);const available=c?.comparisonStatus==="AVAILABLE";const s=series.find(x=>x.measurement.measurementKey===key);
      return <article key={key} className="card panel-corners min-w-0 space-y-2"><p className="text-xs text-stone-400">{source}</p><h3 className="text-sm font-medium">{label}</h3><p className="text-2xl font-semibold tabular-nums break-words">{formatMeasurement(available?c.current.value:null)}</p><p className="text-xs text-stone-400">{available?formatUtc(c.current.from)+" – "+formatUtc(c.current.to):"Period value unavailable"}</p><p className="text-xs text-stone-300">{available&&c.absoluteDelta!==null?`${c.absoluteDelta>0?"+":""}${formatMeasurement(c.absoluteDelta)} vs previous period`:"Comparison unavailable"}</p>{s&&<MeasurementSparkline points={[...s.points].sort((a,b)=>Date.parse(a.bucketStart)-Date.parse(b.bucketStart))}/>}<Link className="text-xs text-amber-300" href={href(view)}>Inspect {source} →</Link></article>;
    })}</div>
    {(measurementsUnavailable||comparisonsUnavailable)&&<p role="status" className="text-xs text-amber-200">Some measurements or comparisons could not be retrieved. Missing values are not zero.</p>}
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="card min-w-0 space-y-2"><h2 className="citem-section-title">What changed?</h2>{overviewKeys.map((key,i)=>{const c=comparisons.find(x=>x.measurementKey===key);return <div key={key} className="flex justify-between gap-3 border-b border-stone-800 py-2 text-sm"><span>{cards[i][0]}</span><span className="tabular-nums text-right">{c?.comparisonStatus==="AVAILABLE"&&c.previous.value!==0&&c.percentChange!==null?`${c.percentChange>0?"+":""}${formatMeasurement(c.percentChange)}%`:"Unavailable"}</span></div>})}<p className="text-xs text-stone-400">Reporting changes, not severity scores. Zero baseline has no percentage change.</p></section>
      <section className="card min-w-0 space-y-3"><h2 className="citem-section-title">Discovery & collection</h2><div><p className="text-xs text-stone-400">New entities reported by Discovery</p><p className="text-xl tabular-nums">{formatMeasurement(newEntities??null)}</p><Link className="text-xs text-amber-300" href={href("discovery")}>Explore findings →</Link></div><div className="border-t border-stone-800 pt-3"><p className="text-xs text-stone-400">Source health snapshot</p>{sources?.length?<div className="space-y-1">{Array.from(new Set(sources.map(s=>s.operationalHealth))).sort().map(state=><div key={state} className="flex justify-between gap-2 text-sm"><span className="break-all">{state}</span><span>{sources.filter(s=>s.operationalHealth===state).length}</span></div>)}</div>:<p className="text-sm">Source health unknown.</p>}<p className="text-xs text-stone-400">{sourceTime?formatUtc(sourceTime):"Unknown time"} · returned status rows only</p></div><Link className="text-xs text-amber-300" href={href("sources")}>Inspect sources →</Link></section>
    </div>
  </section>;
}
