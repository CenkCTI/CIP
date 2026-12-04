"use client";
import {useState,useRef} from "react";
import Link from "next/link";
import {VisualWorkspace,type WorkspaceMode} from "./visual-workspace";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {initialAchDemo,projectAchDemo,editAchDemo} from "@/lib/analysis/structured/visual/ach-demo";
import {demoCurrent} from "@/lib/analysis/structured/visual/preview-demo";
import type {Consistency} from "@/lib/analysis/structured/visual/ach-projection";
export function AchPreviewDemo({mode}:{mode:WorkspaceMode}){
 const [state,setState]=useState(()=>initialAchDemo()),[nearLimit,setNearLimit]=useState(false),[resetKey,setResetKey]=useState(0);
 const stateRef=useRef(state);
 const reset=(near:boolean)=>{const next=initialAchDemo(near);stateRef.current=next;setState(next);setNearLimit(near);setResetKey(k=>k+1);};
 const save=(row:string,member:string,assessment:Consistency,rationale:string)=>{const next=editAchDemo(stateRef.current,row,member,assessment,rationale);if(!next)return false;stateRef.current=next;setState(next);return true;};
 const projection=projectSession(state.session,state.entries,demoCurrent,new Set(state.warnings.filter(w=>w.review_required).map(w=>w.id)));
 const data=projectAchDemo(state);
 const base="/preview31-demo?method=ach&workspace=";
 const modeLinks={visual:base+"visual",records:base+"records",history:base+"history",output:base+"output"};
 const recordLinks=Object.fromEntries(state.entries.map(e=>[e.id,modeLinks.records+"#"+e.id]));
 const records=projection.status==="unavailable"?[]:projection.groups.data.records;
 return <section className="mx-auto max-w-[1650px] space-y-4 p-3 sm:p-5"><header className="card space-y-3"><p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1E · SYNTHETIC DEMO</p><h1 className="text-2xl font-semibold">{state.session.title}</h1><p className="text-sm text-amber-200">Fictional training records only. Cell edits and sensitivity exclusions remain local. No API or database writes. No automatic winning hypothesis.</p><div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href="/preview31-demo?generic=1">3.1A Shared Workbench</Link><Link className="citem-button-ghost" href="/preview31-demo">3.1B Brainstorming</Link><Link className="citem-button-ghost" href="/preview31-demo?method=kac">3.1C Key Assumptions</Link><Link className="citem-button-ghost" href="/preview31-demo?method=qic">3.1D Information Quality</Link><Link className="citem-button-ghost" href="/preview31-demo?method=isc">3.1F Indicators &amp; Signposts</Link><button className="citem-button-ghost" onClick={()=>reset(!nearLimit)}>{nearLimit?"Restore 3 × 6 demo":"Load 8 × 40 matrix"}</button><button className="citem-button-ghost" onClick={()=>reset(nearLimit)}>Reset ACH demo</button></div></header>
 <VisualWorkspace key={resetKey} projection={projection} mode={mode} modeLinks={modeLinks} recordLinks={recordLinks} ach={data} achDemoWriter={save}
 materialPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic materials</h2>{records.filter(r=>r.kind==="MATERIAL").map(r=><Link className="block text-xs text-amber-300 underline" key={r.id} href={recordLinks[r.id]}>{r.title}</Link>)}</section>}
 recordsPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic ACH records</h2>{records.map(r=><details key={r.id} id={r.id} className="rounded border border-stone-700 p-2"><summary className="text-xs break-words">{r.title} · Revision {r.revision}</summary><dl className="space-y-1 text-xs">{r.details.map((d,i)=><div key={i}><dt className="text-stone-400">{d.label}</dt><dd className="whitespace-pre-wrap break-words">{d.value}</dd></div>)}</dl></details>)}</section>}
 historyPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic assessment history</h2>{state.journal.map((j,i)=><p key={i} className="text-xs">Revision {j.revision} · {j.label}</p>)}</section>}
 materialInspector={<p className="card text-xs">Return to Visual to inspect assessment, evidence and hypothesis context.</p>}/>
 </section>;
}
