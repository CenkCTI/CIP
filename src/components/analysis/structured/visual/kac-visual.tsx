"use client";
import {Component,lazy,Suspense,useMemo,useState,type ReactNode} from "react";
import Link from "next/link";
import {criticalities,assumptionStatuses,necessities} from "@/lib/analysis/structured/brainstorm";
import {defaultKacFilters,filterAssumptions,matrixCounts,dependencyNeighborhood,directAssumptionLinks,needsValidation,kacNodeKey,type KacData,type KacReady,type KacFilters,type Assumption,type DependencyNode} from "@/lib/analysis/structured/visual/kac-projection";
const Graph=lazy(()=>import("./kac-graph"));
const names=["Criticality × Assessment Matrix","Assumption Dependency Map","Critical Assumption Register","Validation Tracker","Validation and Impact Summary"] as const;
const human=(s:string)=>s.replaceAll("_"," ");
const pageSize=20;
class GraphBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p role="alert">Graph unavailable. Use the accessible dependency list below.</p>:this.props.children;}
}
export function KacVisual({data,output,selected,onSelect,recordLinks,feedbackLinks}:{data:KacData;output:boolean;selected:string|null;onSelect:(id:string)=>void;recordLinks:Record<string,string>;feedbackLinks:Record<string,string>}){
 if(data.status==="unavailable")return <p role="alert" className="card text-amber-300">{data.message}</p>;
 return <Workspace data={data} output={output} selected={selected} onSelect={onSelect} recordLinks={recordLinks} feedbackLinks={feedbackLinks}/>;
}
function Workspace({data,output,selected,onSelect,recordLinks,feedbackLinks}:{data:KacReady;output:boolean;selected:string|null;onSelect:(id:string)=>void;recordLinks:Record<string,string>;feedbackLinks:Record<string,string>}){
 const [view,setView]=useState<typeof names[number]>(names[0]);
 const active=output&&view==="Validation Tracker"?"Validation and Impact Summary":view;
 const [filters,setFilters]=useState<KacFilters>(defaultKacFilters);
 const [cell,setCell]=useState<{criticality:string;status:string}|null>(null);
 const [page,setPage]=useState(1);
 const [nodeId,setNodeId]=useState<string|null>(null);
 const filtered=useMemo(()=>filterAssumptions(data.assumptions,filters),[data.assumptions,filters]);
 const matrix=matrixCounts(filtered);
 const chosen=data.assumptions.find(a=>a.id===selected);
 const selectedNode=data.nodes.find(n=>n.id===nodeId);
 const focus=chosen&&filtered.some(a=>a.id===chosen.id)?chosen.id:null;
 const graph=useMemo(()=>dependencyNeighborhood(data,focus,new Set(filtered.map(a=>a.id))),[data,focus,filtered]);
 const list=filtered.filter(a=>active==="Critical Assumption Register"?a.data.criticality==="CRITICAL":active==="Validation Tracker"?needsValidation(a):active===names[0]&&cell?a.data.criticality===cell.criticality&&a.data.status===cell.status:true);
 const actualPage=Math.min(page,Math.max(1,Math.ceil(list.length/pageSize)));
 const shown=list.slice((actualPage-1)*pageSize,actualPage*pageSize);
 const update=(k:keyof KacFilters,v:string)=>{setFilters(old=>({...old,[k]:v}));setCell(null);setPage(1);};
 const select=(a:Assumption)=>{setNodeId(null);onSelect(a.id);};
 const pickNode=(id:string)=>{setNodeId(id);const a=data.assumptions.find(a=>kacNodeKey("ASSUMPTION",a.id)===id);if(a)onSelect(a.id);};
 const filter=(label:string,k:keyof KacFilters,values:readonly string[])=><label className="text-xs">{label}<select className="field mt-1" value={filters[k]} onChange={e=>update(k,e.target.value)}><option value="">All</option>{values.map(v=><option key={v} value={v}>{human(v)}</option>)}</select></label>;
 const linkNode=(node:DependencyNode)=>node.href?<Link className="break-words text-xs text-amber-300 underline" href={node.href}>{node.title}</Link>:<span className="break-words text-xs">{node.title}</span>;
 const pager=<div className="flex flex-wrap gap-2 items-center text-xs"><button className="citem-button-ghost" disabled={actualPage<=1} onClick={()=>setPage(actualPage-1)}>Previous assumptions</button><span>Page {actualPage} / {Math.max(1,Math.ceil(list.length/pageSize))}</span><button className="citem-button-ghost" disabled={actualPage*pageSize>=list.length} onClick={()=>setPage(actualPage+1)}>Next assumptions</button></div>;
 const details=(a:Assumption)=><article key={a.id} className={"min-w-0 space-y-2 rounded border p-3 "+(selected===a.id?"border-amber-400":"border-stone-700")}>
  <button type="button" className="block w-full text-left break-words text-sm font-medium hover:underline" aria-pressed={selected===a.id} onClick={()=>select(a)}>{a.data.statement}</button>
  <p className="text-xs">{a.data.criticality} · {a.data.status} · {a.data.necessity} · Rev {a.revision}</p>
  {a.review==="REQUIRED"&&<p className="text-xs text-amber-300 font-semibold">Review Required</p>}{a.review==="UNKNOWN"&&<p className="text-xs text-stone-400">Current review status unavailable</p>}
  <p className="text-xs text-stone-400">Review date: {a.data.reviewOn??"Not scheduled"} · {human(a.dateState)}</p>
  <p className="whitespace-pre-wrap break-words text-xs">{a.data.rationale}</p>
  {(active==="Validation Tracker"||active==="Validation and Impact Summary"||active==="Critical Assumption Register")&&<><p className="whitespace-pre-wrap break-words text-xs">Validation plan: {a.data.plan||"Not recorded"}</p><p className="whitespace-pre-wrap break-words text-xs">Impact if false: {a.data.impact||"Not recorded"}</p>{data.feedback.filter(x=>x.originId===a.id).map(x=><p key={x.id} className="text-xs break-words">{human(x.type)} · {x.href?<Link className="text-amber-300 underline" href={x.href}>{x.title}</Link>:x.title} · {x.status}</p>)}</>}
  {!output&&<div className="flex flex-wrap gap-2">{recordLinks[a.id]&&<Link className="text-xs text-amber-300 underline" href={recordLinks[a.id]}>Edit assumption</Link>}{feedbackLinks[a.id]&&<Link className="text-xs text-amber-300 underline" href={feedbackLinks[a.id]}>Create or link collection feedback</Link>}</div>}
 </article>;
 return <section className="card min-w-0 space-y-3">
  <h2 className="font-semibold">{output?"Key Assumptions Check outputs":"Key Assumptions Visual Workbench"}</h2>
  <nav aria-label="KAC views" className="flex flex-wrap gap-2">{names.filter(n=>!output||n!=="Validation Tracker").map(n=><button type="button" key={n} className="citem-button-ghost" aria-pressed={active===n} onClick={()=>{setView(n);setPage(1);setCell(null);setNodeId(null);}}>{n}</button>)}</nav>
  <h3 className="font-semibold text-sm">{active}</h3>
  <p className="break-words whitespace-pre-wrap text-sm">{data.session.question}</p>
  <p className="text-xs text-stone-400 break-words">Scope: {data.session.scope||"Not specified"} · Session revision {data.session.revision} · Review date reference {data.asOf} (UTC)</p>
  <p className="text-xs text-amber-200 whitespace-pre-wrap break-words">Limitations: {data.session.limitations||"No analyst limitations recorded."}</p>
  <p className="text-xs text-stone-400">Supported is an analyst assessment, not proof. Criticality is categorical, not a numerical risk score. An invalidated assumption does not automatically invalidate connected judgments.</p>
  {output&&<p className="text-xs text-stone-400">Live output preview only. Selected scope: {filters.query||"all assumption text"} · {filters.criticality||"all criticalities"} · {filters.necessity||"all necessities"} · {filters.status||"all assessments"} · {filters.review||"all review states"} · {filters.date||"all review dates"} · {filters.hypothesis?(data.nodes.find(n=>n.id===kacNodeKey("HYPOTHESIS",filters.hypothesis))?.title??"Unavailable hypothesis"):"all hypotheses"}. No frozen artifact or export.</p>}
  {data.warnings.map(w=><p key={w} role="alert" className="text-xs text-amber-300">{w}</p>)}
  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
   <label className="text-xs">Search assumptions<input className="field mt-1" maxLength={100} value={filters.query} onChange={e=>update("query",e.target.value)}/></label>
   {filter("Criticality","criticality",criticalities)}{filter("Necessity","necessity",necessities)}{filter("Assessment","status",assumptionStatuses)}{filter("Review Required","review",["REQUIRED","NO_CHANGE_RECORDED","UNKNOWN"])}{filter("Review date","date",["OVERDUE","DUE_TODAY","UPCOMING","NOT_SCHEDULED"])}
   <label className="text-xs">Linked hypothesis<select className="field mt-1" value={filters.hypothesis} onChange={e=>update("hypothesis",e.target.value)}><option value="">All</option>{[...new Set(data.assumptions.flatMap(a=>a.data.hypothesisId?[a.data.hypothesisId]:[]))].map(id=><option key={id} value={id}>{data.nodes.find(n=>n.id===kacNodeKey("HYPOTHESIS",id))?.title??"Unavailable hypothesis"}</option>)}</select></label>
  </div>
  <div className="flex flex-wrap gap-2 items-center"><p role="status" className="text-xs">{filtered.length} of {data.assumptions.length} active assumptions</p><button className="citem-button-ghost" onClick={()=>{setFilters(defaultKacFilters);setPage(1);setCell(null);}}>Reset assumption filters</button></div>
  {active===names[0]&&<><div className="overflow-x-auto"><table className="w-full min-w-[420px] text-xs text-center"><caption className="sr-only">Criticality by assessment counts</caption><thead><tr><th className="p-2 text-left">Criticality</th>{assumptionStatuses.map(s=><th key={s} className="p-2">{s}</th>)}</tr></thead><tbody>{[...matrix].reverse().map(row=><tr key={row.criticality}><th className="p-2 text-left">{row.criticality}</th>{row.cells.map(c=><td key={c.status} className="p-1"><button type="button" aria-label={row.criticality+" "+c.status+" "+c.count+" assumptions"} aria-pressed={cell?.criticality===row.criticality&&cell.status===c.status} className={"w-full rounded border p-3 font-semibold aria-pressed:ring-2 aria-pressed:ring-amber-400 "+(c.count&&row.criticality==="CRITICAL"&&c.status!=="SUPPORTED"?"border-amber-500 bg-amber-900/30 text-amber-200":"border-stone-700 bg-stone-900/40")} onClick={()=>{setCell({criticality:row.criticality,status:c.status});setPage(1);}}>{c.count}{c.count>0&&row.criticality==="CRITICAL"&&c.status!=="SUPPORTED"&&<span className="block text-[10px]">Attention</span>}</button></td>)}</tr>)}</tbody></table></div>
  {cell&&<div className="flex items-center gap-2 text-xs"><span>Selected cell: {cell.criticality} / {cell.status}</span><button className="citem-button-ghost" onClick={()=>{setCell(null);setPage(1);}}>Clear cell selection</button></div>}</>}
  {active==="Assumption Dependency Map"&&<><label className="text-xs block">Focus assumption<select className="field mt-1" value={focus??""} onChange={e=>{setNodeId(null);onSelect(e.target.value);}}><option value="">Session overview</option>{filtered.map(a=><option key={a.id} value={a.id}>{a.data.statement}</option>)}</select></label>
   <p className="text-xs text-stone-400">Explicit relationship roles only. Judgment → Session represents session basis; it is not a direct judgment → assumption link. Overview shows up to 24 assumptions; select one for its bounded neighborhood. Review warnings are canonical recorded states, not inferred along paths. {graph.omittedNodes} omitted nodes · {graph.omittedEdges} omitted edges.</p>
   <GraphBoundary key={graph.nodes.map(n=>n.id).join("|")}><Suspense fallback={<p role="status">Loading dependency map…</p>}><Graph nodes={graph.nodes} links={graph.edges} onSelect={pickNode}/></Suspense></GraphBoundary>
   {selectedNode&&<div className="rounded border border-stone-700 p-2 text-xs"><p>{human(selectedNode.kind)} · {selectedNode.status??"No lifecycle status"} · {human(selectedNode.review)}</p>{linkNode(selectedNode)}</div>}
   <details open><summary className="cursor-pointer text-xs">Accessible relationship list</summary><ul className="max-h-72 overflow-auto space-y-1 text-xs">{graph.edges.map(e=><li key={e.from+e.role+e.to} className="break-words">{graph.nodes.find(n=>n.id===e.from)?.title} → {human(e.role)} → {graph.nodes.find(n=>n.id===e.to)?.title}</li>)}</ul><div className="grid gap-1 sm:grid-cols-2">{graph.nodes.map(n=><button key={n.id} className="text-left break-words text-xs text-amber-300 underline" onClick={()=>pickNode(n.id)}>{human(n.kind)} · {n.title}</button>)}</div></details></>}
  {chosen&&<section aria-label="Impact inspector" className="space-y-2 rounded border border-amber-800 p-3"><h4 className="font-semibold text-sm">Impact Inspector · Revision {chosen.revision}</h4><p className="break-words text-sm">{chosen.data.statement}</p><p className="text-xs">{chosen.data.necessity} · {chosen.data.criticality} · {chosen.data.status} · {human(chosen.review)}</p>{!focus&&<p className="text-xs text-amber-300">Selected assumption outside current filters.</p>}
   {[["Assessment rationale",chosen.data.rationale],["Invalidating conditions",chosen.data.invalidating],["Impact if false",chosen.data.impact],["Validation plan",chosen.data.plan],["Review date",chosen.data.reviewOn??"Not scheduled"]].map(([label,value])=><div key={label}><p className="text-xs font-semibold">{label}</p><p className="text-xs whitespace-pre-wrap break-words">{value||"Not recorded"}</p></div>)}
   <p className="text-xs text-stone-400">Pinned hypothesis version: {chosen.hypothesisVersion??"None"} · Pinned related session revision: {chosen.sessionRevision??"None"}</p>
   <h5 className="text-xs font-semibold">Explicit linked records</h5><ul className="space-y-1 max-h-72 overflow-auto">{directAssumptionLinks(data,chosen.id).map(({role,node})=><li key={role+node.id} className="text-xs break-words">{human(role)} · {linkNode(node)} · {node.status?human(node.status)+" · ":""}{human(node.review)}</li>)}</ul>
   <h5 className="text-xs font-semibold">Session-mediated judgment basis (not direct assumption dependency)</h5><ul className="space-y-1 text-xs">{dependencyNeighborhood(data,chosen.id,new Set([chosen.id])).edges.filter(e=>e.role==="JUDGMENT_SESSION_BASIS").map(e=>{const n=data.nodes.find(n=>n.id===e.from)!;return <li key={e.from+e.to}>{linkNode(n)} via {data.nodes.find(n=>n.id===e.to)?.title} · {human(n.review)}</li>;})}</ul>
   {!output&&<div className="flex flex-wrap gap-2">{recordLinks[chosen.id]&&<Link className="citem-button-ghost" href={recordLinks[chosen.id]}>Open canonical editor</Link>}{feedbackLinks[chosen.id]&&<Link className="citem-button-ghost" href={feedbackLinks[chosen.id]}>Create or link collection feedback</Link>}</div>}
  </section>}
  {active!=="Assumption Dependency Map"&&<><h4 className="text-sm font-semibold">{list.length} assumptions in this view</h4>{!list.length&&<p className="text-xs text-stone-400">No matching assumptions.</p>}{active==="Validation and Impact Summary"&&<p className="text-xs text-stone-400">Requiring validation or review: {filtered.filter(needsValidation).length} · Critical untested: {filtered.filter(a=>a.data.criticality==="CRITICAL"&&a.data.status==="UNTESTED").length} · Challenged: {filtered.filter(a=>a.data.status==="CHALLENGED").length} · Invalidated: {filtered.filter(a=>a.data.status==="INVALIDATED").length} · Overdue: {filtered.filter(a=>a.dateState==="OVERDUE").length}</p>}<div className="grid gap-2 sm:grid-cols-2">{shown.map(details)}</div>{pager}</>}
 </section>;
}
