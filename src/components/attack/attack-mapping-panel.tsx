"use client";
import { AttackMatrixPicker } from "./attack-matrix-picker";
import { useState,useTransition } from "react";
import { createAnnotationOutput } from "@/app/projects/[id]/source-processing-actions";
import { mappingContexts,type CatalogSearchResponse,type CatalogSearchItem } from "@/lib/attack/mapping-contract";
import { mappingOrigins,type ProcessingActionState } from "@/lib/processing/types";
import type { Stage3Candidate } from "@/lib/ai/stage3/candidates";

export function AttackMappingPanel({projectId,sourceId,annotation,aiCandidate,onChanged}:{projectId:string;sourceId:string;annotation:Record<string,unknown>;aiCandidate?:Stage3Candidate|null;onChanged:()=>void}) {
  const suggested=aiCandidate?.kind==="MITRE"?aiCandidate:null;
  const [query,setQuery]=useState(suggested?.techniqueId??"");
  const [tactic,setTactic]=useState("");
  const [platform,setPlatform]=useState("");
  const [status,setStatus]=useState("active");
  const [result,setResult]=useState<CatalogSearchResponse|null>(null);
  const [selected,setSelected]=useState<CatalogSearchItem|null>(null);
  const [offset,setOffset]=useState(0);
  const [availableTactics,setAvailableTactics]=useState<CatalogSearchResponse["tactics"]>([]);
  const [availablePlatforms,setAvailablePlatforms]=useState<string[]>([]);
  const [searched,setSearched]=useState<{query:string;tactic:string;platform:string;status:string}|null>(null);
  const [searchPending,startSearch]=useTransition();
  const [savePending,startSave]=useTransition();
  const [message,setMessage]=useState<ProcessingActionState>({});
  const acceptedSuggestion=Boolean(suggested&&selected&&suggested.techniqueId.trim().toUpperCase()===selected.attackId);
  const annotationId=String(annotation.id);
  const wording=String(annotation.selected_text??annotation.comment??"").trim();
  function search(nextOffset:number,filters={query,tactic,platform,status},chooseId?:string){
    setSelected(null);setResult(null);setMessage({});setSearched(filters);
    startSearch(async()=>{
      try{
        const q=new URLSearchParams({source:sourceId,annotation:annotationId,q:filters.query,tactic:filters.tactic,platform:filters.platform,status:filters.status,offset:String(nextOffset)});
        const res=await fetch(`/api/projects/${projectId}/attack-catalog?${q}`,{cache:"no-store"});
        if(!res.ok){setMessage({error:res.status===503?"Catalog or Investigation lookup unavailable.":"Catalog search failed."});return;}
        const data=await res.json() as CatalogSearchResponse;
        setResult(data);setAvailableTactics(data.tactics);setAvailablePlatforms(data.platforms);setOffset(nextOffset);if(chooseId)setSelected(data.items.find(t=>t.attackId===chooseId)??null);
      }catch{setMessage({error:"Catalog search unavailable."});}
    });
  }
  return <section className="space-y-3 rounded border border-stone-800 p-3">
    <h3 className="citem-label">ATT&CK catalog · Create or link</h3>
    <p className="text-xs text-stone-400">Choose a taxonomy reference explicitly. Mapping is not confirmation of use or maliciousness.</p>
    {suggested&&<p className="text-xs text-amber-300">AI SUGGESTION: {suggested.techniqueId} · Search and confirm a catalog result. Nothing has been saved.</p>}
    <AttackMatrixPicker projectId={projectId} mode="select" label="Choose technique from full ATT&CK matrix" onSelect={row=>{setQuery(row.attackId);setTactic("");setPlatform("");setStatus("active");search(0,{query:row.attackId,tactic:"",platform:"",status:"active"},row.attackId);}}/>
    <form className="grid gap-2 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();search(0);}}>
      <label>Technique ID, name or parent<input className="field" value={query} maxLength={200} onChange={e=>setQuery(e.currentTarget.value)}/></label>
      <label>Status<select className="field" value={status} onChange={e=>setStatus(e.currentTarget.value)}><option value="active">Active</option><option value="historical">Historical</option><option value="all">All</option></select></label>
      <label>Tactic<select className="field" value={tactic} onChange={e=>setTactic(e.currentTarget.value)}><option value="">All</option>{availableTactics.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label>Platform<select className="field" value={platform} onChange={e=>setPlatform(e.currentTarget.value)}><option value="">All</option>{availablePlatforms.map(p=><option key={p}>{p}</option>)}</select></label>
      <button type="submit" className="citem-button" disabled={searchPending||savePending}>{searchPending?"Searching…":"Search catalog"}</button>
    </form>
    {result&&<div className="space-y-2">
      <p className="text-xs text-stone-400">Enterprise v{result.version} · {result.total} results · Source: {result.sourceTitle}</p>
      <p className="text-xs text-stone-400">Source reliability: {result.quality?.source_reliability??(result.quality?"Not evaluated":"Unavailable")}{result.quality?.source_reliability_stale?" · stale":""} · Annotation credibility: {result.quality?.credibility??(result.quality?"Not evaluated":"Unavailable")}{result.quality?.stale?" · stale":""}</p>
      {result.items.length===0&&<p className="text-amber-300 text-xs">No catalog matches. Unknown IDs cannot be mapped.</p>}
      <div className="grid gap-1">{result.items.map(t=><button type="button" className={"rounded border p-2 text-left text-xs "+(selected?.attackId===t.attackId?"border-amber-500 text-amber-300":"border-stone-800 text-stone-300")} key={t.attackId} disabled={savePending} onClick={()=>setSelected(t)} aria-pressed={selected?.attackId===t.attackId}>
        {t.attackId} · {t.name} · {t.revoked?"Revoked":t.deprecated?"Deprecated":"Active"}{t.existing?" · In Investigation":""}
        <span className="block text-stone-400">{t.tacticIds.map(id=>result.tactics.find(x=>x.id===id)?.name??id).join(", ")}{t.parentAttackId?" · Parent "+t.parentAttackId:""}</span>
      </button>)}</div>
      <div className="flex gap-2">{offset>0&&<button type="button" className="citem-button-ghost" disabled={searchPending||savePending} onClick={()=>search(Math.max(0,offset-20),searched??undefined)}>Previous</button>}{offset+20<result.total&&<button type="button" className="citem-button-ghost" disabled={searchPending||savePending} onClick={()=>search(offset+20,searched??undefined)}>Next</button>}</div>
    </div>}
    {selected&&result&&<form key={selected.attackId} className="space-y-2 border-t border-stone-800 pt-3" onSubmit={e=>{
      e.preventDefault();const fd=new FormData(e.currentTarget);
      fd.set("technique_id",selected.attackId);fd.set("expected_source_wording",wording);
      if(acceptedSuggestion)fd.set("mapping_origin","AI_SUGGESTED");
      startSave(async()=>{try{const r=await createAnnotationOutput(projectId,sourceId,annotationId,"mitre",fd);setMessage(r);if(r.success){setSelected(null);onChanged();}}catch{setMessage({error:"Mapping unavailable."});}});
    }}>
      <p className="font-medium text-stone-100">{selected.attackId} · {selected.name}</p>
      <p className="text-xs text-stone-400 whitespace-pre-wrap break-words">{selected.description}</p>
      <a href={selected.officialUrl} target="_blank" rel="noreferrer" className="text-xs text-amber-300 underline">Official MITRE definition</a>
      <p className="text-xs text-stone-400">Platforms: {selected.platforms.join(", ")||"Not specified"} · Catalog v{result.version}</p>
      {(selected.revoked||selected.deprecated)&&<p className="text-xs text-amber-300">Historical taxonomy: this mapping does not establish current technique validity.</p>}
      <label>Mapping origin<select name="mapping_origin" className="field" defaultValue={acceptedSuggestion?"AI_SUGGESTED":"ANALYST_MAPPED"} disabled={acceptedSuggestion}>{mappingOrigins.filter(o=>o!=="AI_SUGGESTED"||acceptedSuggestion).map(o=><option key={o}>{o}</option>)}</select></label>
      <label>Reporting context<select name="mapping_context" className="field" required defaultValue=""><option value="" disabled>Choose context</option>{mappingContexts.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Mapping rationale<textarea name="mapping_rationale" required minLength={10} maxLength={4000} className="field min-h-20" placeholder="Explain why this source wording maps to the official technique."/></label>
      <button className="citem-button" disabled={savePending||searchPending}>{savePending?"Saving…":selected.existing?"Link existing technique":"Create or link technique"}</button>
    </form>}
    {message.error&&<p role="alert" className="text-xs text-red-300">{message.error}</p>}
    {message.success&&<p role="status" className="text-xs text-emerald-300">{message.success}</p>}
  </section>;
}
