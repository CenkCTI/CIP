"use client";
import {useEffect,useRef,useState} from "react";
import type {FusionDocumentReference} from "@/lib/fusion/document-references";
const types=["SOURCE","SOURCE_ASSET","SOURCE_NOTE","ANNOTATION","SOURCE_CLAIM","ATTRIBUTION_CLAIM","ACTOR","CAMPAIGN","INDICATOR","MALWARE","CVE","MITRE","TIMELINE_EVENT","RESEARCH_NOTE","EVIDENCE","COUNTRY_NOTE","INFORMATION_GAP","COLLECTION_REQUIREMENT"];
type Props={projectId:string;onInsert:(rows:FusionDocumentReference[],includeSummary:boolean)=>void};
export function FusionDocumentPicker({projectId,onInsert}:Props){
 const [open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} type="button" className="citem-button-ghost" onClick={()=>setOpen(true)}>Insert Fusion records / Notes</button>{open&&<RecordDialog projectId={projectId} onInsert={onInsert} close={()=>{setOpen(false);trigger.current?.focus();}}/>}</>;
}
function RecordDialog({projectId,onInsert,close}:Props&{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),[query,setQuery]=useState(""),[type,setType]=useState(""),[page,setPage]=useState(1),[request,setRequest]=useState({query:"",type:"",page:1}),[result,setResult]=useState<{items:FusionDocumentReference[];total:number;page:number}|null>(null),[selected,setSelected]=useState<Map<string,FusionDocumentReference>>(new Map()),[summary,setSummary]=useState(false),[error,setError]=useState("");
 const url=`/api/projects/${projectId}/fusion/inventory?`+new URLSearchParams({mode:"document",q:request.query,type:request.type,page:String(request.page)});
 useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
 useEffect(()=>{const controller=new AbortController();void(async()=>{try{const response=await fetch(url,{cache:"no-store",signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error??"Records unavailable");setResult(data);}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Records unavailable");}})();return()=>controller.abort();},[url,request]);
 function search(nextPage:number){setResult(null);setError("");setPage(nextPage);setRequest({query,type,page:nextPage});}
 function toggle(row:FusionDocumentReference){setSelected(previous=>{const next=new Map(previous),key=row.type+":"+row.id;if(next.has(key))next.delete(key);else if(next.size<25)next.set(key,row);return next;});}
 return <dialog ref={ref} aria-label="Select Fusion Inventory records" onCancel={e=>{e.preventDefault();close();}} className="fixed inset-0 m-auto max-h-[92dvh] w-[96vw] max-w-4xl rounded border border-stone-700 bg-[#101417] p-4 text-stone-200 backdrop:bg-black/70">
 <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-semibold">Insert from Fusion Inventory</h2><button className="citem-button-ghost" type="button" onClick={close}>Close</button></div>
 <p className="my-2 text-xs text-stone-400">Choose existing Investigation records, including Notes. The table contains explicitly selected titles, types and record IDs. These may be sensitive if the document is shared.</p>
 <form onSubmit={e=>{e.preventDefault();search(1);}} className="flex flex-wrap gap-2">
 <input aria-label="Search record titles" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title" className="field max-w-80" maxLength={100}/>
 <select aria-label="Record type" className="field max-w-64" value={type} onChange={e=>setType(e.target.value)}><option value="">All record types</option>{types.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select><button className="citem-button" type="submit">Search</button></form>
 {!result&&!error&&<p role="status" className="p-3 text-xs">Loading…</p>}
 {result&&<div className="my-3 max-h-[50dvh] space-y-1 overflow-auto">{result.items.map(row=>{const key=row.type+":"+row.id,chosen=selected.has(key);return <button key={key} type="button" aria-pressed={chosen} disabled={!chosen&&selected.size>=25} onClick={()=>toggle(row)} className={`block w-full rounded border p-2 text-left text-sm ${chosen?"border-amber-600 bg-[#352d1d]":"border-stone-800"}`}><span className="text-xs text-amber-300">{chosen?"✓ ":""}{row.type.replaceAll("_"," ")}</span><span className="block break-words">{row.title}</span></button>;})}{!result.items.length&&<p className="text-xs text-stone-400">No matching records.</p>}</div>}
 <div className="flex items-center gap-2 text-xs text-stone-400">{result&&<><span>Page {page} · {result.total} records</span><button type="button" className="citem-button-ghost" disabled={page<=1} onClick={()=>search(page-1)}>Previous</button><button type="button" className="citem-button-ghost" disabled={page*25>=result.total} onClick={()=>search(page+1)}>Next</button></>}</div>
 <div className="mt-3 flex max-h-24 flex-wrap gap-1 overflow-auto">{[...selected.values()].map(row=><button type="button" key={row.type+":"+row.id} className="rounded border border-amber-800 px-2 py-1 text-xs text-amber-200" onClick={()=>toggle(row)}>{row.title} ×</button>)}</div>
 <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stone-700 pt-3"><strong>{selected.size}/25 selected</strong><label className="text-xs"><input type="checkbox" checked={summary} onChange={e=>setSummary(e.target.checked)}/> Include bounded summaries (may contain sensitive content)</label><button type="button" className="citem-button" disabled={!selected.size} onClick={()=>{try{onInsert([...selected.values()],summary);close();}catch(e){setError(e instanceof Error?e.message:"Insert failed");}}}>Insert selected records</button>{error&&<span role="alert" className="text-xs text-red-300">{error}</span>}</div>
 </dialog>;
}
