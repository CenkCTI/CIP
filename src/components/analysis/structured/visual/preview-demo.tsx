"use client";
import {useMemo,useRef,useState} from "react";
import Link from "next/link";
import {VisualWorkspace,type WorkspaceMode} from "./visual-workspace";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {projectBrainstorm} from "@/lib/analysis/structured/visual/brainstorm-projection";
import {demoCurrent,demoOrigins,demoTargets,initialDemo,saveDemoIdea} from "@/lib/analysis/structured/visual/preview-demo";
import type {DemoIdeaWriter} from "./brainstorm-visual";

export function PreviewDemo({mode,generic=false}:{mode:WorkspaceMode;generic?:boolean}){
 const [state,setState]=useState(initialDemo);
 const stateRef=useRef(state);
 const [resetKey,setResetKey]=useState(0);
 const projection=useMemo(()=>projectSession(state.session,state.entries,demoCurrent),[state]);
 const sb=useMemo(()=>projectBrainstorm(state.session,state.entries,demoTargets,projection.status==="unavailable"?[]:projection.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>({id:r.id,label:r.title,review:r.review})),demoOrigins),[state,projection]);
 const prefix="/preview31-demo?workspace=";
 const suffix=generic?"&generic=1":"";
 const modeLinks={visual:prefix+"visual"+suffix,records:prefix+"records"+suffix,history:prefix+"history"+suffix,output:prefix+"output"+suffix};
 const recordLinks=Object.fromEntries(state.entries.map(e=>[e.id,modeLinks.records+"#"+e.id]));
 const demoData=sb.status==="ready"?{...sb,conversions:sb.conversions.map(c=>({...c,href:c.destination.available?modeLinks.records+"#target-"+c.recordId:null}))}:sb;
 const writer:DemoIdeaWriter=(change,expected)=>{
  const next=saveDemoIdea(stateRef.current,change,expected,crypto.randomUUID());
  if(!next)return false;
  stateRef.current=next;setState(next);return true;
 };
 const reset=()=>{const next=initialDemo();stateRef.current=next;setState(next);setResetKey(k=>k+1);};
 const records=projection.status==="unavailable"?[]:projection.groups.data.records;
 const materials=records.filter(r=>r.kind==="MATERIAL");
 return <section className="mx-auto max-w-[1650px] space-y-4 p-3 sm:p-5">
  <header className="card space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1A / 3.1B</p><span className="rounded border border-amber-800 px-2 py-1 text-xs text-amber-300">SYNTHETIC DEMO</span></div>
   <h1 className="text-2xl font-semibold">{state.session.title}</h1>
   <p className="break-words text-sm text-stone-300">{state.session.question}</p>
   <p className="text-sm text-amber-200">Interactive training fixture. All data is fictional; edits stay in this page&apos;s memory, reset on reload, and never write to Supabase. Conversion targets are preloaded examples, not real Investigation records.</p>
   <div className="grid gap-2 sm:grid-cols-4">{[["Failed logons","147"],["Successful login","1"],["Account","svc_backup"],["Destination","SRV-FILE-01"]].map(([label,value])=><div key={label} className="rounded border border-stone-700 p-3"><p className="text-xs text-stone-400">{label}</p><p className="break-words text-lg font-semibold">{value}</p></div>)}</div>
   <p className="text-xs text-stone-400">{state.session.scope} · Demo revision {state.session.revision}</p>
   <div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href={prefix+"visual"} aria-current={!generic?"page":undefined}>3.1B Brainstorming</Link><Link className="citem-button-ghost" href={prefix+"visual&generic=1"} aria-current={generic?"page":undefined}>3.1A Shared Workbench</Link><Link className="citem-button-ghost" href="/preview31-demo?method=kac">3.1C Key Assumptions</Link><Link className="citem-button-ghost" href="/preview31-demo?method=qic">3.1D Information Quality</Link><Link className="citem-button-ghost" href="/preview31-demo?method=ach">3.1E Competing Hypotheses</Link><button type="button" className="citem-button-ghost" onClick={reset}>Reset synthetic demo</button></div>
  </header>
  <VisualWorkspace key={resetKey} projection={projection} mode={mode} modeLinks={modeLinks} recordLinks={recordLinks} brainstorm={generic?undefined:demoData} demoWriter={writer}
   materialPanel={<section className="card space-y-2"><h2 className="font-semibold">Intelligence materials</h2><p className="text-xs text-stone-400">{materials.length} fictional material references</p>{materials.map(m=><Link className="block rounded border border-stone-700 p-2 text-xs text-amber-300" key={m.id} href={recordLinks[m.id]}>{m.title} · Revision {m.revision}</Link>)}<p className="text-xs text-stone-400">Use a linked material on a board card to inspect its pinned provenance.</p></section>}
   recordsPanel={<div className="space-y-3"><section className="card space-y-2"><h2 className="font-semibold">Sample canonical records</h2><p className="text-xs text-stone-400">Read-only record details from the same synthetic entries used by the board. Edit ideas in Visual mode.</p>{records.map(r=><details open key={r.id} id={r.id} className="rounded border border-stone-700 p-2 scroll-mt-4"><summary className="cursor-pointer break-words text-sm">{r.title} · {r.kind.replaceAll("_"," ")} · Rev {r.revision}</summary><dl className="mt-2 space-y-1 text-xs">{r.details.map((d,i)=><div key={i}><dt className="text-stone-400">{d.label}</dt><dd className="whitespace-pre-wrap break-words">{d.value}</dd></div>)}</dl></details>)}</section>
   <section className="card space-y-2"><h2 className="font-semibold">Sample conversion destinations</h2>{demoData.status==="ready"&&demoData.conversions.map(c=><article key={c.id} id={"target-"+c.recordId} className="rounded border border-stone-700 p-3 scroll-mt-4"><p className="text-xs text-stone-400">{c.targetType} · {c.destination.status}</p><h3 className="break-words font-medium">{c.destination.title}</h3><p className="mt-1 break-words text-xs">{c.reason}</p><p className="text-xs text-stone-400">Pinned origin revision {c.originRevision} · {c.originalStatement}</p></article>)}</section></div>}
   historyPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic revision history</h2><p className="text-xs text-stone-400">Fixture and local demo saves; no live revision journal.</p>{state.journal.map((j,i)=><p key={i} className="rounded border border-stone-700 p-2 break-words text-sm"><span className="text-amber-300">Revision {j.revision}</span> · {j.description}</p>)}</section>}
   materialInspector={<section className="card space-y-2"><h2 className="font-semibold">Demo material inspector</h2><p className="text-xs text-stone-400">Select records in Visual mode to inspect the shared analytical inspector.</p><Link className="text-sm text-amber-300 underline" href={modeLinks.visual}>Return to visual workspace</Link></section>}/>
 </section>;
}
