"use client";
import Link from "next/link";
import { useEffect } from "react";
import type { GlobalRange } from "@/lib/baykush-node/range";
export const views=[["overview","Overview"],["vulnerabilities","Vulnerabilities"],["threats","Threat Intelligence"],["infrastructure","Infrastructure & Geography"],["discovery","Discovery"],["profiles","Investigation Profiles"],["sources","Data Sources"]] as const;
export type GlobalView=typeof views[number][0];
export function parseGlobalView(value:unknown):GlobalView{return views.find(([id])=>id===value)?.[0]??"overview";}
export function globalSection(hash:string):GlobalView{return hash==="#malware-ioc"?"threats":parseGlobalView(hash.slice(1));}
export function GlobalControls({range,view="overview",rangeParams=""}:{range:GlobalRange;view?:GlobalView;unavailable?:boolean;rangeParams?:string}){
  useEffect(()=>{
    const sync=()=>{const url=new URL(window.location.href);const hash=url.hash;
      if(!url.searchParams.has("view")&&["#vulnerabilities","#malware-ioc","#infrastructure","#sources","#discovery"].includes(hash)){
        url.searchParams.set("view",globalSection(hash));url.hash="";window.location.replace(url.toString());
      }};
    sync();window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync);
  },[]);
  return <div id="global-controls" className="min-w-0 space-y-3">
    <nav aria-label="Global intelligence sections" className="flex flex-wrap gap-1 border-b border-stone-800 pb-2">
      {views.map(([id,label])=><Link prefetch={false} key={id} href={`/techint/global?view=${id}&range=${range}`} aria-current={view===id?"page":undefined} className={(view===id?"citem-button":"citem-button-ghost")+" min-w-0 whitespace-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"}>{label}</Link>)}
    </nav>
    <nav aria-label="Global history range" className="flex flex-wrap items-center gap-2"><span className="text-xs text-stone-400">Observation window (UTC)</span>{(["24h","7d","30d"] as const).map(value=><Link prefetch={false} key={value} href={`/techint/global?view=${view}&range=${value}${rangeParams}`} aria-current={range===value?"page":undefined} className={range===value?"citem-button":"citem-button-ghost"}>{value.toUpperCase()}</Link>)}</nav>
  </div>;
}
