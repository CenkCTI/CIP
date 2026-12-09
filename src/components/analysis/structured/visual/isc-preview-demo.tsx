"use client";
import {useState,useRef} from "react";
import Link from "next/link";
import {VisualWorkspace,type WorkspaceMode} from "./visual-workspace";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {initialIscDemo,projectIscDemo,appendIscDemo} from "@/lib/analysis/structured/visual/isc-demo";
import {demoCurrent} from "@/lib/analysis/structured/visual/preview-demo";
import type {ObservationInput} from "@/lib/analysis/structured/visual/isc-projection";
export function IscPreviewDemo({mode}:{mode:WorkspaceMode}){
 const [state,setState]=useState(initialIscDemo),[resetKey,setResetKey]=useState(0);
 const ref=useRef(state);
 const save=(input:ObservationInput)=>{const next=appendIscDemo(ref.current,input);if(!next)return false;ref.current=next;setState(next);return true;};
 const projection=projectSession(state.session,state.entries,demoCurrent,new Set(state.warnings.filter(w=>w.overdue||w.review_required).map(w=>w.id)));
 const data=projectIscDemo(state),base="/preview31-demo?method=isc";
 const modeLinks={visual:base+"&workspace=visual",records:base+"&workspace=records",history:base+"&workspace=history",output:base+"&workspace=output"};
 const recordLinks=Object.fromEntries(state.entries.map(e=>[e.id,modeLinks.records+"#"+e.id]));
 const records=projection.status==="unavailable"?[]:projection.groups.data.records;
 return <section className="mx-auto max-w-[1650px] space-y-4 p-3 sm:p-5"><header className="card space-y-3"><p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1F · SYNTHETIC DEMO</p><h1 className="text-2xl font-semibold">{state.session.title}</h1><p className="text-sm text-amber-200">Fictional manual observations only. Local append-only simulator, no database writes or autonomous collection. Collection feedback is a sample saved reference; creation is disabled in this demo.</p><div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href="/preview31-demo">3.1B Brainstorming</Link><Link className="citem-button-ghost" href="/preview31-demo?method=kac">3.1C Key Assumptions</Link><Link className="citem-button-ghost" href="/preview31-demo?method=qic">3.1D Information Quality</Link><Link className="citem-button-ghost" href="/preview31-demo?method=ach">3.1E Competing Hypotheses</Link><Link className="citem-button-ghost" href="/preview31-demo?method=judgment">3.1G Analytical Judgments</Link><button className="citem-button-ghost" onClick={()=>{const next=initialIscDemo();ref.current=next;setState(next);setResetKey(k=>k+1);}}>Reset ISC demo</button></div></header>
 <VisualWorkspace key={resetKey} projection={projection} mode={mode} modeLinks={modeLinks} recordLinks={recordLinks} isc={data} iscBase={base} iscDemoWriter={save}
 materialPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic monitoring materials</h2>{records.filter(r=>r.kind==="MATERIAL").map(r=><Link className="block text-xs text-amber-300 underline" key={r.id} href={recordLinks[r.id]}>{r.title}</Link>)}</section>}
 recordsPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic ISC records</h2>{records.map(r=><details key={r.id} id={r.id} className="rounded border border-stone-700 p-2"><summary className="text-xs break-words">{r.title} · Revision {r.revision}</summary><dl className="text-xs">{r.details.map((d,i)=><div key={i}><dt className="text-stone-400">{d.label}</dt><dd className="break-words whitespace-pre-wrap">{d.value}</dd></div>)}</dl></details>)}</section>}
 historyPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic immutable observation history</h2>{state.history.map(h=><p key={h.revision} className="text-xs">Definition r{h.revision} · {h.savedAt}</p>)}{state.entries.filter(e=>e.kind==="OBSERVATION").sort((a,b)=>b.revision-a.revision).map(e=><p className="text-xs" key={e.id}>Observation r{e.revision} · {e.updated_at} · {String(e.data.state)}</p>)}</section>}
 materialInspector={<p className="card text-xs">Return to Visual to inspect recorded dates, definition versions and coverage.</p>}/>
 </section>;
}
