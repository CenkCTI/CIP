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

function measurementKey(item:Change){return item.measurement_key??item.measurementKey;}

function ChangeRows({feed,compact=false,measurement,continuation=false}:{feed:Feed|null|undefined;compact?:boolean;measurement?:string;continuation?:boolean}){
  if(!feed)return <p role="status" className="text-sm text-amber-200">DEGRADED · change activity UNKNOWN. The Node feed is unavailable; this is not zero activity.</p>;
  const matched=measurement?feed.data.filter(item=>measurementKey(item)===measurement):feed.data;
  const rows=compact?matched.slice(0,10):matched;
  const more=typeof feed.meta?.nextCursor==="string"&&feed.meta.nextCursor.length>0;
  return <div className="space-y-3">
    <p className="text-xs text-stone-500">Showing {rows.length} of {feed.data.length} returned facts · Feed generated {formatUtc(feed.generatedAt)}. Returned rows are not global totals.{more?" Additional records may be available.":""}</p>
    {!rows.length?<p className="text-sm text-stone-500">{measurement&&feed.data.length?"No matching facts on this returned page.":continuation?"No factual changes returned on this page.":"No factual changes returned for this window."}</p>:<ul className="space-y-2">
      {rows.map((item,index)=><li className="rounded border border-stone-800 p-3" key={`${item.fact_revision_id??"fact"}:${index}`}>
        <p className="break-all text-sm font-medium text-stone-200">{measurementKey(item)??"Source change"}</p>
        <p className="mt-1 text-xs text-stone-400">{factTime(item)}</p>
        <p className="mt-1 break-all text-xs text-stone-400">Entity: {item.entity_key??"Not supplied"}</p>
        {!compact?<dl className="mt-2 grid gap-2 text-xs text-stone-400 sm:grid-cols-2"><div><dt className="text-stone-500">Recorded numeric value</dt><dd className="break-all">{item.numeric_value??"Not supplied"}</dd></div><div><dt className="text-stone-500">Fact revision</dt><dd className="break-all">{item.fact_revision_id??"Not supplied"}</dd></div><div><dt className="text-stone-500">Entity type</dt><dd className="break-all">{item.entity_type??"Not supplied"}</dd></div><div><dt className="text-stone-500">Fact recorded</dt><dd>{item.created_at?formatUtc(item.created_at):"Unknown time"}</dd></div></dl>:null}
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

function feedHref(range:GlobalRange,asOf?:string,cursor?:string,measurement?:string){
  const params=new URLSearchParams({range});
  if(asOf)params.set("asOf",asOf);
  if(cursor)params.set("cursor",cursor);
  if(measurement)params.set("measurement",measurement);
  return `/techint/global/changes?${params.toString()}`;
}

export function FactualChangesPage({feed,range,asOf,cursor,measurement,invalidCursor=false}:{feed:Feed|null|undefined;range:GlobalRange;asOf?:string;cursor?:string;measurement?:string;invalidCursor?:boolean}){
  const keys=Array.from(new Set([...(feed?.data.map(measurementKey).filter((key):key is string=>Boolean(key))??[]),...(measurement?[measurement]:[])])).sort();
  const next=feed?.meta?.nextCursor;
  const nextCursor=typeof next==="string"&&next.length<=2048&&/^[A-Za-z0-9_-]+$/.test(next)&&next!==cursor?next:undefined;
  return <section className="space-y-4">
    <header className="citem-page-header"><div><p className="citem-eyebrow">BAYKUSH Intelligence Node</p><h1 className="citem-title">Factual changes</h1><p className="citem-subtitle">Source and measurement facts only; no inferred campaign, attacker, victim, or threat level.</p></div><Link href={`/techint/global?range=${range}#changes`} className="citem-button-ghost">Back to global view</Link></header>
    <nav aria-label="Change feed range" className="flex flex-wrap gap-2">{(["24h","7d","30d"] as const).map(value=><Link key={value} href={feedHref(value,undefined,undefined,measurement)} aria-current={value===range?"page":undefined} className={value===range?"citem-button":"citem-button-ghost"}>{value.toUpperCase()}</Link>)}</nav>
    {invalidCursor?<p role="status" className="text-sm text-amber-200">Invalid page parameters; showing the first page.</p>:null}
    <section className="card panel-corners space-y-3">
      {asOf?<p className="text-xs text-stone-500">Observation window ends {formatUtc(asOf)}. Next pages retain this window.</p>:null}
      {keys.length>0?<form method="get" action="/techint/global/changes" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="range" value={range}/>
        {asOf?<input type="hidden" name="asOf" value={asOf}/>:null}
        {cursor?<input type="hidden" name="cursor" value={cursor}/>:null}
        <label className="space-y-1 text-xs text-stone-400">Measurement (returned page only)
          <select name="measurement" defaultValue={measurement??""} className="block max-w-full rounded border border-stone-700 bg-stone-900 px-2 py-2 text-sm text-stone-200">
            <option value="">All measurements</option>
            {keys.map(key=><option key={key} value={key}>{key}</option>)}
          </select>
        </label>
        <button type="submit" className="citem-button-ghost">Apply filter</button>
      </form>:null}
      <p className="text-xs text-stone-500">Fact revision IDs are not measurement bucket revision IDs. The fact feed does not expose a complete source input history.</p>
      <ChangeRows feed={feed} measurement={measurement} continuation={Boolean(cursor)}/>
      {asOf&&(cursor||nextCursor)?<nav aria-label="Change feed pages" className="flex flex-wrap gap-2">
        {cursor?<Link href={feedHref(range,asOf,undefined,measurement)} className="citem-button-ghost">First page</Link>:null}
        {nextCursor?<Link href={feedHref(range,asOf,nextCursor,measurement)} className="citem-button-ghost">Next page</Link>:null}
      </nav>:null}
    </section>
  </section>;
}
