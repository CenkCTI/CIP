"use client";
import { useCallback,useEffect,useState } from "react";
import Link from "next/link";
import type { BehaviorAssessmentReview } from "@/lib/attack/assessments/schema";

type Reference={id:string;sourceId:string;sourceTitle:string;page:number|null;wording:string};
type Response={ready:boolean;current:BehaviorAssessmentReview|null;history:BehaviorAssessmentReview[];historyTruncated?:boolean;references:Reference[]};
const labels:Record<string,string>={SUSPECTED:"Suspected",ASSESSED_OBSERVED:"Assessed observed",INCONCLUSIVE:"Inconclusive",ASSESSED_NOT_OBSERVED:"Assessed not observed"};

export function BehavioralAssessmentPanel({projectId,techniqueId}:{projectId:string;techniqueId:string}){
 const [data,setData]=useState<Response|null>(null),[error,setError]=useState(""),[saving,setSaving]=useState(false);
 const load=useCallback(async()=>{const response=await fetch(`/api/projects/${projectId}/behavior-assessments?technique=${techniqueId}`,{cache:"no-store"});
  const body=await response.json();if(!response.ok)throw new Error(body.error??"Assessment unavailable");setData(body);},[projectId,techniqueId]);
 useEffect(()=>{
  // The selected inspector owns this request; the callback updates only after the asynchronous response.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  void load().catch(e=>setError(String(e.message??e)));
 },[load]);
 if(error)return <p role="alert" className="rounded border border-red-900 p-3 text-xs text-red-300">{error}</p>;
 if(!data)return <p className="text-xs text-stone-500">Loading behavioral assessment…</p>;
 if(!data.ready)return <p className="rounded border border-amber-900 p-3 text-xs text-amber-200">Behavioral assessments require migration 096. Existing ATT&amp;CK records remain readable; new assessment writes are disabled.</p>;
 const current=data.current;
 async function save(form:FormData){
  setSaving(true);setError("");
  const support=data!.references.filter(r=>form.get(`role:${r.id}`)==="SUPPORTING").map(r=>r.id);
  const contradict=data!.references.filter(r=>form.get(`role:${r.id}`)==="CONTRADICTING").map(r=>r.id);
  const payload={techniqueId,assessmentId:current?.assessment_id??null,expectedReviewId:current?.id??null,requestId:crypto.randomUUID(),
   status:String(form.get("status")),context:String(form.get("context")),observationStart:String(form.get("observationStart"))||null,
   observationEnd:String(form.get("observationEnd"))||null,rationale:String(form.get("rationale")),supportingAnnotationIds:support,
   contradictingAnnotationIds:contradict,limitations:String(form.get("limitations")),coverageContext:String(form.get("coverageContext")),
   alternativeInterpretations:String(form.get("alternativeInterpretations"))};
  const response=await fetch(`/api/projects/${projectId}/behavior-assessments`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const body=await response.json();if(!response.ok){setSaving(false);setError(body.error??"Assessment could not be saved");return;}
  await load();setSaving(false);
 }
 return <section className="space-y-3">
  <div className="rounded border border-stone-700 bg-black/10 p-3 text-xs">
   <div className="flex flex-wrap items-center gap-2"><strong className="text-stone-200">{current?labels[current.assessment_status]:"Not assessed"}</strong>
    {current&&<span className="text-stone-500">Revision {current.revision} · Investigation scope</span>}
    {current?.review_required&&<span className="rounded border border-amber-800 px-2 py-0.5 text-amber-300">Review required</span>}</div>
   <p className="mt-2 text-stone-500">Assessment status is an analyst interpretation in the stated scope. It is not confidence, source reporting, independent confirmation or attribution.</p>
   {current&&<Link className="mt-2 inline-block text-amber-300 underline" href={`/projects/${projectId}/analysis?materialType=BEHAVIOR_ASSESSMENT&materialId=${current.assessment_id}`}>Use this exact assessment dependency in Structured Analysis</Link>}
  </div>
  <form action={save} className="space-y-3 rounded border border-stone-800 p-3">
   <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs text-stone-400">Assessment status<select name="status" defaultValue={current?.assessment_status??"SUSPECTED"} className="field mt-1">{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label className="text-xs text-stone-400">Assessment context<input required minLength={3} maxLength={2000} name="context" defaultValue={current?.assessment_context??"Investigation-wide behavior assessment"} className="field mt-1"/></label></div>
   <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs text-stone-400">Observation start<input type="date" name="observationStart" defaultValue={current?.observation_start??""} className="field mt-1"/></label>
    <label className="text-xs text-stone-400">Observation end<input type="date" name="observationEnd" defaultValue={current?.observation_end??""} className="field mt-1"/></label></div>
   <label className="block text-xs text-stone-400">Rationale<textarea required minLength={10} maxLength={4000} name="rationale" defaultValue={current?.assessment_rationale??""} className="field mt-1 min-h-24"/></label>
   <div><p className="text-xs text-stone-400">Explicit annotation references</p>{data.references.length?<div className="mt-2 max-h-56 space-y-2 overflow-auto">{data.references.map(ref=>{
    const role=current?.supporting_reference_ids.includes(ref.id)?"SUPPORTING":current?.contradicting_reference_ids.includes(ref.id)?"CONTRADICTING":"";
    return <label key={ref.id} className="block rounded border border-stone-800 p-2 text-xs"><span className="text-stone-300">{ref.sourceTitle}{ref.page?` · page ${ref.page}`:""}</span><span className="mt-1 line-clamp-2 text-stone-500">{ref.wording}</span>
     <select name={`role:${ref.id}`} defaultValue={role} className="mt-2 rounded border border-stone-700 bg-[#101417] p-1 text-xs"><option value="">Not referenced</option><option value="SUPPORTING">Supporting</option><option value="CONTRADICTING">Contradicting</option></select></label>;
   })}</div>:<p className="mt-1 text-xs text-stone-600">No mapped annotation is available. Observed and not-observed assessments cannot be saved without explicit supporting material.</p>}</div>
   <label className="block text-xs text-stone-400">Limitations<textarea maxLength={4000} name="limitations" defaultValue={current?.limitations??""} className="field mt-1 min-h-16"/></label>
   <label className="block text-xs text-stone-400">Coverage context<textarea maxLength={4000} name="coverageContext" defaultValue={current?.coverage_context??""} className="field mt-1 min-h-16"/></label>
   <label className="block text-xs text-stone-400">Alternative interpretations<textarea maxLength={4000} name="alternativeInterpretations" defaultValue={current?.alternative_interpretations??""} className="field mt-1 min-h-16"/></label>
   <button disabled={saving} className="citem-button px-4 py-2">{saving?"Saving…":current?"Save new revision":"Create assessment"}</button>
  </form>
  <details className="rounded border border-stone-800 p-3"><summary className="cursor-pointer text-xs text-amber-300">Assessment history · {data.history.length} revision{data.history.length===1?"":"s"}</summary>
   <ol className="mt-3 space-y-2">{data.history.map(review=><li key={review.id} className="rounded border border-stone-800 p-2 text-xs"><strong className="text-stone-300">Revision {review.revision} · {labels[review.assessment_status]}</strong><p className="mt-1 text-stone-500">{review.assessment_context}</p><p className="mt-1 text-stone-400">{review.assessment_rationale}</p><p className="mt-1 text-stone-600">Reviewed {new Date(review.reviewed_at).toLocaleString()} · immutable</p></li>)}</ol>
   {data.historyTruncated&&<p className="mt-2 text-xs text-amber-300">Showing the latest 50 revisions.</p>}</details>
 </section>;
}
