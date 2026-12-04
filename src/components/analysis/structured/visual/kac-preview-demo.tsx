"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import {VisualWorkspace,type WorkspaceMode} from "./visual-workspace";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {projectKac} from "@/lib/analysis/structured/visual/kac-projection";
import {initialKacDemo,kacDemoCurrent,kacDemoWarnings,kacDemoExternal,updateKacDemo} from "@/lib/analysis/structured/visual/kac-demo";
import {demoId} from "@/lib/analysis/structured/visual/preview-demo";
import {assumptionStatuses} from "@/lib/analysis/structured/brainstorm";
import type {AssumptionData} from "@/lib/analysis/structured/visual/kac-projection";
export function KacPreviewDemo({mode}:{mode:WorkspaceMode}){
 const [state,setState]=useState(initialKacDemo);
 const [reset,setReset]=useState(0);
 const [selected,setSelected]=useState(demoId(410));
 const [status,setStatus]=useState<AssumptionData["status"]>("INVALIDATED");
 const [rationale,setRationale]=useState("Synthetic network evidence shows the address is a shared gateway.");
 const [message,setMessage]=useState("");
 const warnings=useMemo(()=>kacDemoWarnings(state),[state]);
 const projection=useMemo(()=>projectSession(state.session,state.entries,kacDemoCurrent,warnings),[state,warnings]);
 const kac=useMemo(()=>projectKac(state.session,state.entries,projection,kacDemoExternal(state),kacDemoCurrent,"2026-12-04",warnings,false),[state,projection,warnings]);
 const base="/preview31-demo?method=kac&workspace=";
 const modeLinks={visual:base+"visual",records:base+"records",history:base+"history",output:base+"output"};
 const recordLinks=Object.fromEntries(state.entries.map(e=>[e.id,modeLinks.records+"#"+e.id]));
 // Remap synthetic canonical hrefs to this demo; never link fictional IDs to real projects.
 const data=kac.status==="ready"?{...kac,nodes:kac.nodes.map(n=>({...n,href:n.kind==="ASSUMPTION"||n.kind==="MATERIAL"?recordLinks[n.id.split(":")[1]]??null:n.kind==="SESSION"&&n.href==="/preview31-demo"?n.href:null})),feedback:kac.feedback.map(x=>({...x,href:null}))}:kac;
 const records=projection.status==="unavailable"?[]:projection.groups.data.records;
 const assumptions=state.entries.filter(e=>e.kind==="ASSUMPTION");
 return <section className="mx-auto max-w-[1650px] space-y-4 p-3 sm:p-5">
  <header className="card space-y-3">
   <p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1C · SYNTHETIC DEMO</p><h1 className="text-2xl font-semibold">{state.session.title}</h1>
   <p className="text-sm text-amber-200">Fictional training records only. Use the local assessment simulator to see matrix counts and dependency warnings change. No database or API writes; sample feedback is read-only.</p>
   <p className="text-xs">{state.session.question} · Demo revision {state.session.revision}</p>
   <div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href="/preview31-demo">3.1B Brainstorming</Link><Link className="citem-button-ghost" href="/preview31-demo?generic=1">3.1A Shared Workbench</Link><Link className="citem-button-ghost" href="/preview31-demo?method=qic">3.1D Information Quality</Link><Link className="citem-button-ghost" href="/preview31-demo?method=ach">3.1E Competing Hypotheses</Link><button className="citem-button-ghost" onClick={()=>{setState(initialKacDemo());setReset(k=>k+1);setSelected(demoId(410));setStatus("INVALIDATED");setMessage("");}}>Reset KAC demo</button></div>
  </header>
  {mode==="visual"&&<form className="card space-y-2" onSubmit={e=>{e.preventDefault();const next=updateKacDemo(state,selected,status,rationale);if(next){setState(next);setMessage("Local demo assessment saved · revision "+next.session.revision);}else setMessage("Invalid demo assessment; provide at least 10 characters of rationale.");}}>
   <h2 className="font-semibold">Local assessment simulator</h2><p className="text-xs text-stone-400">Change an assumption here to observe the real projection and UI without creating a real analytical revision.</p>
   <label className="block text-xs">Demo assumption<select className="field mt-1" value={selected} onChange={e=>setSelected(e.target.value)}>{assumptions.map(a=><option key={a.id} value={a.id}>{String(a.data.statement)}</option>)}</select></label>
   <label className="block text-xs">Demo assessment<select className="field mt-1" value={status} onChange={e=>setStatus(e.target.value as AssumptionData["status"])}>{assumptionStatuses.map(s=><option key={s}>{s}</option>)}</select></label>
   <label className="block text-xs">Demo rationale<textarea className="field mt-1" required minLength={10} maxLength={2000} value={rationale} onChange={e=>setRationale(e.target.value)}/></label>
   <button type="submit" className="citem-button">Save local assessment</button>{message&&<p role="status" className="text-xs text-amber-200">{message}</p>}
  </form>}
  <VisualWorkspace key={reset} projection={projection} mode={mode} modeLinks={modeLinks} recordLinks={recordLinks} kac={data}
   materialPanel={<section className="card space-y-2"><h2 className="font-semibold">Sample intelligence materials</h2>{records.filter(r=>r.kind==="MATERIAL").map(r=><Link className="block break-words text-xs text-amber-300 underline" key={r.id} href={recordLinks[r.id]}>{r.title}</Link>)}</section>}
   recordsPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic records</h2>{records.map(r=><details open id={r.id} key={r.id} className="rounded border border-stone-700 p-2"><summary className="break-words text-sm">{r.title} · Rev {r.revision}</summary><dl className="text-xs space-y-1">{r.details.map((d,i)=><div key={i}><dt className="text-stone-400">{d.label}</dt><dd className="break-words whitespace-pre-wrap">{d.value}</dd></div>)}</dl></details>)}</section>}
   historyPanel={<section className="card space-y-2"><h2 className="font-semibold">Local synthetic revision history</h2>{state.journal.map((j,i)=><p key={i} className="border border-stone-700 rounded p-2 text-sm">Rev {j.revision} · {j.statement} · {j.status}</p>)}</section>}
   materialInspector={<section className="card text-xs">Synthetic record details remain in Records mode. Return to Visual to inspect relationships.</section>}/>
 </section>;
}
