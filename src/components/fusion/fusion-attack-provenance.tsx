import Link from "next/link";
import type { FusionAttackProvenance } from "@/lib/fusion/types";

const text=(value:unknown)=>typeof value==="string"?value:"";
const bool=(value:unknown)=>value===true;
const contextLabel=(value:string|null)=>value?value.replaceAll("_"," "):"Legacy mapping · context unavailable";

export function FusionAttackProvenance({projectId,recordType,data}:{projectId:string;recordType:string;data:FusionAttackProvenance}){
 if(recordType!=="ANNOTATION"&&recordType!=="MITRE")return null;
 if(!data.ready)return <section className="rounded border border-amber-900/60 bg-amber-950/10 p-4 text-sm text-amber-200">
  ATT&amp;CK mapping provenance is unavailable until PREVIEW-4B migration 094 is installed. Existing Fusion data remains readable.
 </section>;
 const official=data.techniqueOfficial??data.mappings.find(mapping=>mapping.official)?.official??null;
 return <section className="space-y-4 rounded border border-stone-800 bg-[#14191d] p-4">
  <div><h3 className="font-semibold text-amber-200">Behavioral enrichment</h3>
   <p className="mt-1 text-xs leading-5 text-stone-500">Taxonomy mappings preserve what reporting says and why it was mapped. They are not confirmed attacks, behavioral assessments, corroboration or attribution.</p></div>
  {official&&<div className="rounded border border-stone-700/70 bg-black/10 p-3">
   <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-amber-300">{official.attackId}</span><strong className="text-stone-200">{official.name}</strong>
    <span className="rounded border border-stone-700 px-1.5 py-0.5 text-[10px] text-stone-400">Catalog {official.releaseVersion} · object {official.sourceVersion}</span></div>
   <p className="mt-2 line-clamp-5 text-xs leading-5 text-stone-400">{official.description}</p>
   <p className="mt-2 text-xs text-stone-500">Tactics: {official.tactics.join(" · ")||"Unavailable"} · Platforms: {official.platforms.join(", ")||"Unavailable"}</p>
   {official.parentAttackId&&<p className="mt-1 text-xs text-stone-500">Parent technique: {official.parentAttackId}</p>}
   <a className="mt-2 inline-block text-xs text-amber-300 underline" href={official.officialUrl} target="_blank" rel="noreferrer">Official ATT&amp;CK definition ↗</a>
  </div>}
  {!data.catalogAvailable&&<p className="rounded border border-amber-900/60 p-2 text-xs text-amber-200">Installed catalog is unavailable. Historical Investigation records and provenance are preserved without claiming current validation.</p>}
  <div className="flex flex-wrap gap-2 text-xs text-stone-400"><span>{data.mappingCount} annotation mappings</span><span>·</span><span>{data.distinctSourceCount} distinct source identities</span></div>
  <p className="text-[11px] text-stone-600">Counts are descriptive only. Multiple passages or source identities do not establish independence or corroboration.</p>
  {data.assessmentReady===false&&<p className="rounded border border-amber-900/60 p-2 text-xs text-amber-200">Behavioral assessment context requires migration 096. Taxonomy mappings remain readable.</p>}
  {Boolean(data.behaviorAssessments?.length)&&<div><h4 className="text-xs font-semibold uppercase tracking-wide text-stone-400">Current behavioral assessments</h4>
   <div className="mt-2 space-y-2">{data.behaviorAssessments?.map(assessment=><div key={assessment.assessmentId} className="rounded border border-stone-700/70 p-2 text-xs"><strong className="text-amber-200">{assessment.status.replaceAll("_"," ")}</strong> · Revision {assessment.revision} · {assessment.context}
    {assessment.reviewRequired&&<span className="ml-2 text-amber-300">Review required</span>}<br/><Link className="text-amber-300 underline" href={`/projects/${projectId}/analysis?materialType=BEHAVIOR_ASSESSMENT&materialId=${assessment.assessmentId}`}>Use this exact assessment dependency in analysis</Link></div>)}</div>
   <p className="mt-2 text-[11px] text-stone-600">Assessment state is analytical interpretation. It is separate from the source mapping and ATT&amp;CK taxonomy.</p></div>}
  {data.mappings.length?<div className="space-y-3">{data.mappings.map(mapping=>{
   const quality=mapping.quality??{};
   return <article key={mapping.outputId} className="rounded border border-stone-700/70 p-3 text-xs">
    <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-amber-300">{mapping.attackId}</span><span className="text-stone-200">{mapping.investigationTechniqueName}</span>
     <span className="rounded border border-stone-700 px-1.5 py-0.5 text-[10px] uppercase text-stone-400">{contextLabel(mapping.mappingContext)}</span></div>
    <blockquote className="mt-2 border-l-2 border-stone-700 pl-3 leading-5 text-stone-400">{mapping.sourceWording||"Original wording unavailable"}</blockquote>
    <p className="mt-2 leading-5 text-stone-300"><span className="text-stone-600">Mapping rationale · </span>{mapping.mappingRationale||"Legacy mapping has no saved rationale."}</p>
    <div className="mt-2 grid gap-1 text-stone-500 sm:grid-cols-2">
     <p>Origin: {mapping.mappingOrigin} · {mapping.outputAction}</p><p>Catalog: {mapping.catalogRelease??"Legacy unpinned"}</p>
     <p>Source reliability: {text(quality.source_reliability)||"Not evaluated"}{bool(quality.source_reliability_stale)?" · Review required":""}</p>
     <p>Information credibility: {text(quality.credibility)||"Not evaluated"}{bool(quality.stale)?" · Review required":""}</p>
    </div>
    <Link className="mt-2 inline-block text-amber-300 underline" href={`/projects/${projectId}/sources/${mapping.sourceId}?annotation=${mapping.annotationId}`}>Original annotation · {mapping.sourceTitle}{mapping.page?` · page ${mapping.page}`:""}</Link>
   </article>;
  })}</div>:<p className="text-xs text-stone-500">No source annotation mapping is recorded. This is not evidence that the behavior was absent.</p>}
  {data.truncated&&<p className="text-xs text-amber-300">Showing the first 100 provenance mappings.</p>}
  {recordType==="MITRE"&&<div><h4 className="text-xs font-semibold uppercase tracking-wide text-stone-400">Explicit entity associations</h4>
   {data.associatedEntities.length?<div className="mt-2 flex flex-wrap gap-2">{data.associatedEntities.map(entity=>{
    const route=entity.type==="ACTOR"?"actors":entity.type==="CAMPAIGN"?"campaigns":"malware";
    return <Link key={`${entity.type}:${entity.id}`} className="rounded border border-stone-700 px-2 py-1 text-xs text-amber-300" href={`/projects/${projectId}/${route}/${entity.id}`}>{entity.type} · {entity.label}</Link>;
   })}</div>:<p className="mt-2 text-xs text-stone-500">No explicit actor, campaign or malware relationship is recorded.</p>}
   <p className="mt-2 text-[11px] text-stone-600">An association is contextual data. It does not prove usage in this Investigation or support attribution by itself.</p>
  </div>}
 </section>;
}
