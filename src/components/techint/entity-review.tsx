import Link from "next/link";
import type { GlobalRange } from "@/lib/baykush-node/range";

export function discoveryEntityHref(type:string,key:string,range:GlobalRange){
  return `/techint/discovery/entity/${encodeURIComponent(type)}/${encodeURIComponent(key)}?range=${range}`;
}

function reviewGuidance(type:string){
  switch(type){
    case "IP": return "Review observed infrastructure, source records and the separate last-hour routing context. An IP alone does not establish who operates it.";
    case "DOMAIN": return "Review exact domain observations and their sources. Shared hosting or repeated references do not establish common control.";
    case "URL": return "Review the exact URL, including its path and query. Do not treat other URLs on the same host as equivalent evidence.";
    case "HASH":
    case "MD5":
    case "SHA1":
    case "SHA256":
    case "SHA512": return "Review matching hash observations and source records. A matching digest alone does not establish execution, compromise or attribution.";
    case "CVE": return "Review the vulnerability identifier and source evidence. A reference does not establish exploitation of a particular asset.";
    default: return "Review the exact technical subject and source records. Its presence alone does not establish malicious activity.";
  }
}

export function EntityReviewHeader({entityType,entityKey,range}:{entityType:string;entityKey:string;range:GlobalRange}){
  return <header className="citem-page-header">
    <div className="min-w-0">
      <p className="citem-eyebrow">CİTEM / NODE-7 / exact canonical subject</p>
      <h1 className="citem-title break-all">{entityKey}</h1>
      <p className="citem-subtitle">{entityType} · evidence-backed discovery context</p>
      <p className="mt-2 text-sm text-stone-400">{reviewGuidance(entityType)}</p>
      <p className="mt-1 text-xs text-stone-500">Relationships do not constitute attribution, causation, exploitation or a threat score. The discovery range is retained for navigation only; entity evidence is not filtered by it.</p>
    </div>
    <div className="flex flex-wrap gap-2"><Link href={`/techint/global?view=profiles&range=${range}`} className="citem-button-ghost">Investigation Profiles</Link><Link href={`/techint/discovery?range=${range}`} className="citem-button-ghost">Back to discovery · {range.toUpperCase()}</Link></div>
  </header>;
}
