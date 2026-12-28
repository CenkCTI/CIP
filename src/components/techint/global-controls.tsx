"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { GlobalRange } from "@/lib/baykush-node/range";

const sections = [["overview","Overview"],["vulnerabilities","Vulnerabilities"],["malware-ioc","Malware & IOC"],["infrastructure","Infrastructure"],["sources","Sources"],["discovery","Discovery"],["changes","Changes"]] as const;
export function globalSection(hash: string) {
  return sections.find(([id]) => "#"+id === hash)?.[0] ?? "overview";
}
export function GlobalControls({range, unavailable = false}: {range: GlobalRange; unavailable?: boolean}) {
  const [active,setActive] = useState("overview");
  useEffect(() => {
    const sync = () => setActive(globalSection(window.location.hash));
    sync();
    window.addEventListener("hashchange",sync);
    return () => window.removeEventListener("hashchange",sync);
  },[]);
  return <div id="global-controls" className="scroll-mt-24 min-w-0 space-y-3 rounded border border-stone-800 bg-stone-900/40 p-3">
    <nav aria-label="Global history range" className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-stone-400">Observation window (UTC)</span>
      {(["24h","7d","30d"] as const).map(value => <Link key={value} href={`/techint/global?range=${value}${unavailable?"":"#"+active}`} aria-current={value===range?"page":undefined} className={value===range?"citem-button":"citem-button-ghost"}>{value.toUpperCase()}</Link>)}
    </nav>
    {!unavailable && <p className="text-xs text-stone-400">Review observations and changes, then check source coverage before drawing conclusions.</p>}
    {!unavailable && <nav aria-label="Global intelligence sections" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {sections.map(([id,label]) => <a key={id} href={"#"+id} onClick={()=>setActive(id)} aria-current={active===id?"location":undefined} className={(active===id?"citem-button":"citem-button-ghost")+" min-w-0 whitespace-normal text-center"}>{label}</a>)}
    </nav>}
  </div>;
}
