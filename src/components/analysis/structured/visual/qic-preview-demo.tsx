"use client";
import {useState} from "react";
import Link from "next/link";
import {VisualWorkspace,type WorkspaceMode} from "./visual-workspace";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {projectQic,qualitySelection,type QualitySelection} from "@/lib/analysis/structured/visual/qic-projection";
import {qicDemoFixture,qicDemoReadAt,qicDemoDrill} from "@/lib/analysis/structured/visual/qic-demo";
export function QicPreviewDemo({mode}:{mode:WorkspaceMode}){
 const [narrow,setNarrow]=useState(false),[selection,setSelection]=useState<QualitySelection>(()=>qualitySelection(null,null,null,null,null));
 const f=qicDemoFixture(narrow);
 const projection=projectSession(f.session,f.entries,f.current,new Set(f.entries.filter(e=>e.kind==="QIC_DIMENSION").map(e=>e.id)));
 const data=projectQic(f.session,f.entries,projection,f.snapshot,qicDemoReadAt,selection,qicDemoDrill(f,selection));
 const base="/preview31-demo?method=qic";
 const modeLinks={visual:base+"&workspace=visual",records:base+"&workspace=records",history:base+"&workspace=history",output:base+"&workspace=output"};
 const recordLinks=Object.fromEntries(f.entries.map(e=>[e.id,modeLinks.records+"#"+e.id]));
 const records=projection.status==="unavailable"?[]:projection.groups.data.records;
 return <section className="mx-auto max-w-[1650px] space-y-4 p-3 sm:p-5">
  <header className="card space-y-3"><p className="citem-label">CİTEM · BAYKUSH · PREVIEW-3.1D · SYNTHETIC DEMO</p><h1 className="text-2xl font-semibold">{f.session.title}</h1>
   <p className="text-sm text-amber-200">Fictional quality and lineage records, not real source reviews. Local drill-down simulates the server response; no live API or database writes. Historical snapshots are read-only.</p>
   <div className="flex flex-wrap gap-2"><Link className="citem-button-ghost" href="/preview31-demo?generic=1">3.1A Shared Workbench</Link><Link className="citem-button-ghost" href="/preview31-demo">3.1B Brainstorming</Link><Link className="citem-button-ghost" href="/preview31-demo?method=kac">3.1C Key Assumptions</Link><Link className="citem-button-ghost" href="/preview31-demo?method=ach">3.1E Competing Hypotheses</Link>
    <button className="citem-button-ghost" type="button" onClick={()=>{setNarrow(v=>!v);setSelection(old=>({...old,token:null,scopeRevision:undefined,page:1}));}}>{narrow?"Restore Investigation scope":"Simulate changed evaluation scope"}</button></div>
  </header>
  <VisualWorkspace projection={projection} mode={mode} modeLinks={modeLinks} recordLinks={recordLinks} qic={data} qicBase={base} qicDemoNavigate={setSelection}
   materialPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic intelligence materials</h2>{records.filter(r=>r.kind==="MATERIAL").map(r=><Link className="block text-xs text-amber-300 underline" key={r.id} href={recordLinks[r.id]}>{r.title}</Link>)}</section>}
   recordsPanel={<section className="card space-y-2"><h2 className="font-semibold">Sample saved QIC records</h2>{records.map(r=><details open key={r.id} id={r.id} className="rounded border border-stone-700 p-2"><summary className="break-words text-sm">{r.title} · Revision {r.revision}</summary><dl className="text-xs space-y-1">{r.details.map((d,i)=><div key={i}><dt className="text-stone-400">{d.label}</dt><dd className="break-words whitespace-pre-wrap">{d.value}</dd></div>)}</dl></details>)}</section>}
   historyPanel={<section className="card space-y-2"><h2 className="font-semibold">Synthetic assessment history</h2>{f.entries.filter(e=>e.kind==="QIC_DIMENSION").map(e=><p key={e.id} className="text-sm">Revision {e.revision} · {String(e.data.dimension)} · {e.updated_at}</p>)}</section>}
   materialInspector={<section className="card text-xs">Fictional saved quality record. Use Visual or Output for the dimension inspector and historical comparison.</section>}/>
 </section>;
}
