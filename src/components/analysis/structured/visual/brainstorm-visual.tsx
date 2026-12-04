"use client";
import {Component,lazy,Suspense,useMemo,useRef,useState,type ReactNode,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {ideaCategories,ideaStatuses,conversionTargets} from "@/lib/analysis/structured/brainstorm";
import {affinityMap,categoryCounts,decisionCounts,filterIdeas,groupIdeas,ideaChange,newIdea,type BrainstormData,type Idea,type IdeaData,type MapNode} from "@/lib/analysis/structured/visual/brainstorm-projection";
const Graph=lazy(()=>import("./affinity-graph"));
const names=["Quick Idea Board","Affinity Board","Affinity Map","Decision Board","Conversion Map","Structured Brainstorming Summary"] as const;
const outputNames=["Affinity Map","Decision Board","Conversion Map","Structured Brainstorming Summary"] as const;
const human=(x:string)=>x.replaceAll("_"," ");
const groupName=(x:string)=>x||"Ungrouped";
const pageSize=24;
class MapBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p role="alert">Map unavailable. Use the accessible nodes and relationships below.</p>:this.props.children;}
}
type Ready=Extract<BrainstormData,{status:"ready"}>;
// Optional in-memory writer is exclusively supplied by the isolated preview demo.
export type DemoIdeaWriter=(change:ReturnType<typeof ideaChange>,expected:number)=>boolean;
export function BrainstormVisual({data,output,selected,onSelect,recordLinks,demoWriter}:{data:BrainstormData;output:boolean;selected:string|null;onSelect:(id:string)=>void;recordLinks:Record<string,string>;demoWriter?:DemoIdeaWriter}){
 if(data.status==="unavailable")return <p role="alert" className="card text-amber-300">{data.message}</p>;
 return <Board data={data} output={output} selected={selected} onSelect={onSelect} recordLinks={recordLinks} demoWriter={demoWriter}/>;
}
function Board({data,output,selected,onSelect,recordLinks,demoWriter}:{data:Ready;output:boolean;selected:string|null;onSelect:(id:string)=>void;recordLinks:Record<string,string>;demoWriter?:DemoIdeaWriter}){
 const router=useRouter();
 const [view,setView]=useState<typeof names[number]>("Quick Idea Board");
 const active=output&&!outputNames.some(n=>n===view)?"Affinity Map":view;
 const [query,setQuery]=useState(""),[category,setCategory]=useState(""),[status,setStatus]=useState("");
 const [page,setPage]=useState(1),[focus,setFocus]=useState<string|null>(null),[mapPage,setMapPage]=useState(0);
 const [statement,setStatement]=useState(""),[group,setGroup]=useState(""),[initialCategory,setInitialCategory]=useState<IdeaData["category"]>("OTHER");
 const [message,setMessage]=useState<{error:boolean;text:string}|null>(null);
 const [pending,setPending]=useState(false),[awaitRevision,setAwaitRevision]=useState<number|null>(null);
 const lock=useRef(false);
 const dragged=useRef<string|null>(null);
 const retry=useRef<{key:string;id:string}|null>(null);
 const [uncertain,setUncertain]=useState(false),[conflict,setConflict]=useState(false);
 const readOnly=output||data.session.archived;
 const busy=pending||(awaitRevision!==null&&data.session.revision<awaitRevision);
 const ideas=useMemo(()=>filterIdeas(data.ideas,query,category,status),[data.ideas,query,category,status]);
 const counts=decisionCounts(data.ideas),filteredCounts=decisionCounts(ideas),categories=categoryCounts(ideas);
 const groups=groupIdeas(ideas),allGroups=groupIdeas(data.ideas);
 const currentPage=Math.min(page,Math.max(1,Math.ceil(ideas.length/pageSize)));
 const shown=ideas.slice((currentPage-1)*pageSize,currentPage*pageSize);
 const graph=useMemo(()=>affinityMap(data,ideas,focus,mapPage*pageSize),[data,ideas,focus,mapPage]);
 const picked=data.ideas.find(i=>i.id===selected);
 const conversions=data.conversions.filter(c=>ideas.some(i=>i.id===c.originId)||(!query&&!category&&!status&&!data.ideas.some(i=>i.id===c.originId)));
 const [conversionPage,setConversionPage]=useState(1);
 const cp=Math.min(conversionPage,Math.max(1,Math.ceil(conversions.length/pageSize)));
 const select=(id:string)=>onSelect(id);
 const switchView=(v:typeof names[number])=>{setView(v);setPage(1);setFocus(null);setMapPage(0);setConversionPage(1);};
 async function save(idea:Idea|undefined,next:IdeaData){
  if(readOnly||busy||lock.current||conflict)return false;
  let change;
  try{change=ideaChange(idea,next);}catch{setMessage({error:true,text:"Check the idea fields. Evaluated ideas require at least 10 characters of rationale."});return false;}
  if(demoWriter){
   // No fetch, router refresh, database call, or browser storage in demo mode.
   const saved=demoWriter(change,data.session.revision);
   setMessage({error:!saved,text:saved?"Saved locally in demo memory.":"Demo save rejected; select the current record and retry."});
   return saved;
  }
  const body={sessionId:data.session.id,expected:data.session.revision,change};
  const key=JSON.stringify(body);
  if(uncertain&&retry.current?.key!==key){setMessage({error:true,text:"Previous save outcome is uncertain. Retry the same action or reload before another change."});return false;}
  if(retry.current?.key!==key)retry.current={key,id:crypto.randomUUID()};
  lock.current=true;setPending(true);setMessage(null);
  try{
   const response=await fetch("/api/projects/"+data.session.projectId+"/analysis/sessions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,requestId:retry.current.id})});
   const result=await response.json();
   if(!response.ok){
    if(response.status===409){setConflict(true);setUncertain(true);setMessage({error:true,text:"Session changed. Reload and reconcile before saving. No local changes were applied."});return false;}
    if(response.status>=500){setUncertain(true);setMessage({error:true,text:"Storage outcome uncertain. Retry the same action or reload."});return false;}
    retry.current=null;setUncertain(false);setMessage({error:true,text:typeof result.error==="string"?result.error:"Save rejected."});return false;
   }
   if(!Number.isInteger(result.revision)||result.revision<=data.session.revision){setUncertain(true);setMessage({error:true,text:"Unexpected save receipt. Reload and reconcile."});return false;}
   retry.current=null;setUncertain(false);setAwaitRevision(result.revision);
   setMessage({error:false,text:"Saved. Refreshing canonical records…"});router.refresh();return true;
  }catch{setUncertain(true);setMessage({error:true,text:"Connection interrupted. Retry the same save or reload; no local changes were applied."});return false;}
  finally{lock.current=false;setPending(false);}
 }
 async function create(e:FormEvent){e.preventDefault();if(await save(undefined,newIdea(statement,group,initialCategory,data.ideas)))setStatement("");}
 const filterReset=()=>{setQuery("");setCategory("");setStatus("");setPage(1);setFocus(null);setMapPage(0);setConversionPage(1);};
 const resetPage=()=>{setPage(1);setFocus(null);setMapPage(0);setConversionPage(1);};
 const onGraphNode=(n:MapNode)=>{if(n.kind==="group"){setFocus(n.group??"");setMapPage(0);}else if(n.recordId)select(n.recordId);};
 const moveToGroup=(destination:string)=>{
  const id=dragged.current;dragged.current=null;
  const idea=data.ideas.find(i=>i.id===id);
  if(!idea||idea.data.group===destination||readOnly||busy||uncertain)return;
  const order=newIdea(idea.data.statement,destination,idea.data.category,data.ideas).order;
  void save(idea,{...idea.data,group:destination,order});
 };
 const renderCard=(i:Idea)=>{
  const converted=data.conversions.filter(c=>c.originId===i.id);
  const review= i.data.material.some(id=>data.materials.find(m=>m.id===id)?.review==="REQUIRED")||converted.some(c=>c.originRevision!==i.revision||!c.destination.available);
  const unknown=i.data.material.some(id=>!data.materials.some(m=>m.id===id)||data.materials.find(m=>m.id===id)?.review==="UNKNOWN");
  return <article key={i.id} draggable={active==="Affinity Board"&&!readOnly&&!busy&&!uncertain} onDragStart={e=>{if(active!=="Affinity Board"||readOnly||busy||uncertain)return;dragged.current=i.id;e.dataTransfer.setData("text/plain",i.id);e.dataTransfer.effectAllowed="move";}} onDragEnd={()=>{dragged.current=null;}} className={"min-w-0 space-y-2 rounded border p-2 "+(selected===i.id?"border-amber-400 bg-amber-900/20":"border-stone-700")}>
   <button type="button" className="block w-full break-words text-left text-sm font-medium underline-offset-2 hover:underline" aria-pressed={selected===i.id} onClick={()=>select(i.id)}>{i.data.statement}</button>
   <p className="text-xs text-stone-400">{human(i.data.category)} · {human(i.data.status)} · Rev {i.revision} · Order {i.data.order}</p>
   {active==="Decision Board"&&<p className="whitespace-pre-wrap break-words text-xs">{i.data.evaluation||"Not evaluated"}</p>}
   <p className="text-xs text-stone-400">{i.data.material.length} linked material references · {converted.length} saved conversions</p>
   {i.data.material.length>0&&<details><summary className="cursor-pointer text-xs">Linked materials</summary>{i.data.material.map(id=><button type="button" key={id} onClick={()=>select(id)} className="block break-words text-left text-xs text-amber-300 underline">{data.materials.find(m=>m.id===id)?.label??"Unavailable material reference"}</button>)}</details>}
   {review&&<p className="text-xs text-amber-300">Review Required · Material or conversion basis changed/unavailable</p>}
   {unknown&&<p className="text-xs text-stone-400">Current material review unavailable</p>}
   {i.data.related.length>0&&<details><summary className="cursor-pointer text-xs">Related ideas · {i.data.related.length}</summary>{i.data.related.map(id=>{const target=data.ideas.find(x=>x.id===id);return target?<button type="button" key={id} className="block break-words text-left text-xs text-amber-300 underline" onClick={()=>select(id)}>{target.data.statement}</button>:<p key={id} className="text-xs text-stone-400">Unavailable related idea</p>;})}</details>}
  </article>;
 };
 const pager=<div className="flex flex-wrap items-center gap-2 text-xs"><button className="citem-button-ghost" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>Previous ideas</button><span>Page {currentPage} / {Math.max(1,Math.ceil(ideas.length/pageSize))}</span><button className="citem-button-ghost" disabled={currentPage*pageSize>=ideas.length} onClick={()=>setPage(currentPage+1)}>Next ideas</button></div>;
 return <section className="card min-w-0 space-y-3">
  <h2 className="font-semibold">{output?"Structured Brainstorming outputs":"Structured Brainstorming Visual Workbench"}</h2>
  <nav aria-label="Brainstorming visual views" className="flex flex-wrap gap-2">{(output?outputNames:names).map(n=><button type="button" key={n} className="citem-button-ghost" aria-pressed={active===n} onClick={()=>switchView(n)}>{output&&n==="Affinity Map"?"Affinity Diagram":output&&n==="Decision Board"?"Evaluation Board":n}</button>)}</nav>
  <h3 className="text-sm font-semibold">{output&&active==="Affinity Map"?"Affinity Diagram":output&&active==="Decision Board"?"Evaluation Board":active}</h3>
  <p className="whitespace-pre-wrap break-words text-sm">{data.session.question}</p>
  <p className="whitespace-pre-wrap break-words text-xs text-stone-400">Scope: {data.session.scope||"Not specified"} · Live session revision {data.session.revision}</p>
  <p className="text-xs text-stone-400">Ideas are provisional; retained means prioritized, not true; discarded does not mean disproven. Group containment is not causation or support.</p>
  <p className="whitespace-pre-wrap break-words text-xs text-amber-200">Limitations: {data.session.limitations||"No analyst limitations recorded."}</p>
  {output&&<p className="text-xs text-stone-400">Live output preview only; not a frozen or exported artifact. Selected scope: {query?"search “"+query+"”":"all idea text"} · {category?human(category):"all categories"} · {status?human(status):"all evaluation states"}.</p>}
  {demoWriter&&<p className="text-xs text-amber-300">Synthetic demo · Changes are in-memory only. Real conversion creation is disabled; inspect the saved sample conversions.</p>}
  {data.session.archived&&<p className="text-xs text-amber-300">Archived session · Read only</p>}
  <div className="grid gap-2 sm:grid-cols-3">
   <label className="text-xs">Search ideas<input className="field mt-1" value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);resetPage();}}/></label>
   <label className="text-xs">Idea category<select className="field mt-1" value={category} onChange={e=>{setCategory(e.target.value);resetPage();}}><option value="">All categories</option>{ideaCategories.map(x=><option key={x} value={x}>{human(x)}</option>)}</select></label>
   <label className="text-xs">Evaluation filter<select className="field mt-1" value={status} onChange={e=>{setStatus(e.target.value);resetPage();}}><option value="">All states</option>{ideaStatuses.map(x=><option key={x} value={x}>{human(x)}</option>)}</select></label>
  </div>
  <div className="flex flex-wrap items-center gap-2"><p role="status" className="text-xs">{ideas.length} of {data.ideas.length} active ideas · {conversions.length} of {data.conversions.length} saved conversions</p><button className="citem-button-ghost" onClick={filterReset}>Reset idea filters</button></div>
  {active==="Quick Idea Board"&&!readOnly&&<form onSubmit={create} className="space-y-2 rounded border border-stone-700 p-3">
   <label className="block text-xs">New speculative idea<input required minLength={3} maxLength={3000} className="field mt-1" value={statement} onChange={e=>setStatement(e.target.value)} disabled={busy}/></label>
   <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">Initial category<select className="field mt-1" value={initialCategory} onChange={e=>setInitialCategory(e.target.value as IdeaData["category"])}>{ideaCategories.map(x=><option key={x} value={x}>{human(x)}</option>)}</select></label><label className="text-xs">Optional initial group<input className="field mt-1" maxLength={120} value={group} onChange={e=>setGroup(e.target.value)}/></label></div>
   <button type="submit" className="citem-button" disabled={busy||conflict||data.ideas.length>=300}>Add idea</button>
  </form>}
  {message&&<p role={message.error?"alert":"status"} className={message.error?"text-sm text-amber-300":"text-sm text-stone-300"}>{!message.error&&awaitRevision!==null&&data.session.revision>=awaitRevision?"Saved · Canonical revision "+data.session.revision:message.text}</p>}
  {(uncertain||busy&&!pending)&&<button type="button" className="citem-button-ghost" onClick={()=>window.location.reload()}>Reload and reconcile</button>}
  {!readOnly&&picked&&<IdeaEditor key={picked.id+":"+picked.revision} idea={picked} busy={busy||conflict} save={next=>save(picked,next)} recordHref={recordLinks[picked.id]} conversionHref={demoWriter?undefined:recordLinks[picked.id]?.replace("workspace=records","workspace=records&mode=Evaluation")} converted={data.conversions.filter(c=>c.originId===picked.id&&c.targetType===conversionTargets[picked.data.category]).length>0} groups={allGroups.map(g=>g.group)}/>}
  {!ideas.length&&<p className="text-xs text-stone-400">{data.ideas.length?"No ideas match these filters.":"No active ideas recorded."}</p>}
  {active==="Quick Idea Board"&&<><div className="grid gap-2 sm:grid-cols-2">{shown.map(renderCard)}</div>{pager}</>}
  {active==="Affinity Board"&&<><p className="text-xs text-stone-400">Select an idea to move it to a custom group or change its canonical order. Drag a saved card to a group header to move it, or use the keyboard-accessible editor. Group labels exist when at least one idea is saved in them. Order ties are resolved by stable ID. No local board change occurs until the server confirms the save.</p>
   {groups.map(g=><details open key={g.group} className="rounded border border-stone-700 p-2"><summary className="cursor-pointer text-sm font-semibold" onDragOver={e=>{if(dragged.current&&!readOnly&&!busy&&!uncertain){e.preventDefault();e.dataTransfer.dropEffect="move";}}} onDrop={e=>{if(dragged.current){e.preventDefault();moveToGroup(g.group);}}}>{groupName(g.group)} · {g.ideas.length} of {allGroups.find(x=>x.group===g.group)?.ideas.length??0}</summary><div className="mt-2 grid gap-2 sm:grid-cols-2">{shown.filter(i=>i.data.group===g.group).map(renderCard)}</div>{!shown.some(i=>i.data.group===g.group)&&<p className="text-xs text-stone-400">Ideas on another page.</p>}</details>)}{pager}</>}
  {active==="Decision Board"&&<><div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-4">{ideaStatuses.map(state=><section key={state} className="min-w-0 space-y-2 rounded border border-stone-700 p-2"><h4 className="text-sm font-semibold">{human(state)} · {filteredCounts[state]} / {counts[state]}</h4>{shown.filter(i=>i.data.status===state).map(renderCard)}{!shown.some(i=>i.data.status===state)&&<p className="text-xs text-stone-400">{filteredCounts[state]?"Ideas on another page.":"No matching ideas."}</p>}</section>)}</div>{pager}</>}
  {active==="Affinity Map"&&<><div className="flex flex-wrap gap-2"><button className="citem-button-ghost" onClick={()=>{setFocus(null);setMapPage(0);}}>Collapse to groups</button><label className="text-xs">Focus group<select className="field mt-1" value={focus===null?"all":"g:"+focus} onChange={e=>{setFocus(e.target.value==="all"?null:e.target.value.slice(2));setMapPage(0);}}><option value="all">All groups</option>{groups.map(g=><option key={g.group} value={"g:"+g.group}>{groupName(g.group)}</option>)}</select></label><button className="citem-button-ghost" disabled={mapPage===0} onClick={()=>setMapPage(mapPage-1)}>Previous map page</button><button className="citem-button-ghost" disabled={(mapPage+1)*pageSize>=graph.total} onClick={()=>setMapPage(mapPage+1)}>Next map page</button></div>
   <p className="text-xs text-stone-400">{focus===null?"Group overview; select a group to expand its ideas. Idea links and conversions are hidden at this level.":"Expanded group: "+groupName(focus)+" · "+graph.omittedRelated+" related references and "+graph.omittedConversions+" conversions from displayed ideas outside this view."} · {graph.nodes.length} displayed nodes · Page {mapPage+1} of {Math.max(1,Math.ceil(graph.total/pageSize))}.</p>
   <MapBoundary key={graph.nodes.map(n=>n.id).join("|")}><Suspense fallback={<p role="status">Loading affinity map…</p>}><Graph nodes={graph.nodes} links={graph.edges} onNode={onGraphNode}/></Suspense></MapBoundary>
   <details open><summary className="cursor-pointer text-sm">Accessible map nodes and relationship legend</summary><div className="grid gap-1 sm:grid-cols-2">{graph.nodes.map(n=>n.kind==="question"?<p className="break-words text-xs" key={n.id}>{n.label}</p>:<button className="text-left break-words text-xs text-amber-300 underline" key={n.id} onClick={()=>onGraphNode(n)}>{n.kind} · {n.label}</button>)}</div><ul className="mt-2 max-h-60 overflow-auto space-y-1 text-xs">{graph.edges.map((e,i)=><li className="break-words" key={i}>{graph.nodes.find(n=>n.id===e.from)?.label} → {human(e.role)} → {graph.nodes.find(n=>n.id===e.to)?.label}</li>)}</ul></details></>}
  {active==="Conversion Map"&&<><p className="text-xs text-stone-400">Saved conversion links, not suggested or automatic conversions. Original idea text is read from the pinned journal revision; current revisions are shown separately. Missing targets are not recreated.</p>
   {!conversions.length&&<p className="text-sm">No saved conversions in scope.</p>}
   {conversions.slice((cp-1)*pageSize,cp*pageSize).map(c=>{const origin=data.ideas.find(i=>i.id===c.originId);return <article key={c.id} className="space-y-2 rounded border border-stone-700 p-3">
    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]"><div><p className="text-xs text-stone-400">Original idea · pinned rev {c.originRevision}</p><p className="whitespace-pre-wrap break-words text-sm">{c.originalStatement??"Pinned idea statement unavailable"}</p>{origin?<button type="button" className="break-words text-left text-xs text-amber-300 underline" onClick={()=>select(origin.id)}>Inspect current idea · rev {origin.revision}</button>:<p className="text-xs text-stone-400">Current idea archived or unavailable · {c.originId}</p>}{origin&&origin.revision!==c.originRevision&&<p className="text-xs text-amber-300">Current rev {origin.revision} differs; review original conversion basis.</p>}</div><span aria-hidden="true" className="self-center text-amber-300">→</span><div><p className="text-xs text-stone-400">{human(c.targetType)} · {human(c.destination.status)}</p><p className="break-words text-sm">{c.destination.title}</p>{c.href?<Link className="text-xs text-amber-300 underline" href={c.href}>{demoWriter?"Open sample destination":"Open canonical destination"}</Link>:<p className="text-xs text-amber-300">{c.destination.status==="ARCHIVED"?"Destination archived; current editor unavailable.":"Destination unavailable"}</p>}</div></div>
    <p className="whitespace-pre-wrap break-words text-xs">Conversion rationale: {c.reason}</p><p className="whitespace-pre-wrap break-words text-xs text-stone-400">Scope at conversion: {c.scope||"Not specified"}</p><button className="citem-button-ghost" onClick={()=>select(c.id)}>Inspect conversion record</button>
   </article>})}<div className="flex gap-2 text-xs"><button className="citem-button-ghost" disabled={cp===1} onClick={()=>setConversionPage(cp-1)}>Previous conversions</button><button className="citem-button-ghost" disabled={cp*pageSize>=conversions.length} onClick={()=>setConversionPage(cp+1)}>Next conversions</button></div></>}
  {active==="Structured Brainstorming Summary"&&<><div className="grid gap-2 sm:grid-cols-2">{ideaStatuses.map(state=><div key={state} className="rounded border border-stone-700 p-2"><p className="text-xs">{human(state)}</p><p className="text-lg font-semibold">{filteredCounts[state]}</p></div>)}</div>
   <h4 className="text-sm font-semibold">Category distribution</h4><dl className="grid gap-1 text-xs sm:grid-cols-2">{ideaCategories.map(c=><div key={c}><dt className="inline">{human(c)} · </dt><dd className="inline">{categories[c]}</dd></div>)}</dl>
   <h4 className="text-sm font-semibold">Analyst-defined groups</h4><p className="break-words text-xs">{groups.map(g=>groupName(g.group)+": "+g.ideas.length).join(" · ")||"None"}</p><h4 className="text-sm font-semibold">Included ideas and evaluation rationale</h4><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr><th>Idea</th><th>Group / category</th><th>Evaluation</th><th>Conversions</th></tr></thead><tbody>{shown.map(i=><tr key={i.id} className="border-t border-stone-700"><td className="min-w-40 break-words p-2"><button className="text-left text-amber-300 underline" onClick={()=>select(i.id)}>{i.data.statement}</button><p>Rev {i.revision}</p></td><td className="p-2">{groupName(i.data.group)} / {human(i.data.category)}</td><td className="whitespace-pre-wrap break-words p-2">{human(i.data.status)} · {i.data.evaluation||"No rationale recorded"}</td><td className="p-2">{data.conversions.filter(c=>c.originId===i.id).length}</td></tr>)}</tbody></table></div>{pager}<p className="text-xs text-stone-400">Counts describe records in the selected scope, not evidence strength or truth. Current output uses saved records only.</p></>}
 </section>;
}
function IdeaEditor({idea,busy,save,recordHref,conversionHref,converted,groups}:{idea:Idea;busy:boolean;save:(next:IdeaData)=>Promise<boolean>;recordHref?:string;conversionHref?:string;converted:boolean;groups:string[]}){
 const [draft,setDraft]=useState(idea.data);
 const update=<K extends keyof IdeaData>(key:K,value:IdeaData[K])=>setDraft(old=>({...old,[key]:value}));
 const target=conversionTargets[idea.data.category];
 return <form className="space-y-2 rounded border border-amber-800 p-3" onSubmit={e=>{e.preventDefault();void save(draft);}}>
  <h3 className="text-sm font-semibold">Edit selected idea · Revision {idea.revision}</h3>
  <label className="block text-xs">Idea statement<textarea className="field mt-1" required minLength={3} maxLength={3000} value={draft.statement} onChange={e=>update("statement",e.target.value)}/></label>
  <div className="grid gap-2 sm:grid-cols-2">
   <label className="text-xs">Move to group<input className="field mt-1" maxLength={120} value={draft.group} onChange={e=>update("group",e.target.value)} list="brainstorm-group-labels"/><datalist id="brainstorm-group-labels">{groups.filter(Boolean).map(g=><option key={g} value={g}/>)}</datalist></label>
   <label className="text-xs">Canonical order<input className="field mt-1" type="number" min={0} max={10000} step={1} required value={draft.order} onChange={e=>update("order",Number(e.target.value))}/></label>
   <label className="text-xs">Canonical category<select className="field mt-1" value={draft.category} onChange={e=>update("category",e.target.value as IdeaData["category"])}>{ideaCategories.map(x=><option key={x} value={x}>{human(x)}</option>)}</select></label>
   <label className="text-xs">Evaluation state<select className="field mt-1" value={draft.status} onChange={e=>update("status",e.target.value as IdeaData["status"])}>{ideaStatuses.map(x=><option key={x} value={x}>{human(x)}</option>)}</select></label>
  </div>
  <label className="block text-xs">Evaluation rationale<textarea className="field mt-1" required={draft.status!=="UNREVIEWED"} minLength={draft.status==="UNREVIEWED"?0:10} maxLength={2000} value={draft.evaluation} onChange={e=>update("evaluation",e.target.value)}/></label>
  <p className="text-xs text-stone-400">Explicit save updates canonical group/order/evaluation. Linked materials and related ideas are preserved; use full details to edit those.</p>
  <button className="citem-button" type="submit" disabled={busy}>Save idea revision</button>
  {recordHref&&<Link className="ml-2 text-xs text-amber-300 underline" href={recordHref}>Full idea details</Link>}
  {target&&conversionHref&&<Link className="block text-sm text-amber-300 underline" href={conversionHref}>{converted?"Inspect existing conversion":"Convert to "+human(target)}</Link>}
 </form>;
}
