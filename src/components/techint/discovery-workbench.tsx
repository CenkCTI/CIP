import Link from "next/link";
import type { NodeCompositionFinding,NodeConvergenceFinding,NodeGeographyMap,NodeNewEntityFinding } from "@/lib/baykush-node/discovery-schema";
import type { GlobalRange } from "@/lib/baykush-node/range";
import { formatUtc } from "./visual-format";
import { discoveryEntityHref } from "./entity-review";
import { GeographyDistribution } from "./geography-distribution";

const findingLabels:Record<string,string>={SOURCE_SYSTEM_OVERLAP:'Source-system overlap',MULTI_ORIGIN_CONVERGENCE:'Multi-origin convergence',CROSS_CLASS_CONVERGENCE:'Cross-class convergence',CONCURRENT_MOVEMENT:'Concurrent technical movement'};
function formatTime(value:string|null|undefined){return value?formatUtc(value):'Unknown time';}
function returnedCount(items:readonly unknown[]|undefined,unavailable:boolean|undefined){return unavailable||!items?'Unknown':items.length.toLocaleString('en-US');}

const discoverySections = [["summary","Summary"],["convergence","Convergence"],["new-entities","New entities"],["composition","Composition"],["top-movers","Top movers"]] as const;
export type DiscoverySection = typeof discoverySections[number][0];
export function parseDiscoverySection(value: unknown): DiscoverySection {
  return discoverySections.find(([key])=>key===value)?.[0]??"summary";
}
export function DiscoveryTabs({range,section}:{range:GlobalRange;section:DiscoverySection}){
  return <nav aria-label="Discovery views" className="flex flex-wrap gap-2 border-b border-stone-800 pb-2">{discoverySections.map(([key,label])=><Link key={key} href={`/techint/global?view=discovery&range=${range}&section=${key}`} aria-current={section===key?"page":undefined} className={section===key?"citem-button":"citem-button-ghost"}>{label}</Link>)}</nav>;
}

export function DiscoveryWorkbench(input:{
  range:GlobalRange;
  section?:Exclude<DiscoverySection,"summary">;
  convergence?:readonly NodeConvergenceFinding[];
  newEntities?:readonly NodeNewEntityFinding[];
  composition?:readonly NodeCompositionFinding[];
  topMovers?:readonly NodeCompositionFinding[];
  geography?:NodeGeographyMap;
  geoClass?:NodeGeographyMap["geoClass"];
  convergenceUnavailable?:boolean;newEntitiesUnavailable?:boolean;compositionUnavailable?:boolean;topMoversUnavailable?:boolean;geographyUnavailable?:boolean;
}){
  const geoClass=input.geoClass??"OBSERVED_INFRASTRUCTURE_LOCATION";
  const geography=input.geography?.geoClass===geoClass&&!input.geographyUnavailable?input.geography:undefined;
  const show=(section:Exclude<DiscoverySection,"summary">)=>!input.section||input.section===section;
  return <section className="space-y-5">
    {!input.section?<><header className="citem-page-header"><div><p className="citem-eyebrow">CİTEM / TechINT / NODE-7</p><h1 className="citem-title">Discovery Workbench</h1><p className="citem-subtitle">Cross-source movement around exact canonical technical subjects. Findings expose overlap, composition and provenance; they do not assert causation, exploitation, attribution or a threat score.</p></div></header>
    <RangeLinks range={input.range} geoClass={geoClass}/>
    <nav aria-label="Discovery review sections" className="card panel-corners space-y-3">
      <div><h2 className="citem-section-title">Review findings</h2><p className="mt-1 text-xs text-stone-500">Counts represent returned rows only, not global totals or unique entities. Categories may overlap. Review source evidence before drawing conclusions.</p></div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <ReviewLink target="convergence" label="Convergence" count={returnedCount(input.convergence,input.convergenceUnavailable)}/>
        <ReviewLink target="new-entities" label="New entities" count={returnedCount(input.newEntities,input.newEntitiesUnavailable)}/>
        <ReviewLink target="composition" label="Composition" count={returnedCount(input.composition,input.compositionUnavailable)}/>
        <ReviewLink target="top-movers" label="Top movers" count={returnedCount(input.topMovers,input.topMoversUnavailable)}/>
        <ReviewLink target="geography" label="Countries" count={returnedCount(geography?.countries,input.geographyUnavailable)}/>
      </div>
    </nav></>:<p className="text-xs text-stone-400">Showing bounded findings for the selected window (requested limit {input.section==="top-movers"?25:50}), not global totals. Correlation is not attribution, exploitation or a threat score. Review source evidence.</p>}
    {show("convergence")&&<section id="convergence" className="card panel-corners scroll-mt-24 space-y-3"><div><p className="citem-eyebrow">Convergence</p><h2 className="citem-section-title">Multi-source movement</h2></div>{(input.convergenceUnavailable||!input.convergence)?<Unavailable text="Convergence unavailable; other discovery surfaces remain independent."/>:input.convergence?.length?<div className="grid gap-3 xl:grid-cols-2">{input.convergence.map(item=><article key={item.id} className="rounded border border-stone-800 p-3"><div className="flex items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-[0.14em] text-amber-300">{findingLabels[item.findingType]??item.findingType}</p><Link className="mt-1 block break-all text-sm font-semibold text-stone-100 hover:text-amber-200" href={discoveryEntityHref(item.entityType,item.entityKey,input.range)}>{item.entityKey}</Link></div><span className="text-xs text-stone-500">{item.entityType}</span></div><div className="mt-3 grid grid-cols-3 gap-2 text-xs text-stone-400"><Metric label="Sources" value={item.sourceDefinitionCount}/><Metric label="Origins" value={item.upstreamOriginCount}/><Metric label="Classes" value={item.sourceClassCount}/></div><p className="mt-3 text-xs text-stone-500">{formatTime(item.windowStart)} → {formatTime(item.windowEnd)} · precision {item.timePrecision}</p></article>)}</div>:<Empty text="No convergence findings published for this range."/>}</section>}

    {(show("new-entities")||show("composition"))&&<section className={input.section?"space-y-3":"grid gap-5 xl:grid-cols-2"}>{show("new-entities")&&<div id="new-entities" className="card panel-corners scroll-mt-24 space-y-3"><div><p className="citem-eyebrow">New entities</p><h2 className="citem-section-title">Effective first seen</h2></div>{(input.newEntitiesUnavailable||!input.newEntities)?<Unavailable text="New-entity discovery unavailable."/>:input.newEntities?.length?<div className="space-y-2">{input.newEntities.map(item=><article className="rounded border border-stone-800 px-3 py-2" key={item.id}><Link className="break-all text-sm font-medium text-stone-200 hover:text-amber-200" href={discoveryEntityHref(item.entityType,item.entityKey,input.range)}>{item.entityKey}</Link><p className="mt-1 text-xs text-stone-500">{item.entityType} · effective {item.effectiveFirstSeenTime?formatTime(item.effectiveFirstSeenTime):item.effectiveFirstSeenDate??'unknown'} · {item.acquisitionBasis??'basis unknown'}</p></article>)}</div>:<Empty text="No current new entities published for this range."/>}</div>}
    {show("composition")&&<div id="composition" className="card panel-corners scroll-mt-24 space-y-3"><div><p className="citem-eyebrow">Composition</p><h2 className="citem-section-title">Positive expansion</h2></div>{(input.compositionUnavailable||!input.composition)?<Unavailable text="Composition discovery unavailable."/>:input.composition?.length?<div className="space-y-2">{input.composition.map(item=><article className="rounded border border-stone-800 px-3 py-2" key={item.id}><Link className="break-all text-sm font-medium text-stone-200 hover:text-amber-200" href={discoveryEntityHref(item.entityType,item.entityKey,input.range)}>{item.entityKey}</Link><p className="mt-1 text-xs text-stone-500">+{item.newUpstreamOriginCount} origins · +{item.newSourceClassCount} classes · +{item.newSourceDefinitionCount} source systems</p><p className="mt-1 text-xs text-stone-600">Absence is not interpreted as removal.</p></article>)}</div>:<Empty text="No positive composition expansion published for this range."/>}</div>}</section>}

    {show("top-movers")&&<section id="top-movers" className="card panel-corners scroll-mt-24 space-y-3"><div><p className="citem-eyebrow">Top movers</p><h2 className="citem-section-title">Explainable composition movement</h2><p className="mt-1 text-xs text-stone-500">Ordered by new upstream origins, source classes and source systems — not severity or risk.</p></div>{(input.topMoversUnavailable||!input.topMovers)?<Unavailable text="Top movers unavailable; this is not no movement."/>:input.topMovers?.length?<div className="grid gap-3 lg:grid-cols-3">{input.topMovers.map(item=><article key={item.id} className="rounded border border-stone-800 p-3"><Link href={discoveryEntityHref(item.entityType,item.entityKey,input.range)} className="break-all text-sm font-semibold text-stone-100 hover:text-amber-200">{item.entityKey}</Link><p className="mt-2 text-xs text-stone-500">+{item.newUpstreamOriginCount} origins · +{item.newSourceClassCount} classes · +{item.newSourceDefinitionCount} sources</p></article>)}</div>:<Empty text="No movers published for this range."/>}</section>}

    {!input.section&&<section id="geography" className="card panel-corners scroll-mt-24 space-y-3">
      <div><p className="citem-eyebrow">Geography</p><h2 className="citem-section-title">{geographyLabels[geoClass]}</h2><p className="mt-1 text-xs text-stone-500">{geographyBoundaries[geoClass]} Country counts describe returned assertions, not attacker origin or attack totals. Current snapshots must not be interpreted as historic locations.</p></div>
      <nav aria-label="Geographic assertion class" className="flex flex-wrap gap-2">
        {(Object.keys(geographyLabels) as NodeGeographyMap["geoClass"][]).map(value=><Link key={value} href={discoveryRangeHref(input.range,value)+"#geography"} aria-current={value===geoClass?"page":undefined} className={value===geoClass?"citem-button":"citem-button-ghost"}>{geographyLabels[value]}</Link>)}
      </nav>
      {!geography?<Unavailable text="Geography unavailable for the selected assertion class; convergence and other discovery surfaces remain usable."/>:<GeographyDistribution countries={geography.countries}/>} 
    </section>}
  </section>;
}
function ReviewLink({target,label,count}:{target:string;label:string;count:string}){return <a href={`#${target}`} className="rounded border border-stone-800 p-3 hover:border-amber-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"><p className="text-xs text-stone-400">{label}</p><p className="mt-1 text-lg font-semibold text-stone-100">{count}</p></a>}
function Metric({label,value}:{label:string;value:number}){return <div className="rounded bg-black/20 px-2 py-2"><p className="text-[10px] uppercase tracking-[0.12em] text-stone-600">{label}</p><p className="mt-1 text-sm text-stone-200">{value}</p></div>}
function Empty({text}:{text:string}){return <p className="text-sm text-stone-500">{text}</p>}
function Unavailable({text}:{text:string}){return <p role="status" className="rounded border border-amber-900/60 px-3 py-2 text-sm text-amber-200">DEGRADED · UNKNOWN · {text} Missing Node data is not zero activity.</p>}
const geographyLabels:Record<NodeGeographyMap["geoClass"],string>={
  OBSERVED_INFRASTRUCTURE_LOCATION:"Observed infrastructure",
  REPORTED_TARGET:"Reported targets",
  REPORTED_ACTIVITY:"Reported activity",
};
const geographyBoundaries:Record<NodeGeographyMap["geoClass"],string>={
  OBSERVED_INFRASTRUCTURE_LOCATION:"Location of observed technical infrastructure is not the location of its operator.",
  REPORTED_TARGET:"Source-reported target geography is not proof of compromise.",
  REPORTED_ACTIVITY:"Source-reported activity geography is not proof of actor presence.",
};
function discoveryRangeHref(range:GlobalRange,geoClass:NodeGeographyMap["geoClass"]){
  return `/techint/discovery?range=${range}${geoClass==="OBSERVED_INFRASTRUCTURE_LOCATION"?"":`&geoClass=${geoClass}`}`;
}
function RangeLinks({range,geoClass}:{range:GlobalRange;geoClass:NodeGeographyMap["geoClass"]}){return <nav className="flex gap-2" aria-label="Discovery history range">{(['24h','7d','30d'] as const).map(value=><Link key={value} href={discoveryRangeHref(value,geoClass)} aria-current={value===range?"page":undefined} className={value===range?'citem-button':'citem-button-ghost'}>{value.toUpperCase()}</Link>)}</nav>}
