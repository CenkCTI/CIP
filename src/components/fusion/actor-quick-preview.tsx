"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ActorProfileHeader} from "@/components/actors/actor-workspace";
type Preview={actor:Parameters<typeof ActorProfileHeader>[0]["actor"];campaignCount:number;techniqueCount:number;malwareCount:number;indicatorCount:number};
export function ActorQuickPreview({projectId,actorId,onClose}:{projectId:string;actorId:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [data,setData]=useState<Preview|null>(null),[error,setError]=useState("");
 useEffect(()=>{const el=dialog.current;if(!el)return;const previous=document.activeElement as HTMLElement|null;el.showModal();return()=>{el.close();previous?.focus();};},[]);
 useEffect(()=>{const controller=new AbortController();fetch(`/api/projects/${projectId}/fusion/actors/${actorId}`,{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("Unable to load actor profile");return r.json();}).then(setData).catch(()=>{if(!controller.signal.aborted)setError("Unable to load actor profile.");});return()=>controller.abort();},[projectId,actorId]);
 return <dialog ref={dialog} aria-label="Threat actor quick preview" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}} className="m-auto w-[min(900px,94vw)] max-h-[85vh] overflow-auto rounded-lg border border-stone-700 bg-[#101417] p-0 text-stone-200 backdrop:bg-black/65">
 <div className="flex items-center justify-between border-b border-stone-800 px-5 py-3"><span className="citem-label">Threat actor · Quick preview</span><button autoFocus type="button" aria-label="Close actor preview" onClick={onClose} className="rounded border border-stone-700 px-3 py-1 text-amber-200">×</button></div>
 <div className="p-3">{data?<ActorProfileHeader projectId={projectId} {...data} readOnly/>:error?<p role="alert" className="p-4 text-red-300">{error}</p>:<p role="status" className="p-4 text-stone-400">Loading profile…</p>}</div>
 <footer className="flex justify-end border-t border-stone-800 px-5 py-3"><Link className="rounded border border-amber-800 px-4 py-2 text-sm text-amber-200 hover:bg-amber-900/20" href={`/projects/${projectId}/actors/${actorId}`}>Open Profile ↗</Link></footer>
 </dialog>;
}
