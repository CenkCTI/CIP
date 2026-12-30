import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getNodeProvenance } from "@/lib/baykush-node/queries";
import { formatUtc } from "@/components/techint/visual-format";

function metadata(value:unknown):Record<string,unknown>{
  return value!==null&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
}
function field(value:unknown){return typeof value==="string"&&value.length>0?value:typeof value==="number"&&Number.isFinite(value)?String(value):undefined;}
function timestamp(value:unknown){return typeof value==="string"?formatUtc(value):"Unknown time";}
function eventLabel(row:Record<string,unknown>){
  if(typeof row.event_time==="string"&&row.event_time){
    if(/^\d{4}-\d{2}-\d{2}$/.test(row.event_time))return row.event_time+" · date only";
    const time=formatUtc(row.event_time);
    if(time!=="Unknown time")return time;
  }
  return typeof row.event_date==="string"?row.event_date+" · date only":"Unknown event time";
}

function InputRow({input}:{input:unknown}){
  const row=metadata(input);
  const fields=[
    ["Fact revision ID",field(row.id)],["Fact key",field(row.fact_key)],
    ["Fact revision number",field(row.revision_number)],["Fact state",field(row.fact_state)],
    ["Entity",field(row.entity_key)],["Entity type",field(row.entity_type)],
    ["Input role",field(row.input_role)],["Raw record ID",field(row.raw_record_id)],
    ["Canonical record ID",field(row.canonical_record_id)],["Collection run ID",field(row.collection_run_id)],
    ["Entity history revision ID",field(row.entity_history_revision_id)],["Input fingerprint",field(row.input_fingerprint)],
  ].filter((entry):entry is [string,string]=>typeof entry[1]==="string");
  return <article className="rounded border border-stone-800 p-3 text-xs text-stone-400">
    {fields.length?<dl className="grid gap-2 sm:grid-cols-2">{fields.map(([label,value])=><div key={label}><dt className="text-stone-500">{label}</dt><dd className="break-all">{value}</dd></div>)}</dl>:<p>No recognized input reference metadata returned.</p>}
    <p className="mt-2">Event: {eventLabel(row)}</p>
    <p className="mt-1">Fact recorded: {timestamp(row.created_at)}</p>
  </article>;
}

export default async function Page({params,searchParams}:{params:Promise<{revisionId:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  await requireUser();
  const [{revisionId},query]=await Promise.all([params,searchParams]);
  const response=await getNodeProvenance(revisionId).catch(()=>null);
  if(!response||response.data.revision.id.toLowerCase()!==revisionId.toLowerCase())return <div role="status" className="card text-amber-200">DEGRADED · provenance UNKNOWN. The requested revision could not be verified; provenance has not been interpreted as absent. <Link href="/techint/global" className="underline">Back to global view</Link></div>;
  const data=response.data;
  const revision=metadata(data.revision);
  const meta=metadata(response.meta);
  const contextMatches=!query.measurementKey||query.measurementKey===data.measurement.key;
  return <section className="space-y-5">
    <header className="citem-page-header"><div><p className="citem-eyebrow">BAYKUSH Intelligence Node / bounded provenance</p><h1 className="citem-title">Measurement bucket provenance</h1><p className="citem-subtitle">Canonical provenance metadata only; complete provider payloads are not redistributed.</p></div><Link href="/techint/global" className="citem-button-ghost">Back to global view</Link></header>
    <article className="card panel-corners space-y-2 break-words text-sm text-stone-400">
      <h2 className="citem-section-title">Node revision</h2>
      <p>Measurement: {data.measurement.key}</p>
      <p>Revision: {data.revision.revisionNumber} ({data.revision.id})</p>
      <p>Contract/calculation: {data.measurement.contractVersion} / {data.measurement.calculationVersion}</p>
      <p>Unit: {data.measurement.unit} · Time axis: {data.measurement.timeAxis}</p>
      <p>Represents: {data.measurement.represents}</p>
      <p>Does not represent: {data.measurement.doesNotRepresent}</p>
      <p>Calculated: {timestamp(revision.calculatedAt)}</p>
      <p>Knowledge boundary: {timestamp(meta.knowledgeBoundary)}</p>
      <p>Input fingerprint: {field(revision.inputFingerprint)??"Not supplied"}</p>
      <p>Coverage input fingerprint: {field(revision.coverageInputFingerprint)??"Not supplied"}</p>
    </article>
    {contextMatches?<section className="card panel-corners space-y-2 text-sm text-stone-400"><h2 className="citem-section-title">Navigation context</h2><p className="text-xs text-stone-500">Bucket, value and coverage below come from the referring view, not verified by this provenance response.</p><p>Bucket: {query.bucketStart??"—"} → {query.bucketEnd??"—"}</p><p>Value: {query.value===''||query.value===undefined?"Unavailable / gap":query.value}</p><p>Coverage: {query.coverage??"UNKNOWN"} · availability: {query.availability??"UNKNOWN"}</p></section>:<p role="status" className="text-sm text-amber-200">Referring measurement does not match the Node revision; navigation context omitted.</p>}
    <section className="card panel-corners space-y-3">
      <h2 className="citem-section-title">Bounded provenance inputs</h2>
      <p className="text-xs text-stone-500">{data.inputs.length} returned input rows (up to 100). Rows can share a fact revision; this is not a unique-fact total or complete revision history.{data.inputs.length===100?" The response reached its limit.":""}</p>
      {data.inputs.length?<div className="space-y-2">{data.inputs.map((input,index)=><InputRow key={index} input={input}/>)}</div>:<p className="text-sm text-stone-500">No input references returned for this revision.</p>}
    </section>
  </section>;
}
