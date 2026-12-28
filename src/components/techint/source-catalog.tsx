import type { z } from "zod";
import type { sourceSchema } from "@/lib/baykush-node/schemas";
import type { NodeSourceStatusView } from "./node-global-view";
import { formatUtc } from "./visual-format";

export type SourceDefinition = z.infer<typeof sourceSchema>;

export function SourceCatalog({definitions=[],statuses,registryUnavailable,statusUnavailable,statusGeneratedAt}:{
  definitions?: readonly SourceDefinition[];
  statuses: readonly NodeSourceStatusView[];
  registryUnavailable?: boolean;
  statusUnavailable?: boolean;
  statusGeneratedAt?: string;
}) {
  const availableDefinitions=registryUnavailable?[]:definitions;
  const keys=Array.from(new Set([...availableDefinitions.map(s=>s.sourceKey),...(statusUnavailable?[]:statuses).map(s=>s.sourceKey)])).sort();
  const availableStatuses=statusUnavailable?[]:statuses;
  const counts=(field:"operationalHealth"|"freshness"|"coverage"|"dataAvailability"|"historicalBackfillStatus")=>Array.from(new Set(availableStatuses.map(s=>s[field]??"UNKNOWN"))).sort().map(value=>({value,count:availableStatuses.filter(s=>(s[field]??"UNKNOWN")===value).length}));
  return <section id="sources" className="min-w-0 space-y-3 scroll-mt-24">
    <h2 className="citem-section-title">Sources & collection status</h2>
    <p className="text-xs text-stone-400">Source definitions describe what is collected; operational status describes collection, not source credibility or threat activity.</p>
    {registryUnavailable && <p role="status" className="text-sm text-amber-200">Source registry unavailable; definitions unknown.</p>}
    {statusUnavailable && <p role="status" className="text-sm text-amber-200">Source status unavailable; collection health unknown.</p>}
    {!keys.length && <p role="status" className="text-sm text-stone-400">No source records returned. Source health is unknown.</p>}
    <section aria-label="Collection health summary" className="card panel-corners space-y-2">
      <p className="text-xs text-stone-400">Status snapshot: {!statusUnavailable&&statusGeneratedAt?formatUtc(statusGeneratedAt):"Unknown time"}</p>
      <p className="text-xs text-stone-400">Counts describe returned status rows only; missing status is unknown. Freshness is reported by Node, not inferred from collection age.</p>
      {availableStatuses.length>0?<div className="grid gap-3 sm:grid-cols-2">{(["operationalHealth","freshness"] as const).map(field=><div key={field}><h3 className="text-sm font-medium">{field==="operationalHealth"?"Operational health":"Freshness"}</h3><dl className="text-xs text-stone-400">{counts(field).map(row=><div key={row.value} className="flex justify-between gap-2"><dt>{row.value}</dt><dd>{row.count}</dd></div>)}</dl></div>)}</div>:<p className="text-sm text-stone-400">Collection status unknown.</p>}
    </section>
    <section aria-label="Coverage and reliability" className="card panel-corners space-y-3">
      <h3 className="text-sm font-semibold">Coverage & reliability</h3>
      <p className="text-xs text-stone-400">Collection coverage, data availability and historical recovery are independent Node-reported states. Missing observations are not evidence of zero activity. These counts are not global coverage percentages or analytical confidence scores.</p>
      <p className="text-xs text-stone-400">Returned source identities: {keys.length} · Without returned definition: {keys.filter(key=>!availableDefinitions.some(s=>s.sourceKey===key)).length} · Without returned status: {keys.filter(key=>!availableStatuses.some(s=>s.sourceKey===key)).length}</p>
      {availableStatuses.length?<div className="grid gap-3 sm:grid-cols-3">{([["coverage","Coverage"],["dataAvailability","Data availability"],["historicalBackfillStatus","Historical backfill"]] as const).map(([field,label])=><div key={field}><h4 className="text-sm font-medium">{label}</h4><dl className="text-xs text-stone-400">{counts(field).map(row=><div key={row.value} className="flex justify-between gap-2"><dt className="break-all">{row.value}</dt><dd>{row.count}</dd></div>)}</dl></div>)}</div>:<p className="text-sm text-stone-400">Coverage and recovery unknown.</p>}
    </section>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {keys.map(key=>{
        const definition=availableDefinitions.find(s=>s.sourceKey===key);
        const status=statusUnavailable?undefined:statuses.find(s=>s.sourceKey===key);
        return <article key={key} className="card panel-corners min-w-0 space-y-2 break-words">
          <h3 className="text-base font-semibold text-stone-200">{definition?.displayName??status?.displayName??key}</h3>
          <p className="text-xs text-stone-500 break-all">{key}</p>
          {definition?<dl className="space-y-1 text-xs text-stone-400">
            <div><dt className="font-medium">Source class</dt><dd>{definition.sourceClass}</dd></div>
            <div><dt className="font-medium">Observation basis</dt><dd>{definition.observationBasis}</dd></div>
            <div><dt className="font-medium">Collection mode</dt><dd>{definition.collectionMode}</dd></div>
            <div><dt className="font-medium">Represents</dt><dd>{definition.represents}</dd></div>
            <div><dt className="font-medium">Does not represent</dt><dd>{definition.doesNotRepresent}</dd></div>
            <div><dt className="font-medium">Semantic version</dt><dd>{definition.semanticVersion}</dd></div>
            <div><dt className="font-medium">Recovery strategy</dt><dd>{definition.recoveryStrategy}</dd></div>
          </dl>:<p className="text-xs text-stone-400">Source definition not returned.</p>}
          {!status?<p className="text-xs text-amber-200">No current status returned for this source.</p>:null}
          <dl className="border-t border-stone-800 pt-2 space-y-1 text-xs text-stone-400">
            <div><dt>Operational health</dt><dd>{status?.operationalHealth??"UNKNOWN"}</dd></div>
            <div><dt>Last attempt</dt><dd>{status?.lastAttemptAt?formatUtc(status.lastAttemptAt):"Unknown time"}</dd></div>
            <div><dt>Last success</dt><dd>{status?.lastSuccessfulCollectionAt?formatUtc(status.lastSuccessfulCollectionAt):"Unknown time"}</dd></div>
            <div><dt>Freshness</dt><dd>{status?.freshness??"UNKNOWN"}</dd></div>
            <div><dt>Coverage</dt><dd>{status?.coverage??"UNKNOWN"}</dd></div>
            <div><dt>Availability</dt><dd>{status?.dataAvailability??"UNKNOWN"}</dd></div>
            <div><dt>Historical backfill</dt><dd>{status?.historicalBackfillStatus??"UNKNOWN"}</dd></div>
          </dl>
        </article>;
      })}
    </div>
  </section>;
}
