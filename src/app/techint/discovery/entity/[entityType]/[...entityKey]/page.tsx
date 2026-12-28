import { EntityReviewHeader } from "@/components/techint/entity-review";
import { EntityRelatedEvidence, EntityLineageEvidence, EntityGeographyEvidence } from "@/components/techint/entity-evidence";
import { formatUtc } from "@/components/techint/visual-format";
import { globalRangeSchema } from "@/lib/baykush-node/range";
import { getNodeEntityGeography,getNodeEntityLineage,getNodeInfrastructureContext,getNodeRelatedRecords } from "@/lib/baykush-node/queries";
import { requireUser } from "@/lib/auth";

export default async function Page({params,searchParams}:{params:Promise<{entityType:string;entityKey:string[]}>;searchParams:Promise<{range?:string}>}){
  await requireUser();
  const resolved=await params;
  const range=globalRangeSchema.catch("24h").parse((await searchParams).range);
  const entityType=resolved.entityType;
  const entityKey=resolved.entityKey.join('/');
  const [related,lineage,geography,infrastructure]=await Promise.allSettled([
    getNodeRelatedRecords(entityType,entityKey),getNodeEntityLineage(entityType,entityKey),getNodeEntityGeography(entityType,entityKey),
    entityType==='IP'?getNodeInfrastructureContext(entityType,entityKey):Promise.resolve(null),
  ]);
  return <section className="space-y-5">
    <EntityReviewHeader entityType={entityType} entityKey={entityKey} range={range}/>
    <EntityRelatedEvidence data={related.status==="fulfilled"?related.value.data:undefined}/>
    <section className="grid gap-5 xl:grid-cols-2">
      <EntityGeographyEvidence data={geography.status==="fulfilled"?geography.value.data:undefined}/>
      <EntityLineageEvidence data={lineage.status==="fulfilled"?lineage.value.data:undefined}/>
    </section>
    {entityType==='IP'?<section className="card panel-corners space-y-3"><div><p className="citem-eyebrow">Internet Infrastructure</p><h2 className="citem-section-title">RIPE routing context · last hour</h2><p className="mt-1 text-xs text-stone-500">Announcement is not attack. Withdrawal is not an outage verdict. No hijack inference is made.</p></div>{infrastructure.status==='rejected'||!infrastructure.value?<Unavailable text="Routing context unavailable."/>:infrastructure.value.data.length?<div className="space-y-2"><p className="text-xs text-stone-500">Showing {Math.min(50,infrastructure.value.data.length)} of {infrastructure.value.data.length} returned rows (not a global total).</p>{infrastructure.value.data.slice(0,50).map((item,index)=><article key={`${item.bucketStart}:${item.coveringPrefix}:${index}`} className="rounded border border-stone-800 px-3 py-2"><p className="text-sm text-stone-200">{item.coveringPrefix} · {item.activityTypes.join(' + ')}</p><p className="mt-1 text-xs text-stone-500">{formatUtc(item.bucketStart)} → {formatUtc(item.bucketEnd)} · coverage {item.coverageStatus} · availability {item.dataAvailability}</p><p className="mt-1 text-xs text-stone-600">live {item.liveCollectionCoverage} · acquisition {item.acquisitionBasis}</p></article>)}</div>:<Empty text="No matching RIPE routing context returned for the last hour."/>}</section>:null}
  </section>;
}
function Empty({text}:{text:string}){return <p className="text-sm text-stone-500">{text}</p>}
function Unavailable({text}:{text:string}){return <p role="status" className="rounded border border-amber-900/60 px-3 py-2 text-sm text-amber-200">DEGRADED · UNKNOWN · {text} Missing Node data is not zero activity.</p>}
