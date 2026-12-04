"use client";
import {useState} from "react";
import Link from "next/link";
import {InvestigationOverview,MethodSelector} from "./overview";
import {overviewDemo,overviewSessions} from "@/lib/analysis/structured/visual/overview-demo";
import {filterSessions,groupSessions} from "@/lib/analysis/structured/visual/overview-projection";
import {methodCodes,statuses} from "@/lib/analysis/structured/schema";
export function OverviewPreviewDemo(){
 const [focus,setFocus]=useState(""),[large,setLarge]=useState(false),[query,setQuery]=useState(""),[method,setMethod]=useState(""),[status,setStatus]=useState(""),[review,setReview]=useState(false);
 const data=overviewDemo(focus,large),rows=filterSessions(overviewSessions,query,method,status,review);
 return <section className="mx-auto max-w-[1550px] space-y-3 p-3 sm:p-5"><header className="card space-y-2"><p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1H · SYNTHETIC DEMO</p><h1 className="font-semibold text-2xl">Investigation Analysis Overview</h1><p className="text-sm text-amber-200">Fictional authentication investigation. Counts are exact for the synthetic population, not live records. Navigation opens related method demos, not private records. No API or database writes.</p><button className="citem-button-ghost" onClick={()=>{setLarge(v=>!v);setFocus("");}}>{large?"Restore normal graph":"Load bounded large graph"}</button></header>
 <MethodSelector root="/preview31-demo" demo/>
 <InvestigationOverview key={String(large)} data={data} focusBase="/preview31-demo?method=overview" demo demoFocus={setFocus}/>
 <section className="card space-y-3"><h2 className="font-semibold">Synthetic session directory</h2><p className="text-xs">Six core fixture sessions; the large graph adds isolated synthetic records to demonstrate display bounds only.</p><div className="grid gap-2 sm:grid-cols-4"><label className="text-xs">Session search<input className="field mt-1" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="text-xs">Method<select className="field mt-1" value={method} onChange={e=>setMethod(e.target.value)}><option value="">All methods</option>{methodCodes.map(m=><option key={m}>{m}</option>)}</select></label><label className="text-xs">Lifecycle<select className="field mt-1" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="text-xs"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/> Review Required sessions</label></div>{!rows.length&&<p>No matching analytical sessions.</p>}{groupSessions(rows).map(g=><details open className="rounded border border-stone-700 p-3" key={g.method}><summary className="cursor-pointer text-sm">{g.title} · {g.rows.length} on page</summary>{g.rows.map(r=><p className="text-xs mt-1" key={r.id}><Link className="text-amber-300 underline" href={"/preview31-demo?"+(r.method==="SB"?"":"method="+r.method.toLowerCase())}>{r.title}</Link> · {r.status} · Revision {r.revision}{r.review_required?" · Review Required":""}</p>)}</details>)}</section>
 </section>;
}
