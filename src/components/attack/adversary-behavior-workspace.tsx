"use client";
import Link from "next/link";
import { useMemo,useState } from "react";
import { useRouter } from "next/navigation";
import type { AttackWorkspaceData,AttackWorkspaceRecord } from "@/lib/attack/workspace";
import { AttackMatrixPicker } from "./attack-matrix-picker";
import { BehavioralAssessmentPanel } from "./behavioral-assessment-panel";

const assessmentLabel=(value?:string)=>({SUSPECTED:"Suspected",ASSESSED_OBSERVED:"Assessed observed",INCONCLUSIVE:"Inconclusive",ASSESSED_NOT_OBSERVED:"Assessed not observed"}[value??""]??"Not assessed");
const statusTone=(record?:AttackWorkspaceRecord)=>record?.assessment?.status==="ASSESSED_OBSERVED"?"border-emerald-800 text-emerald-200":record?.assessment?.status==="SUSPECTED"?"border-amber-800 text-amber-200":record?.assessment?.status==="INCONCLUSIVE"?"border-orange-900 text-orange-200":record?.assessment?.status==="ASSESSED_NOT_OBSERVED"?"border-sky-900 text-sky-200":record?"border-stone-600 text-stone-200":"border-stone-800 text-stone-500";

export function AdversaryBehaviorWorkspace({projectId,data}:{projectId:string;data:AttackWorkspaceData}){
 const router=useRouter();const [view,setView]=useState<"matrix"|"techniques"|"profiles">("techniques"),[advanced,setAdvanced]=useState(false);
 const [query,setQuery]=useState(""),[tactic,setTactic]=useState(""),[platform,setPlatform]=useState(""),[assessment,setAssessment]=useState(""),[mapping,setMapping]=useState(""),[source,setSource]=useState(""),[entity,setEntity]=useState("");
 const [selected,setSelected]=useState<string|null>(null),[expanded,setExpanded]=useState(false),[detail,setDetail]=useState<Record<string,unknown>|null>(null),[adding,setAdding]=useState(false),[error,setError]=useState("");
 const recordByAttack=useMemo(()=>new Map(data.records.map(record=>[record.attackId,record])),[data.records]);
 const catalogByAttack=useMemo(()=>new Map(data.techniques.map(technique=>[technique.attackId,technique])),[data.techniques]);
 const platforms=useMemo(()=>[...new Set(data.techniques.flatMap(t=>t.platforms))].sort(),[data.techniques]);
 const mappingContexts=useMemo(()=>[...new Set(data.records.flatMap(t=>t.mappingContexts))].sort(),[data.records]);
 const filtered=useMemo(()=>data.techniques.filter(technique=>{
  const record=recordByAttack.get(technique.attackId);if(!record)return false;
  if(!expanded&&(technique.revoked||technique.deprecated))return false;
  const q=query.trim().toLowerCase();if(q&&!`${technique.attackId} ${technique.name}`.toLowerCase().includes(q))return false;
  if(tactic&&!technique.tacticIds.includes(tactic))return false;if(platform&&!technique.platforms.includes(platform))return false;
  if(assessment&&(assessment==="NOT_ASSESSED"?Boolean(record?.assessment):record?.assessment?.status!==assessment))return false;
  if(mapping&&!record?.mappingContexts.includes(mapping))return false;if(source==="yes"&&!record?.sourceCount||source==="no"&&Boolean(record?.sourceCount))return false;
  const related=(record?.actorCount??0)+(record?.campaignCount??0)+(record?.malwareCount??0);if(entity==="yes"&&!related||entity==="no"&&Boolean(related))return false;
  return true;
 }),[data.techniques,recordByAttack,expanded,query,tactic,platform,assessment,mapping,source,entity]);
 const selectedCatalog=selected?catalogByAttack.get(selected):undefined,selectedRecord=selected?recordByAttack.get(selected):undefined;
 async function inspect(attackId:string){setSelected(attackId);setDetail(null);setError("");const response=await fetch(`/api/projects/${projectId}/attack-techniques/${attackId}`,{cache:"no-store"});const body=await response.json();if(response.ok)setDetail(body.technique);else setError(body.error??"Official definition unavailable");}
 async function addTechnique(){if(!selected)return;setAdding(true);setError("");const response=await fetch(`/api/projects/${projectId}/attack-techniques/${selected}`,{method:"POST"});const body=await response.json();if(!response.ok)setError(body.error??"Technique could not be added");else router.refresh();setAdding(false);}
 const counts={mapped:data.records.filter(r=>r.annotationCount>0).length,reviewed:data.records.filter(r=>r.assessment).length,stale:data.records.filter(r=>r.assessment?.reviewRequired).length,
  legacy:data.records.filter(r=>!catalogByAttack.has(r.attackId)).length};
 return <div className="space-y-4">
  <header className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 className="text-xl font-semibold text-stone-100">Adversary Behavior Analysis</h2><p className="mt-1 text-xs text-stone-400">Manage the techniques relevant to this Investigation.</p></div>
   <div className="flex flex-wrap gap-2"><AttackMatrixPicker projectId={projectId} label="+ Add techniques"/><Link href={`/projects/${projectId}/attack-export`} className="citem-button-ghost">Export Navigator</Link></div>
  </header>
  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded border border-stone-800 bg-[#14191d] px-4 py-3 text-xs text-stone-400">
   {[[data.records.length,"Techniques"],[counts.mapped,"With sources"],[counts.reviewed,"Assessed"],[counts.stale,"Review required"]].map(([value,label])=><span key={String(label)}><strong className="mr-1 text-base text-stone-100">{value}</strong>{label}</span>)}
   {counts.legacy>0&&<span className="text-amber-300">{counts.legacy} unresolved legacy records</span>}
  </div>
  <nav aria-label="Behavior workspace views" className="flex gap-2 border-b border-stone-800">{([["techniques","Investigation TTPs"],["matrix","Tactic overview"],["profiles","Profiles"]] as const).map(([key,label])=><button type="button" key={key} aria-pressed={view===key} onClick={()=>setView(key)} className={`border-b-2 px-3 py-2 text-sm ${view===key?"border-amber-500 text-amber-200":"border-transparent text-stone-400"}`}>{label}</button>)}</nav>
  {view!=="profiles"&&<div className="space-y-2">
   <div className="flex flex-wrap items-center gap-2">
    <input aria-label="Technique search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Investigation TTPs" className="field max-w-80"/>
    <select aria-label="Tactic" value={tactic} onChange={e=>setTactic(e.target.value)} className="field max-w-56"><option value="">All tactics</option>{data.tactics.map(t=><option key={t.attackId} value={t.attackId}>{t.name}</option>)}</select>
    <button type="button" aria-expanded={advanced} className="citem-button-ghost" onClick={()=>setAdvanced(!advanced)}>{advanced?"Hide filters":"More filters"}{[platform,assessment,mapping,source,entity,expanded].filter(Boolean).length>0?` (${[platform,assessment,mapping,source,entity,expanded].filter(Boolean).length})`:""}</button>
    <button type="button" className="text-xs text-stone-400 hover:text-amber-200" onClick={()=>{setQuery("");setTactic("");setPlatform("");setAssessment("");setMapping("");setSource("");setEntity("");setExpanded(false);}}>Reset</button>
   </div>
   {advanced&&<div className="grid gap-2 rounded border border-stone-800 p-3 sm:grid-cols-2 lg:grid-cols-3">
    <select aria-label="Platform" value={platform} onChange={e=>setPlatform(e.target.value)} className="field"><option value="">All platforms</option>{platforms.map(v=><option key={v}>{v}</option>)}</select>
    <select aria-label="Assessment" value={assessment} onChange={e=>setAssessment(e.target.value)} className="field"><option value="">All assessment states</option><option value="NOT_ASSESSED">Not assessed</option>{["SUSPECTED","ASSESSED_OBSERVED","INCONCLUSIVE","ASSESSED_NOT_OBSERVED"].map(v=><option key={v} value={v}>{assessmentLabel(v)}</option>)}</select>
    <select aria-label="Mapping context" value={mapping} onChange={e=>setMapping(e.target.value)} className="field"><option value="">All mapping contexts</option>{mappingContexts.map(v=><option key={v}>{v}</option>)}</select>
    <select aria-label="Source filter" value={source} onChange={e=>setSource(e.target.value)} className="field"><option value="">Any source state</option><option value="yes">Has mapped source</option><option value="no">No mapped source</option></select>
    <select aria-label="Entity filter" value={entity} onChange={e=>setEntity(e.target.value)} className="field"><option value="">Any entity state</option><option value="yes">Has actor/campaign/malware link</option><option value="no">No entity link</option></select>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={expanded} onChange={e=>setExpanded(e.target.checked)}/>Include historical</label>
   </div>}
  </div>}
  {!data.ready&&<p className="rounded border border-amber-900 p-3 text-sm text-amber-200">Official catalog unavailable. Existing Investigation records remain accessible through their detail links.</p>}
  {(data.mappingTruncated||data.relationshipTruncated)&&<p className="rounded border border-amber-900 p-3 text-sm text-amber-200">This bounded workspace preview reached its 5,000-row {data.mappingTruncated?"mapping":"relationship"} limit. Visible counts are partial; no complete-count claim is made.</p>}
  {view==="matrix"&&<section aria-label="Investigation tactic overview" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
   {data.tactics.filter(t=>!tactic||t.attackId===tactic).map(t=>{const members=filtered.filter(x=>x.tacticIds.includes(t.attackId));return <section key={t.attackId} className="rounded border border-stone-800 bg-[#14191d] p-3">
    <button type="button" className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium text-stone-200" onClick={()=>{setTactic(t.attackId);setView("techniques");}}><span>{t.name}</span><span className="text-amber-300">{members.length}</span></button>
    {members.slice(0,3).map(technique=><button type="button" key={technique.attackId} onClick={()=>void inspect(technique.attackId)} className={`mt-1 block w-full truncate rounded border px-2 py-1 text-left text-xs ${statusTone(recordByAttack.get(technique.attackId))}`}><span className="font-mono">{technique.attackId}</span> · {technique.name}</button>)}
    {members.length>3&&<button type="button" className="mt-1 text-xs text-amber-300" onClick={()=>{setTactic(t.attackId);setView("techniques");}}>View all {members.length}</button>}
   </section>;})}
  </section>}
  {view==="techniques"&&<section className="overflow-hidden rounded border border-stone-800">
   <div className="max-h-[65dvh] overflow-auto"><table className="w-full text-left text-sm"><thead className="sticky top-0 z-10 bg-[#181e22] text-xs text-stone-400"><tr>{["Technique","Tactic(s)","Sources","Assessment"].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>
    {filtered.map(technique=>{const record=recordByAttack.get(technique.attackId);return <tr key={technique.attackId} className="border-t border-stone-800 hover:bg-white/[0.03]">
     <td className="p-3"><button type="button" onClick={()=>void inspect(technique.attackId)} className="text-left"><span className="block font-mono text-xs text-amber-300">{technique.attackId}</span><span className="text-stone-200">{technique.name}</span></button></td>
     <td className="p-3 text-xs text-stone-400">{technique.tacticIds.map(id=>data.tactics.find(t=>t.attackId===id)?.name??id).join(", ")}</td>
     <td className="p-3 text-xs text-stone-400">{record?.sourceCount??0} sources</td>
     <td className="p-3 text-xs"><span className={`rounded border px-2 py-1 ${statusTone(record)}`}>{assessmentLabel(record?.assessment?.status)}</span>{record?.assessment?.reviewRequired&&<span className="mt-1 block text-amber-300">Review required</span>}</td>
    </tr>;})}
    {data.records.filter(r=>!catalogByAttack.has(r.attackId)&&(!query||`${r.attackId} ${r.name}`.toLowerCase().includes(query.toLowerCase()))&&!tactic&&!platform&&!assessment&&!mapping&&!source&&!entity).map(r=><tr key={r.id} className="border-t border-stone-800"><td className="p-3"><Link className="text-amber-300" href={`/projects/${projectId}/mitre/${r.id}`}>{r.attackId} · {r.name}</Link></td><td className="p-3 text-xs text-stone-400">{r.analystTactic||"—"}</td><td className="p-3 text-xs">{r.sourceCount}</td><td className="p-3 text-xs text-amber-300">Unresolved catalog reference</td></tr>)}
   </tbody></table></div>
   {!filtered.length&&<p className="p-6 text-sm text-stone-400">{data.records.length?"No official techniques match the current filters.":"No TTPs added yet. Use + Add techniques to choose from the full Enterprise ATT&CK catalog."}</p>}
   <p className="border-t border-stone-800 px-3 py-2 text-xs text-stone-500">{filtered.length} matching catalog techniques · {data.records.length} total Investigation records</p>
  </section>}
  {view==="profiles"&&<div className="rounded border border-stone-800 p-3"><p className="text-sm text-stone-300">Open an existing entity detail page for its Threat Behavior Profile, scoped source context and descriptive comparison.</p><div className="mt-2 flex flex-wrap gap-2">{[["actors","Threat Actors"],["campaigns","Campaigns"],["malware","Malware"]].map(([tab,label])=><Link className="citem-button-ghost" key={tab} href={`/projects/${projectId}?tab=${tab}`}>{label} profiles</Link>)}</div></div>}
  {view==="profiles"&&<div className="grid gap-3 md:grid-cols-3">{[["Threat actors","actorCount"],["Campaigns","campaignCount"],["Malware","malwareCount"]].map(([label,key])=><section key={label} className="card"><h3 className="font-semibold text-stone-200">{label} behavior context</h3><p className="mt-1 text-xs text-stone-500">Explicit relationships only. These links do not establish use, observation or attribution.</p><div className="mt-3 space-y-2">{data.records.filter(record=>record[key as "actorCount"]>0).map(record=><button key={record.id} onClick={()=>void inspect(record.attackId)} className="block w-full rounded border border-stone-800 p-2 text-left text-xs text-stone-300"><span className="font-mono text-amber-300">{record.attackId}</span> · {record.name}<span className="float-right">{record[key as "actorCount"]}</span></button>)}</div></section>)}</div>}
  {selected&&selectedCatalog&&<div className="fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true"><aside className="h-full w-full max-w-2xl overflow-y-auto border-l border-stone-800 bg-[#101417] p-5"><button onClick={()=>setSelected(null)} className="float-right text-stone-500">Close</button><p className="font-mono text-amber-300">{selectedCatalog.attackId}</p><h3 className="text-xl font-semibold text-stone-100">{selectedCatalog.name}</h3>
   <p className="mt-2 text-xs text-stone-500">Catalog {data.catalogVersion} · {selectedCatalog.tacticIds.map(id=>data.tactics.find(t=>t.attackId===id)?.name??id).join(" · ")} · {selectedCatalog.platforms.join(", ")}</p>
   {detail&&<p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-stone-400">{String(detail.description??"")}</p>}{error&&<p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
   <a href={selectedCatalog.officialUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-amber-300 underline">Official ATT&amp;CK definition ↗</a>
   {selectedCatalog.parentAttackId&&<p className="mt-2 text-xs text-stone-500">Parent: {selectedCatalog.parentAttackId}</p>}
   <div className="my-5 border-t border-stone-800"/>{selectedRecord?<><div className="mb-4 rounded border border-stone-800 p-3 text-xs text-stone-400"><strong className="text-stone-200">Investigation record</strong><p>{selectedRecord.sourceCount} linked sources · {selectedRecord.annotationCount} mapped annotations · {selectedRecord.actorCount} actors · {selectedRecord.campaignCount} campaigns · {selectedRecord.malwareCount} malware</p><p className="mt-1">Reporting contexts: {selectedRecord.mappingContexts.join(", ")||"No source mapping"}</p></div><Link href={`/projects/${projectId}/mitre/${selectedRecord.id}`} className="citem-button-ghost mb-4 inline-block">Open technique detail / Detection Opportunities</Link><BehavioralAssessmentPanel key={selectedRecord.id} projectId={projectId} techniqueId={selectedRecord.id}/></>:<div className="rounded border border-stone-800 p-4"><p className="text-sm text-stone-400">Reference-only technique. Selecting it did not add it to this Investigation.</p><button disabled={adding||selectedCatalog.revoked||selectedCatalog.deprecated} onClick={()=>void addTechnique()} className="citem-button mt-3 px-4 py-2">{adding?"Adding…":"Explicitly add Investigation technique"}</button></div>}</aside></div>}
  <p className="text-xs text-stone-500">Reference only: a mapped technique is not automatically detected, observed, corroborated or attributed.</p>
 </div>;
}
