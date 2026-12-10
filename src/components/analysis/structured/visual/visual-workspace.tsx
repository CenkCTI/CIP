"use client";

import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { OutputStudio } from "./output-studio";
import type {AnalysisEntry} from "@/lib/analysis/structured/schema";
import { sessionOutputs } from "@/lib/analysis/structured/visual/output-adapters";
import { IscVisual } from "./isc-visual";
import type { IscData, ObservationInput } from "@/lib/analysis/structured/visual/isc-projection";
import { AchVisual } from "./ach-visual";
import type { AchData, Consistency } from "@/lib/analysis/structured/visual/ach-projection";
import { QicVisual } from "./qic-visual";
import type { QicData, QualitySelection } from "@/lib/analysis/structured/visual/qic-projection";
import { KacVisual } from "./kac-visual";
import type { KacData } from "@/lib/analysis/structured/visual/kac-projection";
import { BrainstormVisual, type DemoIdeaWriter } from "./brainstorm-visual";
import type { BrainstormData } from "@/lib/analysis/structured/visual/brainstorm-projection";
import { filterRecords,graphNeighborhood,type VisualRecordSummary,type VisualState } from "@/lib/analysis/structured/visual/projection";

const RelationshipGraph=lazy(()=>import("./relationship-graph"));
export const workspaceModes=["visual","records","output","history"] as const;
export type WorkspaceMode=typeof workspaceModes[number];
const modeLabels:Record<WorkspaceMode,string>={visual:"Visual",records:"Table / Records",output:"Output",history:"History"};
const human=(value:string)=>value.replaceAll("_"," ");
const pageSize=24;

// A rendering/chunk failure must not make the canonical record workspace inaccessible.
export class GraphBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<p role="alert" className="text-sm text-amber-300">Relationship graph rendering unavailable. Use the accessible records and links below.</p>:this.props.children;}
}

class MethodBoundary extends Component<{children:ReactNode;recordsHref:string},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<section className="card" role="alert">Optional analytical visualization unavailable. <Link className="text-amber-300 underline" href={this.props.recordsHref}>Open canonical records</Link></section>:this.props.children;}
}

export function VisualWorkspace({projection,mode,modeLinks,recordLinks,materialPanel,recordsPanel,historyPanel,materialInspector,diamondPanel,killChainPanel,pyramidPanel,intrusionEntries,brainstorm,demoWriter,kac,kacFeedbackLinks={},qic,qicBase="",qicDemoNavigate,ach,achEndpoint,achDemoWriter,isc,iscBase="",iscEndpoint,iscFeedbackLinks={},iscDemoWriter}:{
  projection:VisualState;mode:WorkspaceMode;modeLinks:Record<WorkspaceMode,string>;recordLinks:Record<string,string>;
  materialPanel:ReactNode;recordsPanel:ReactNode;historyPanel:ReactNode;materialInspector:ReactNode;diamondPanel?:ReactNode;killChainPanel?:ReactNode;pyramidPanel?:ReactNode;intrusionEntries?:AnalysisEntry[];brainstorm?:BrainstormData;demoWriter?:DemoIdeaWriter;kac?:KacData;kacFeedbackLinks?:Record<string,string>;qic?:QicData;qicBase?:string;qicDemoNavigate?:(selection:QualitySelection)=>void;ach?:AchData;achEndpoint?:string;achDemoWriter?:(row:string,member:string,state:Consistency,rationale:string)=>boolean;isc?:IscData;iscBase?:string;iscEndpoint?:string;iscFeedbackLinks?:Record<string,string>;iscDemoWriter?:(input:ObservationInput)=>boolean;
}) {
  const [query,setQuery]=useState("");
  const [kind,setKind]=useState("");
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [page,setPage]=useState(1);
  const [graph,setGraph]=useState(false);
  const [left,setLeft]=useState(true);
  const [right,setRight]=useState(true);
  const [expanded,setExpanded]=useState(false);
  const [legend,setLegend]=useState(true);
  const records=useMemo(()=>projection.status==="unavailable"?[]:projection.groups.data.records,[projection]);
  const filtered=useMemo(()=>filterRecords(records,query,kind),[records,query,kind]);
  // Compatibility for old hash-only links from saved notes, reports or earlier builds.
  useEffect(()=>{
    if(mode!=="visual"||window.location.search) return;
    const id=window.location.hash.slice(1);
    if(Object.hasOwn(recordLinks,id)) window.location.replace(recordLinks[id]);
  },[mode,recordLinks]);
  const outputSource=useMemo(()=>mode==="output"?sessionOutputs(projection,{brainstorm,kac,qic,ach,isc,intrusionEntries}):null,[mode,projection,brainstorm,kac,qic,ach,isc,intrusionEntries]);
  const selected=records.find(r=>r.id===selectedId);
  const actualPage=Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)));
  const shown=filtered.slice((actualPage-1)*pageSize,actualPage*pageSize);
  const scope=useMemo(()=>!graph||projection.status==="unavailable"?null:graphNeighborhood(projection.relationships,new Set(filtered.map(r=>r.id)),selected?.id??null),[graph,projection,filtered,selected?.id]);
  const selectRecord=(id:string)=>{setSelectedId(id);setRight(true);setExpanded(false);};
  const reset=()=>{setQuery("");setKind("");setPage(1);setSelectedId(null);};
  const recordButton=(r:VisualRecordSummary)=><button type="button" className="w-full rounded border border-stone-700 p-3 text-left hover:border-amber-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 aria-pressed:border-amber-400 aria-pressed:bg-amber-900/20" key={r.id} aria-pressed={selected?.id===r.id} onClick={()=>selectRecord(r.id)}>
    <span className="block text-xs text-stone-400">{human(r.kind)} · Revision {r.revision}</span>
    <span className="mt-1 block break-words text-sm font-medium">{r.title}</span>
    {r.state&&<span className="block text-xs text-stone-300">{human(r.state)}</span>}
    {r.review==="REQUIRED"&&<span className="block text-xs font-semibold text-amber-300">Review Required</span>}
    {r.review==="UNKNOWN"&&<span className="block text-xs text-stone-400">Current review status unavailable</span>}
  </button>;
  const pager=<div className="flex flex-wrap items-center gap-2 text-xs">
    <button type="button" className="citem-button-ghost" disabled={actualPage<=1} onClick={()=>setPage(actualPage-1)}>Previous records</button>
    <span>Page {actualPage} of {Math.max(1,Math.ceil(filtered.length/pageSize))}</span>
    <button type="button" className="citem-button-ghost" disabled={actualPage*pageSize>=filtered.length} onClick={()=>setPage(actualPage+1)}>Next records</button>
  </div>;

  return <div className="min-w-0 space-y-3">
    <nav aria-label="Analytical workspace modes" className="card flex flex-wrap items-center gap-2">
      {workspaceModes.map(m=><Link className={"citem-button-ghost "+(mode===m?"border-amber-400 text-amber-300":"")} key={m} href={modeLinks[m]} aria-current={mode===m?"page":undefined}>{modeLabels[m]}</Link>)}
      <button type="button" className="citem-button-ghost" aria-expanded={left&&!expanded} onClick={()=>{if(expanded){setExpanded(false);setLeft(true);}else setLeft(!left);}}>Materials panel</button>
      <button type="button" className="citem-button-ghost" aria-expanded={right&&!expanded} onClick={()=>{if(expanded){setExpanded(false);setRight(true);}else setRight(!right);}}>Inspector panel</button>
      <button type="button" className="citem-button-ghost" aria-pressed={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?"Restore workspace":"Expand workspace"}</button>
    </nav>
    <div className="flex min-w-0 flex-col items-stretch gap-3 xl:flex-row xl:items-start">
      {left&&!expanded&&<aside aria-label="Intelligence materials" className="min-w-0 shrink-0 space-y-3 xl:w-[255px]">{materialPanel}</aside>}
      <div className="min-w-0 flex-1 space-y-3" role="region" aria-label="Analytical workbench">
        {mode==="output"&&<MethodBoundary key={"output:"+(projection.status==="unavailable"?"unavailable":projection.groups.sourceRevision)} recordsHref={modeLinks.records}><OutputStudio source={outputSource} ach={ach}/></MethodBoundary>}
        {mode==="records"?recordsPanel:mode==="history"?historyPanel:<MethodBoundary key={mode+":"+ (projection.status==="unavailable"?"unavailable":projection.groups.sourceRevision)} recordsHref={modeLinks.records}>{mode==="visual"&&(diamondPanel||killChainPanel||pyramidPanel)?diamondPanel??killChainPanel??pyramidPanel:brainstorm?<BrainstormVisual data={brainstorm} output={mode==="output"} selected={selectedId} onSelect={selectRecord} recordLinks={recordLinks} demoWriter={demoWriter}/>:kac?<KacVisual data={kac} output={mode==="output"} selected={selectedId} onSelect={selectRecord} recordLinks={recordLinks} feedbackLinks={kacFeedbackLinks}/>:qic?<QicVisual data={qic} demoNavigate={qicDemoNavigate} base={qicBase} output={mode==="output"} selected={selectedId} onSelect={selectRecord} recordLinks={recordLinks}/>:ach?<AchVisual data={ach} output={mode==="output"} onSelect={selectRecord} recordLinks={recordLinks} endpoint={achEndpoint} demoWriter={achDemoWriter}/>:isc?<IscVisual data={isc} output={mode==="output"} base={iscBase} endpoint={iscEndpoint} onSelect={selectRecord} recordLinks={recordLinks} feedbackLinks={iscFeedbackLinks} demoWriter={iscDemoWriter}/>:<section className="card min-w-0 space-y-3">
          <h2 className="font-semibold">{mode==="output"?"Analytical output preview":"Visual analytical workbench"}</h2>
          {projection.status==="unavailable"?<p role="alert" className="text-sm text-amber-300">{projection.message} <Link href={modeLinks.records} className="underline">Open records</Link></p>:<>
            <p className="text-xs text-stone-400">Live session revision {projection.groups.sourceRevision} · {records.length} active session records. This is not a measure of analytical quality.</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-xs">Search records<input className="field mt-1" value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label>
              <label className="text-xs">Record type<select className="field mt-1" value={kind} onChange={e=>{setKind(e.target.value);setPage(1);}}>
                <option value="">All types</option>{projection.groups.data.groups.map(g=><option key={g.kind} value={g.kind}>{human(g.kind)}</option>)}
              </select></label>
              <button type="button" className="citem-button-ghost" onClick={reset}>Reset filters</button>
              <button type="button" className="citem-button-ghost" aria-expanded={legend} onClick={()=>setLegend(!legend)}>Legend</button>
              {mode==="visual"&&<><button type="button" className="citem-button-ghost" aria-pressed={!graph} onClick={()=>setGraph(false)}>Record groups</button>
                <button type="button" className="citem-button-ghost" aria-pressed={graph} onClick={()=>setGraph(true)}>Relationships</button>
                <Link className="citem-button-ghost" href={modeLinks.output}>Create output preview</Link></>}
            </div>
            {legend&&<div className="rounded border border-stone-700 p-2 text-xs text-stone-300">
              <p>Each card represents one saved session record. Relationship labels describe explicit stored references, not causal inference or corroboration.</p>
              <p>Review Required is a recorded or detected dependency warning; unavailable is not an empty or negative assessment.</p>
            </div>}
            {projection.status==="empty"?<p className="text-sm text-stone-400">No active analytical records. <Link href={modeLinks.records} className="text-amber-300 underline">Add records</Link></p>
              :!filtered.length?<p role="status" className="text-sm text-stone-400">No records match these filters.</p>
              :mode==="output"?<>
                <dl className="space-y-2 break-words text-sm">
                  <div><dt className="font-semibold">Title</dt><dd>{projection.groups.title}</dd></div>
                  <div><dt className="font-semibold">Analytical question</dt><dd>{projection.groups.question}</dd></div>
                  <div><dt className="font-semibold">Scope</dt><dd>{projection.groups.scope||"Not specified"}</dd></div>
                  <div><dt className="font-semibold">Included records</dt><dd>{filtered.length} of {records.length} · {kind?human(kind):"All types"}{query?" · Search: "+query:""}</dd></div>
                </dl>
                <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-xs">
                  <caption className="mb-2 text-left">Live structured summary; not a frozen output or external export.</caption>
                  <thead><tr className="border-b border-stone-700"><th scope="col" className="p-2">Record</th><th scope="col" className="p-2">Type</th><th scope="col" className="p-2">Revision</th><th scope="col" className="p-2">State</th></tr></thead>
                  <tbody>{shown.map(r=><tr key={r.id} className="border-b border-stone-800"><td className="min-w-40 break-words p-2"><button type="button" className="text-left text-amber-300 underline" onClick={()=>selectRecord(r.id)}>{r.title}</button></td><td className="p-2">{human(r.kind)}</td><td className="p-2">{r.revision}</td><td className="p-2">{r.state?human(r.state):"Not applicable"}</td></tr>)}</tbody>
                </table></div>{pager}
                <h3 className="text-sm font-semibold">Limitations</h3><ul className="list-disc space-y-1 pl-5 text-xs text-stone-300">{projection.groups.limitations.map((l,i)=><li key={i}>{l}</li>)}</ul>
                <p className="text-xs text-stone-400">Use Create Analytical Output above for portable files. Open History for persistent frozen snapshots of exact saved revisions.</p>
              </>:graph&&scope?<>
                <p className="text-xs text-stone-400">{scope.nodes.length} of {scope.visibleCount} matching records shown · {scope.edges.length} explicit links{scope.focused?" · Selected record and direct neighbors":""}. {scope.omitted?scope.omitted+" matching records outside this graph scope.":""} {scope.omittedEdges?scope.omittedEdges+" additional links omitted from this bounded graph.":""} {projection.relationships.data.omittedLinks?projection.relationships.data.omittedLinks+" links outside the bounded session projection; inspect original records.":""} {projection.relationships.data.unresolvedLinks?projection.relationships.data.unresolvedLinks+" unresolved stored references across the session.":""}</p>
                {scope.focused&&<button type="button" className="citem-button-ghost" onClick={()=>setSelectedId(null)}>Clear graph focus</button>}
                <GraphBoundary key={scope.nodes.map(n=>n.id).join(":")}><Suspense fallback={<p role="status">Loading relationship graph…</p>}><RelationshipGraph records={scope.nodes} links={scope.edges} selected={selected?.id??null} onSelect={selectRecord}/></Suspense></GraphBoundary>
                <details open><summary className="cursor-pointer text-sm font-medium">Accessible graph records and links</summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">{scope.nodes.map(recordButton)}</div>
                  <ul className="mt-2 max-h-64 space-y-1 overflow-auto text-xs text-stone-300">{scope.edges.map(e=><li key={e.from+e.role+e.to} className="break-words">{scope.nodes.find(r=>r.id===e.from)?.title} → {human(e.role)} → {scope.nodes.find(r=>r.id===e.to)?.title}</li>)}</ul>
                  {!scope.edges.length&&<p className="text-xs text-stone-400">No explicit links between displayed records.</p>}
                </details>
              </>:<>
                <p role="status" className="text-xs text-stone-400">Showing {(actualPage-1)*pageSize+1}–{Math.min(actualPage*pageSize,filtered.length)} of {filtered.length} matching records</p>
                {projection.groups.data.groups.map(g=>{
                  const matching=filtered.filter(r=>r.kind===g.kind);
                  const pageRecords=shown.filter(r=>r.kind===g.kind);
                  return matching.length?<details key={g.kind} open className="rounded border border-stone-700 p-2">
                    <summary className="cursor-pointer text-sm font-semibold">{human(g.kind)} · {matching.length} of {g.recordIds.length}</summary>
                    {pageRecords.length?<div className="mt-2 grid gap-2 sm:grid-cols-2">{pageRecords.map(recordButton)}</div>:<p className="mt-1 text-xs text-stone-400">Records on another page.</p>}
                  </details>:null;
                })}{pager}
              </>}
          </>}
        </section>}</MethodBoundary>}
      </div>
      {right&&!expanded&&<aside aria-label="Analytical inspector" className="min-w-0 shrink-0 space-y-3 xl:w-[300px]">
        {mode==="records"||mode==="history"?materialInspector:<section className="card min-w-0 space-y-3">
          <h2 className="font-semibold">Analytical inspector</h2>
          {!selected?<p className="text-sm text-stone-400">Select a record to inspect its saved revision and explicit references.</p>:<>
            <p className="break-words font-medium">{selected.title}</p>
            <p className="text-xs text-stone-400">{human(selected.kind)} · Saved revision {selected.revision}</p>
            {!filtered.some(r=>r.id===selected.id)&&<p className="text-xs text-stone-400">Selected record is outside the current presentation filters.</p>}
            {selected.state&&<p className="text-sm">{human(selected.state)}</p>}
            {selected.review==="REQUIRED"&&<p className="text-sm font-semibold text-amber-300">Review Required</p>}
            {selected.review==="UNKNOWN"&&<p className="text-xs text-amber-300">Current review status unavailable</p>}
            {selected.review==="NO_CHANGE_RECORDED"&&<p className="text-xs text-stone-300">No change detected in material basis</p>}
            <dl className="space-y-2">{selected.details.map((d,i)=><div key={i}><dt className="text-xs font-medium text-stone-400">{d.label}</dt><dd className="whitespace-pre-wrap break-words text-sm">{d.value}</dd></div>)}</dl>
            {projection.status!=="unavailable"&&<div className="space-y-1"><h3 className="text-xs font-semibold">Explicit session references</h3>
              {projection.relationships.data.edges.filter(e=>e.from===selected.id||e.to===selected.id).slice(0,24).map(e=>{
                const other=records.find(r=>r.id===(e.from===selected.id?e.to:e.from));
                return other?<button type="button" key={e.from+e.role+e.to} className="block break-words text-left text-xs text-amber-300 underline" onClick={()=>selectRecord(other.id)}>{e.from===selected.id?"Outgoing":"Incoming"} · {human(e.role)} · {other.title}</button>:null;
              })}
              {projection.relationships.data.omittedLinks>0&&<p className="text-xs text-stone-400">This session has additional unprojected references; inspect the original record for its full basis.</p>}
              {projection.relationships.data.edges.filter(e=>e.from===selected.id||e.to===selected.id).length>24&&<p className="text-xs text-stone-400">First 24 links shown; use the relationship or records view for more context.</p>}
              {!projection.relationships.data.edges.some(e=>e.from===selected.id||e.to===selected.id)&&<p className="text-xs text-stone-400">No resolved explicit link in the displayed session projection.</p>}
            </div>}
            <Link href={recordLinks[selected.id]??modeLinks.records} className="citem-button-ghost inline-block">{selected.kind==="OBSERVATION"||selected.kind==="CONVERSION"?"Open saved record":"Open record and editing controls"}</Link>
          </>}
        </section>}
      </aside>}
    </div>
  </div>;
}
