"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {matrixColumns,selectedReferences,type MatrixCatalog,type TechniqueReference} from "@/lib/attack/matrix-picker";

type Props={projectId:string;label?:string;mode?:"investigation"|"document"|"select";onInsert?:(rows:TechniqueReference[])=>void;onSelect?:(row:TechniqueReference)=>void;onSaved?:()=>void};
export function AttackMatrixPicker({projectId,label="Open ATT&CK matrix",mode="investigation",onInsert,onSelect,onSaved}:Props){
 const [open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} type="button" className="citem-button-ghost" onClick={()=>setOpen(true)}>{label}</button>{open&&<MatrixDialog projectId={projectId} mode={mode} onInsert={onInsert} onSelect={onSelect} onSaved={onSaved} close={()=>{setOpen(false);trigger.current?.focus();}}/>}</>;
}
function MatrixDialog({projectId,mode,onInsert,onSelect,onSaved,close}:Props&{close:()=>void}){
 const router=useRouter(),dialog=useRef<HTMLDialogElement>(null);
 const [catalog,setCatalog]=useState<MatrixCatalog|null>(null),[layout,setLayout]=useState<"matrix"|"tactic">("matrix"),[tactic,setTactic]=useState(""),[advanced,setAdvanced]=useState(false),[error,setError]=useState(""),[query,setQuery]=useState(""),[platform,setPlatform]=useState(""),[historical,setHistorical]=useState(false),[expandAll,setExpandAll]=useState(false),[expanded,setExpanded]=useState<Set<string>>(new Set()),[selected,setSelected]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[alsoAdd,setAlsoAdd]=useState(false),[status,setStatus]=useState("");
 const url=`/api/projects/${projectId}/attack-matrix`;
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
 useEffect(()=>{const controller=new AbortController();void (async()=>{try{const response=await fetch(url,{cache:"no-store",signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error??"Catalog unavailable");setCatalog(data as MatrixCatalog);}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Catalog unavailable");}})();return()=>controller.abort();},[url]);
 const columns=useMemo(()=>catalog?matrixColumns(catalog,query,platform,historical,expanded,expandAll):[],[catalog,query,platform,historical,expanded,expandAll]);
 const visibleColumns=columns.filter(c=>!tactic||c.tactic.attackId===tactic);
 const existing=useMemo(()=>new Set(catalog?.existingIds??[]),[catalog]);
 const platforms=useMemo(()=>[...new Set(catalog?.techniques.flatMap(t=>t.platforms)??[])].sort(),[catalog]);
 const references=useMemo(()=>catalog?selectedReferences(catalog,[...selected]):[],[catalog,selected]);
 const limit=mode==="select"?1:mode==="document"?100:900;
 function toggle(id:string){setSelected(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else if(mode==="select")return new Set([id]);else if(next.size<limit)next.add(id);return next;});setStatus("");setError("");}
 async function submit(){
  if(!catalog||!references.length||busy)return;setBusy(true);setError("");setStatus("");
  try{
   if(mode==="select"){onSelect?.(references[0]);close();return;}
   if(mode==="investigation"||alsoAdd){
    const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ids:references.map(r=>r.attackId)})});
    const result=await res.json();if(!res.ok)throw Error(result.error??"Unable to add references");
    setCatalog(previous=>previous?{...previous,existingIds:[...new Set([...previous.existingIds,...references.map(r=>r.attackId)])]}:previous);
    setStatus(`${result.added} added · ${result.selected-result.added} already in Investigation`);
    if(mode==="investigation"){setSelected(new Set());onSaved?.();router.refresh();return;}
   }
   if(mode==="document"){onInsert?.(references);if(alsoAdd)onSaved?.();close();}
  }catch(e){setError(e instanceof Error?e.message:"Unable to apply selection");}finally{setBusy(false);}
 }
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close();}} aria-label="Enterprise ATT&CK matrix picker" className="fixed inset-0 m-auto h-[92dvh] w-[96vw] max-w-none rounded border border-stone-700 bg-[#101417] p-0 text-stone-200 backdrop:bg-black/70">
 <div className="flex h-full flex-col">
 <header className="shrink-0 border-b border-stone-700 p-3">
 <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Enterprise ATT&amp;CK Matrix {catalog&&<span className="text-sm text-amber-300">v{catalog.version}</span>}</h2><button type="button" className="citem-button-ghost" disabled={busy} onClick={close}>Close</button></div>
 <p className="my-1 text-xs text-stone-400">Click techniques to select them. Green = already in Investigation. Amber = selected.</p>
 <div className="flex flex-wrap items-center gap-2">
 <input autoFocus aria-label="Search ATT&CK matrix" placeholder="Search ID, technique or parent" className="field max-w-80" value={query} onChange={e=>setQuery(e.target.value)}/>
 <select aria-label="Filter tactic" className="field max-w-56" value={tactic} onChange={e=>setTactic(e.target.value)}><option value="">All tactics</option>{catalog?.tactics.map(t=><option key={t.attackId} value={t.attackId}>{t.name}</option>)}</select>
 <button type="button" className="citem-button-ghost" onClick={()=>setLayout(layout==="matrix"?"tactic":"matrix")}>{layout==="matrix"?"List view":"Matrix view"}</button>
 <button type="button" className="citem-button-ghost" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>{advanced?"Hide options":"More options"}{platform||historical?" •":""}</button>
 </div>{advanced&&<div className="mt-2 flex flex-wrap items-center gap-2"><select aria-label="Filter platform" className="field max-w-56" value={platform} onChange={e=>setPlatform(e.target.value)}><option value="">All platforms</option>{platforms.map(p=><option key={p}>{p}</option>)}</select>
 <label className="text-xs"><input type="checkbox" checked={historical} onChange={e=>setHistorical(e.target.checked)}/> Show historical (read-only)</label>
 {catalog&&<span className="text-xs text-stone-400">{catalog.tactics.length} tactics · {catalog.techniques.filter(t=>!t.revoked&&!t.deprecated).length} active techniques / sub-techniques</span>}
 </div>}<div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" className="text-xs text-amber-300" onClick={()=>{setExpandAll(!expandAll);setExpanded(new Set());}}>{expandAll?"Collapse all":"Expand all sub-techniques"}</button><span className="text-xs text-stone-500">Scroll inside the matrix. Selections are references, not observations.</span></div></header>
 {!catalog&&!error&&<p role="status" className="p-5">Loading verified catalog…</p>}
 {catalog&&<div className="min-h-0 flex-1 overflow-auto overscroll-contain p-2"><div className={layout==="matrix"?"grid items-start gap-1":"grid gap-3 sm:grid-cols-2 lg:grid-cols-3"} style={layout==="matrix"?{gridTemplateColumns:`repeat(${visibleColumns.length||1}, minmax(${tactic?"220px":"106px"}, 1fr))`}:undefined}>{visibleColumns.map(({tactic,groups})=><section key={tactic.attackId} className="min-w-0">
 <h3 className="sticky top-0 z-10 min-h-12 rounded bg-[#263126] p-1.5 text-[11px] font-semibold text-amber-200 break-words">{tactic.name}</h3>
 <div className="mt-1 space-y-px">{groups.map(({parent,children,showChildren})=><div key={parent.attackId} className="overflow-hidden rounded-sm border border-stone-800">
 {[parent,...(showChildren?children:[])].map(t=>{const chosen=selected.has(t.attackId),disabled=t.revoked||t.deprecated||busy||(!chosen&&selected.size>=limit&&mode!=="select");return <button key={t.attackId} type="button" aria-label={`Select ${t.attackId} ${t.name}`} aria-pressed={chosen} disabled={disabled} onClick={()=>toggle(t.attackId)} title={`${t.attackId} · ${t.name} · ${t.platforms.join(", ")}`} className={`block w-full border-b border-stone-800 px-1.5 py-1 text-left text-[11px] leading-tight break-words last:border-b-0 ${t.parentAttackId?"pl-3":""} ${chosen?"bg-[#554725] text-amber-100":existing.has(t.attackId)?"bg-[#23382a] text-stone-100":"bg-[#181e22] text-stone-300"} disabled:opacity-50`}>
 <span className="mr-1 font-mono text-[10px] text-stone-400">{chosen?"✓ ":""}{t.attackId}</span><span>{t.name}</span>{existing.has(t.attackId)&&<span aria-label="In Investigation" title="In Investigation" className="ml-1 text-emerald-300">●</span>}{(t.revoked||t.deprecated)&&<span className="block text-[10px]">Historical</span>}</button>;})}
 {children.length>0&&<button type="button" className="block w-full bg-[#111518] px-1 py-0.5 text-[10px] text-stone-400 hover:text-amber-300" onClick={()=>{if(expandAll){setExpandAll(false);setExpanded(new Set(columns.flatMap(c=>c.groups.filter(g=>g.parent.attackId!==parent.attackId&&g.children.length).map(g=>g.parent.attackId))));}else setExpanded(previous=>{const next=new Set(previous);if(next.has(parent.attackId))next.delete(parent.attackId);else next.add(parent.attackId);return next;});}}>{showChildren?"−":"+"} {children.length} sub-techniques</button>}
 </div>)}</div></section>)}</div></div>}
 <footer className="shrink-0 space-y-2 border-t border-stone-700 bg-[#14191d] p-3">
 {references.length>0&&<div className="flex max-h-16 flex-wrap gap-1 overflow-auto">{references.map(r=><button type="button" key={r.attackId} onClick={()=>toggle(r.attackId)} disabled={busy} className="rounded border border-amber-800 px-2 py-1 text-xs text-amber-200">{r.attackId} · {r.name} ×</button>)}</div>}
 <div className="flex flex-wrap items-center gap-2"><strong className="text-sm">{selected.size} selected</strong>{mode==="document"&&<span className="text-xs text-stone-400">Up to 100 per document insertion</span>}
 <button type="button" className="citem-button-ghost" disabled={busy||!selected.size} onClick={()=>setSelected(new Set())}>Clear selection</button>
 {mode==="document"&&<label className="text-xs"><input type="checkbox" checked={alsoAdd} disabled={busy} onChange={e=>setAlsoAdd(e.target.checked)}/> Also add as Investigation references</label>}
 <button type="button" className="citem-button" disabled={busy||!selected.size} onClick={()=>void submit()}>{busy?"Applying…":mode==="document"?"Insert selected TTP table":mode==="select"?"Use selected technique":"Add selected to Investigation"}</button>
 {status&&<span role="status" className="text-xs text-emerald-300">{status}</span>}{error&&<span role="alert" className="text-xs text-red-300">{error}</span>}
 </div></footer></div></dialog>;
}
