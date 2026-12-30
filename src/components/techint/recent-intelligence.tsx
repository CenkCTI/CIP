import Link from "next/link";
import type { z } from "zod";
import type { recordsSchema,NodeComparison } from "@/lib/baykush-node/schemas";
import type { GlobalRange } from "@/lib/baykush-node/range";
import { formatUtc,formatMeasurement } from "./visual-format";
type Group={sourceKey:string;records:z.infer<typeof recordsSchema>;unavailable:boolean;truncated:boolean};
const labels:Record<string,string>={NVD_CVE:"CVE",CISA_KEV:"KEV",THREATFOX:"IOC",MALWAREBAZAAR:"Malware",GITHUB_ADVISORY_REVIEWED:"Advisory",CISA_ICS_CSAF:"ICS advisory"};
export function RecentIntelligence({groups,comparisons,range}:{groups:readonly Group[];comparisons:readonly NodeComparison[];range:GlobalRange}){
  const rows=groups.filter(g=>!g.unavailable).flatMap(g=>g.records).sort((a,b)=>(Date.parse(b.receivedAt??"")||0)-(Date.parse(a.receivedAt??"")||0));
  const developments=comparisons.filter(c=>c.comparisonStatus==="AVAILABLE"&&c.absoluteDelta!==null&&c.absoluteDelta!==0);
  return <section className="space-y-4">
    <section className="card space-y-3"><h2 className="citem-section-title">Key developments</h2><p className="text-xs text-stone-400">Verified reporting changes, not severity rankings or news.</p>{developments.length?developments.map(c=><div key={c.measurementKey} className="flex flex-wrap justify-between gap-2 border-b border-stone-800 py-2"><span className="break-all text-sm">{c.measurementKey}</span><span className="text-sm tabular-nums">{formatMeasurement(c.absoluteDelta)} change</span></div>):<p className="text-sm text-stone-400">No nonzero available comparisons returned.</p>}</section>
    <section className="card space-y-3"><h2 className="citem-section-title">Recent intelligence records</h2><p className="text-xs text-stone-400">Up to 10 returned records per source in the selected receipt window. Sorted by receipt time within this sample, not guaranteed globally latest.</p>
    {groups.some(g=>g.unavailable||g.truncated)&&<p role="status" className="text-xs text-amber-200">{groups.filter(g=>g.unavailable).map(g=>g.sourceKey).join(", ")||"No failed source requests"} · {groups.filter(g=>g.truncated).length} source pages have more records.</p>}
    {!rows.length&&<p className="text-sm text-stone-400">No records returned; this does not establish absence of activity.</p>}
    <div className="divide-y divide-stone-800">{rows.slice(0,12).map(row=><article key={row.id} className="flex flex-wrap items-start justify-between gap-2 py-3"><div className="min-w-0 flex-1"><p className="text-xs text-amber-300">{labels[row.sourceKey]??row.recordKind} · {row.sourceKey}</p><p className="break-all text-sm font-medium">{row.canonicalKey}</p><p className="text-xs text-stone-400">Received: {row.receivedAt?formatUtc(row.receivedAt):"Unknown time"}</p><details className="text-xs text-stone-400"><summary>Record details</summary><p className="break-all">Source record: {row.sourceRecordId}</p><p>Kind: {row.recordKind}</p>{row.publishedAt&&<p>Published: {formatUtc(row.publishedAt)}</p>}</details></div><Link className="text-xs text-amber-300" prefetch={false} href={`/techint/global?view=${["NVD_CVE","CISA_KEV","GITHUB_ADVISORY_REVIEWED","CISA_ICS_CSAF"].includes(row.sourceKey)?"vulnerabilities":"threats"}&range=${range}&source=${encodeURIComponent(row.sourceKey)}`}>Inspect source →</Link></article>)}</div>
    </section>
  </section>;
}
