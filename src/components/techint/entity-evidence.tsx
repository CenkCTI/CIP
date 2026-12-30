import type { z } from "zod";
import type { relatedRecordsResponseSchema, lineageResponseSchema, entityGeographySchema } from "@/lib/baykush-node/discovery-schema";
import { formatUtc } from "./visual-format";

type Related = z.infer<typeof relatedRecordsResponseSchema>;
type Lineage = z.infer<typeof lineageResponseSchema>;
type Geography = z.infer<typeof entityGeographySchema>;

function Unknown({label}:{label:string}){
  return <p role="status" className="rounded border border-amber-900/60 px-3 py-2 text-sm text-amber-200">DEGRADED · UNKNOWN · {label} unavailable. Missing Node data is not zero activity.</p>;
}

export function EntityRelatedEvidence({data}:{data?:Related}){
  const records=data?.records;
  return <section className="card panel-corners space-y-3">
    <div><p className="citem-eyebrow">Related records</p><h2 className="citem-section-title">Exact canonical overlap</h2><p className="mt-1 text-xs text-stone-500">Shared canonical identity is a correlation basis, not independent confirmation.</p></div>
    {!records?<Unknown label="Related records"/>:<>
      <dl className="grid gap-2 sm:grid-cols-3">
        <Count label="Returned records" value={records.length}/>
        <Count label="Distinct source systems" value={new Set(records.map(record=>record.sourceKey)).size}/>
        <Count label="Distinct upstream origins" value={new Set(records.map(record=>record.upstreamOriginKey)).size}/>
      </dl>
      <p className="text-xs text-stone-500">Counts refer to this returned page only, not global totals or independent confirmation.</p>
      {data?.nextCursor!==null&&data?.nextCursor!==undefined?<p role="status" className="text-xs text-amber-300">Node returned a continuation cursor; additional records may be available.</p>:null}
      {records.length?<div className="space-y-2">{records.map(record=><article key={record.id} className="rounded border border-stone-800 px-3 py-2">
        <p className="break-all text-sm font-medium text-stone-200">{record.sourceKey} · {record.recordKind}</p>
        <dl className="mt-2 grid gap-1 text-xs text-stone-400 sm:grid-cols-2">
          <div><dt className="text-stone-500">Source record</dt><dd className="break-all">{record.sourceRecordId}</dd></div>
          <div><dt className="text-stone-500">Canonical record key</dt><dd className="break-all">{record.canonicalKey}</dd></div>
          <div><dt className="text-stone-500">Source class</dt><dd>{record.sourceClass}</dd></div>
          <div><dt className="text-stone-500">Upstream origin</dt><dd className="break-all">{record.upstreamOriginKey}</dd></div>
        </dl>
      </article>)}</div>:<p className="text-sm text-stone-500">No exact canonical related records returned.</p>}
    </>}
  </section>;
}
function Count({label,value}:{label:string;value:number}){
  return <div className="rounded border border-stone-800 p-3"><dt className="text-xs text-stone-500">{label}</dt><dd className="mt-1 text-lg text-stone-100">{value}</dd></div>;
}

export function EntityLineageEvidence({data}:{data?:Lineage}){
  return <div className="card panel-corners space-y-3">
    <div><p className="citem-eyebrow">Lineage</p><h2 className="citem-section-title">Bounded evidence graph</h2><p className="mt-1 text-xs text-stone-500">Displays relationships returned by Node without inferring new links.</p></div>
    {!data?<Unknown label="Lineage"/>:<>
      <p className="text-sm text-stone-400">{data.nodes.length} returned nodes · {data.edges.length} returned edges</p>
      {data.truncated?<p role="status" className="text-xs text-amber-300">Bounded result truncated; absence of a link is not evidence that no relationship exists.</p>:null}
      <h3 className="text-sm font-medium text-stone-200">Nodes</h3>
      {data.nodes.length?<ul className="max-h-80 space-y-1 overflow-auto">{data.nodes.map(node=><li key={node.id} className="rounded border border-stone-800 p-2 text-xs"><span className="text-amber-300">{node.type}</span><span className="ml-2 break-all text-stone-400">{node.id}</span></li>)}</ul>:<p className="text-sm text-stone-500">No nodes returned.</p>}
      <h3 className="text-sm font-medium text-stone-200">Relationships</h3>
      {data.edges.length?<ul className="max-h-80 space-y-2 overflow-auto">{data.edges.map((edge,index)=><li key={index} className="rounded border border-stone-800 p-2 text-xs">
        <p className="break-all text-stone-400">{edge.from}</p><p className="my-1 break-all text-amber-300">→ {edge.relation} →</p><p className="break-all text-stone-400">{edge.to}</p>
      </li>)}</ul>:<p className="text-sm text-stone-500">No relationships returned.</p>}
    </>}
  </div>;
}

export function EntityGeographyEvidence({data}:{data?:Geography}){
  const historical=data?.filter(item=>item.temporalPolicy==="HISTORICAL")??[];
  const snapshots=data?.filter(item=>item.temporalPolicy==="CURRENT_SNAPSHOT_ONLY")??[];
  return <div className="card panel-corners space-y-3">
    <div><p className="citem-eyebrow">Geography</p><h2 className="citem-section-title">Explicit assertions</h2><p className="mt-1 text-xs text-stone-500">Infrastructure location is not attacker origin. Current snapshots are not historical claims.</p></div>
    {!data?<Unknown label="Geography"/>:data.length?<div className="space-y-4">
      <p className="text-xs text-stone-400">{data.length} returned assertions · {historical.length} historical · {snapshots.length} current snapshots. Counts are returned assertions, not unique locations.{data.length>=50?" The response reached its 50-row bound; more assertions may exist.":""}</p>
      {historical.length>0?<GeographyAssertionGroup title="Historical assertions" items={historical}/>:null}
      {snapshots.length>0?<GeographyAssertionGroup title="Current snapshots only" items={snapshots}/>:null}
    </div>:<p className="text-sm text-stone-500">No geographic assertions available.</p>}
  </div>;
}

function GeographyAssertionGroup({title,items}:{title:string;items:Geography}){
  return <section className="space-y-2" aria-label={title}>
    <h3 className="text-sm font-medium text-stone-200">{title}</h3>
    {items.map(item=><article key={item.id} className="rounded border border-stone-800 px-3 py-2">
      <p className="text-xs uppercase tracking-[0.12em] text-amber-300">{item.geoClass}</p>
      <p className="mt-1 text-sm text-stone-200">{item.countryName??item.countryCode??"Unknown location"} · {item.locationPrecision}</p>
      <p className="mt-1 text-xs text-stone-500">Country code: {item.countryCode??"Unknown"} · Continent: {item.continentName??item.continentCode??"Unknown"}</p>
      <p className="mt-1 break-all text-xs text-stone-400">Basis: {item.basisType} · {item.basisSourceKey} · upstream {item.upstreamOriginKey}</p>
      <p className="mt-1 text-xs text-stone-400">Observed: {item.timePrecision==="DATE"?(item.observedDate??"Unknown date"):(item.observedTime?formatUtc(item.observedTime):"Unknown time")} · {item.timePrecision}</p>
      <p className="mt-1 text-xs text-stone-400">Assertion recorded: {formatUtc(item.createdAt)}</p>
      <p className="mt-1 text-xs text-stone-500">{item.temporalPolicy} · quality {item.qualityClass}</p>
      <p className="mt-1 break-all text-xs text-stone-500">Policy revision: {item.policyRevisionId}</p>
      <p className="mt-1 break-all text-xs text-stone-500">Assertion ID: {item.id}</p>
    </article>)}
  </section>;
}
