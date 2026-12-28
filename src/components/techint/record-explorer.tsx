import Link from "next/link";
import type { z } from "zod";
import type { recordsSchema } from "@/lib/baykush-node/schemas";
import type { GlobalRange } from "@/lib/baykush-node/range";
import { formatUtc } from "./visual-format";
export const vulnerabilitySources=[["NVD_CVE","CVE Explorer"],["CISA_KEV","Known Exploited"],["GITHUB_ADVISORY_REVIEWED","GitHub Advisories"],["CISA_ICS_CSAF","ICS Advisories"]] as const;
export const threatSources=[["THREATFOX","IOC Explorer"],["MALWAREBAZAAR","Malware"],["FEODO_TRACKER","C2 Infrastructure"],["SSLBL_CERTIFICATE","Certificates"]] as const;
export function WorkspaceTabs({view,range,source}:{view:"vulnerabilities"|"threats";range:GlobalRange;source?:string}){
 const base=`/techint/global?view=${view}&range=${range}`;
 return <nav aria-label="Analysis views" className="flex flex-wrap gap-2 border-b border-stone-800 pb-2">{[["","Analytics"],...(view==="vulnerabilities"?vulnerabilitySources:threatSources)].map(([key,label])=><Link key={key} href={base+(key?"&source="+key:"")} aria-current={(source??"")===key?"page":undefined} className={(source??"")===key?"citem-button":"citem-button-ghost"}>{label}</Link>)}</nav>;
}
export function RecordExplorer({records,source,view,range,query,unavailable,truncated}:{records:z.infer<typeof recordsSchema>;source:string;view:"vulnerabilities"|"threats";range:GlobalRange;query:string;unavailable:boolean;truncated:boolean}){
 const rows=unavailable?[]:records.filter(r=>r.sourceKey===source);
 const filtered=rows.filter(r=>[r.canonicalKey,r.sourceRecordId,r.recordKind].some(v=>v.toLowerCase().includes(query.toLowerCase())));
 return <section className="card min-w-0 space-y-3"><h2 className="citem-section-title">Source records</h2><p className="text-xs text-stone-400">Receipt window · {range.toUpperCase()} UTC. Search applies only to the returned page (up to 50 records), not the entire database.</p>
 <form method="get" className="flex flex-wrap gap-2"><input type="hidden" name="view" value={view}/><input type="hidden" name="range" value={range}/><input type="hidden" name="source" value={source}/><input name="q" aria-label="Filter returned records" defaultValue={query} maxLength={128} placeholder="CVE, indicator or record ID" className="min-w-0 flex-1 rounded border border-stone-700 bg-transparent px-3 py-2 text-sm"/><button className="citem-button" type="submit">Filter</button></form>
 {unavailable?<p role="status">Source records unavailable.</p>:<><p className="text-xs text-stone-400">{filtered.length} of {rows.length} returned records. {truncated?"Additional records exist outside this page.":""}</p>{!filtered.length&&<p>No matching returned records.</p>}<div className="divide-y divide-stone-800">{filtered.map(row=><article key={row.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><p className="break-all font-medium text-sm">{row.canonicalKey}</p><p className="text-xs text-stone-400">{row.recordKind} · {row.sourceKey}</p><details className="text-xs text-stone-400"><summary>Record details</summary><p className="break-all">Source ID: {row.sourceRecordId}</p><p>Published: {row.publishedAt?formatUtc(row.publishedAt):"Unknown time"}</p></details></div><p className="text-xs text-stone-400">Received: {row.receivedAt?formatUtc(row.receivedAt):"Unknown time"}</p></article>)}</div></>}
 </section>;
}
