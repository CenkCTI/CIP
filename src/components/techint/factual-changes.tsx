import Link from "next/link";
import type { z } from "zod";
import type { changeSchema } from "@/lib/baykush-node/schemas";
import type { GlobalRange } from "@/lib/baykush-node/range";
import { formatUtc } from "./visual-format";

type Change=z.infer<typeof changeSchema>;
type Feed={data:Change[];generatedAt:string;meta?:Record<string,unknown>};

function factTime(item:Change){
  if(item.event_time){
    if(/^\d{4}-\d{2}-\d{2}$/.test(item.event_time))return item.event_time+" · date only";
    const time=formatUtc(item.event_time);
    if(time!=="Unknown time")return time;
  }
  return item.event_date?item.event_date+" · date only":"Time unavailable";
}

function ChangeRows({feed,compact=false}:{feed:Feed|null|undefined;compact?:boolean}){
  if(!feed)return <p role="status" className="text-sm text-amber-200">DEGRADED · change activity UNKNOWN. The Node feed is unavailable; this is not zero activity.</p>;
  const rows=compact?feed.data.slice(0,10):feed.data;
  const more=typeof feed.meta?.nextCursor==="string"&&feed.meta.nextCursor.length>0;
  return <div className="space-y-3">
    <p className="text-xs text-stone-500">Showing {rows.length} of {feed.data.length} returned facts · Feed generated {formatUtc(feed.generatedAt)}. Returned rows are not global totals.{more?" Additional records may be available.":""}</p>
    {!rows.length?<p className="text-sm text-stone-500">No factual changes returned for this window.</p>:<ul className="space-y-2">
      {rows.map((item,index)=><li className="rounded border border-stone-800 p-3" key={`${item.fact_revision_id??"fact"}:${index}`}>
        <p className="break-all text-sm font-medium text-stone-200">{item.measurement_key??item.measurementKey??"Source change"}</p>
        <p className="mt-1 text-xs text-stone-400">{factTime(item)}</p>
        <p className="mt-1 break-all text-xs text-stone-400">Entity: {item.entity_key??"Not supplied"}</p>
        {!compact?<dl className="mt-2 grid gap-2 text-xs text-stone-400 sm:grid-cols-2"><div><dt className="text-stone-500">Recorded numeric value</dt><dd className="break-all">{item.numeric_value??"Not supplied"}</dd></div><div><dt className="text-stone-500">Fact revision</dt><dd className="break-all">{item.fact_revision_id??"Not supplied"}</dd></div></dl>:null}
      </li>)}
    </ul>}
  </div>;
}

export function FactualChangesPreview({feed,range}:{feed:Feed|null|undefined;range:GlobalRange}){
  return <section id="changes" className="card panel-corners mt-5 scroll-mt-24 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="citem-section-title">What changed</h2><Link href={`/techint/global/changes?range=${range}`} className="citem-button-ghost">Full feed</Link></div>
    <ChangeRows feed={feed} compact/>
  </section>;
}

export function FactualChangesPage({feed,range}:{feed:Feed|null|undefined;range:GlobalRange}){
  return <section className="space-y-4">
    <header className="citem-page-header"><div><p className="citem-eyebrow">BAYKUSH Intelligence Node</p><h1 className="citem-title">Factual changes</h1><p className="citem-subtitle">Source and measurement facts only; no inferred campaign, attacker, victim, or threat level.</p></div><Link href={`/techint/global?range=${range}#changes`} className="citem-button-ghost">Back to global view</Link></header>
    <nav aria-label="Change feed range" className="flex flex-wrap gap-2">{(["24h","7d","30d"] as const).map(value=><Link key={value} href={`/techint/global/changes?range=${value}`} aria-current={value===range?"page":undefined} className={value===range?"citem-button":"citem-button-ghost"}>{value.toUpperCase()}</Link>)}</nav>
    <section className="card panel-corners space-y-3"><ChangeRows feed={feed}/></section>
  </section>;
}
