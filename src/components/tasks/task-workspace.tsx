"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addResearchLink, removeResearchLink, saveResearchTask, removeResearchTask } from "@/app/projects/[id]/task-actions";
import { humanize, statuses, priorities, taskTypes, outcomes, linkKinds, linkColumns, linkLabels, type Catalog, type Task, type ResearchLink, type LinkKind, type Step } from "@/lib/workspace/task-workspace";

const input = "field w-full min-w-0";
const button = "citem-button-ghost inline-flex items-center justify-center gap-2 text-sm";
const primary = "citem-button inline-flex items-center justify-center gap-2 text-sm";
const dots = { TODO: "bg-stone-500", IN_PROGRESS: "bg-amber-400", BLOCKED: "bg-red-400", IN_REVIEW: "bg-blue-400", COMPLETED: "bg-emerald-400" };
function dateLabel(value: string | null) { return value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No deadline"; }
function dateInput(value: string | null) { if (!value) return ""; const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16); }
function tone(priority: string) { return priority === "HIGH" ? "critical" : priority === "MEDIUM" ? "attention" : "neutral"; }
function Message({ state }: { state: { error?: string; success?: string } }) { return state.error ? <p role="alert" className="text-sm text-red-300">{state.error}</p> : state.success ? <p role="status" className="text-sm text-emerald-300">{state.success}</p> : null; }

function TaskEditor({ projectId, task, onClose, onSaved }: { projectId: string; task: Task | null; onClose: () => void; onSaved: (id: string) => void }) {
  const [steps, setSteps] = useState<Step[]>(task?.subtasks ?? []);
  const [step, setStep] = useState("");
  const [state, action, pending] = useActionState(async (old: { error?: string; success?: string; id?: string }, fd: FormData) => {
    const value = fd.get("deadline");
    if (typeof value === "string" && value) { const date = new Date(value); if (!Number.isNaN(date.getTime())) fd.set("deadline", date.toISOString()); }
    const result = await saveResearchTask(projectId, task?.id ?? null, old, fd);
    if (!task && result.id) onSaved(result.id);
    return result;
  }, {});
  const [name, setName] = useState(task?.task_name ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<string>(task?.status ?? "TODO");
  const [priority, setPriority] = useState<string>(task?.priority ?? "MEDIUM");
  const [kind, setKind] = useState<string>(task?.task_type ?? "COLLECTION");
  const [deadline, setDeadline] = useState(dateInput(task?.deadline ?? null));
  const [outcome, setOutcome] = useState<string>(task?.outcome ?? "NOT_ASSESSED");
  const [notes, setNotes] = useState(task?.outcome_notes ?? "");
  return <form action={action} className="space-y-4">
    <label className="block text-xs text-stone-400">Task name<input name="task_name" className={input + " mt-1"} required maxLength={180} value={name} onChange={e => setName(e.target.value)} /></label>
    <label className="block text-xs text-stone-400">Objective / description<textarea name="description" rows={4} maxLength={10000} className={input + " mt-1"} value={description} onChange={e => setDescription(e.target.value)} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs text-stone-400">Status<select name="status" className={input + " mt-1"} value={status} onChange={e => setStatus(e.target.value)}>{statuses.map(s => <option key={s} value={s}>{humanize(s)}</option>)}</select></label>
      <label className="text-xs text-stone-400">Priority<select name="priority" className={input + " mt-1"} value={priority} onChange={e => setPriority(e.target.value)}>{priorities.map(s => <option key={s} value={s}>{humanize(s)}</option>)}</select></label>
      <label className="text-xs text-stone-400">Task type<select name="task_type" className={input + " mt-1"} value={kind} onChange={e => setKind(e.target.value)}>{taskTypes.map(s => <option key={s} value={s}>{humanize(s)}</option>)}</select></label>
      <label className="text-xs text-stone-400">Deadline<input type="datetime-local" name="deadline" className={input + " mt-1"} value={deadline} onChange={e => setDeadline(e.target.value)} /></label>
    </div>
    <section className="space-y-2 border-t border-stone-800 pt-4">
      <div className="flex items-center justify-between"><h3 className="text-sm font-medium text-stone-100">Checklist</h3><span className="text-xs text-stone-400">{steps.filter(s => s.done).length}/{steps.length}</span></div>
      {steps.length > 0 && <div className="h-1 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-amber-400" style={{ width: `${100*steps.filter(s => s.done).length/steps.length}%` }} /></div>}
      {steps.map((s, i) => <div key={i} className="flex items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 text-sm"><input type="checkbox" className="accent-amber-400" checked={s.done} onChange={e => setSteps(old => old.map((x,j)=>i===j? {...x,done:e.target.checked}:x))}/><span className={s.done ? "break-words text-stone-500 line-through" : "break-words text-stone-200"}>{s.title}</span></label><button type="button" aria-label={`Remove step ${s.title}`} className={button} onClick={() => setSteps(old => old.filter((_,j)=>i!==j))}>×</button></div>)}
      <div className="flex gap-2"><input aria-label="New checklist item" className={input} maxLength={240} placeholder="New checklist item" value={step} onChange={e=>setStep(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault();}}/><button type="button" className={button} disabled={!step.trim() || steps.length>=50} onClick={()=>{setSteps(old=>[...old,{title:step.trim(),done:false}]);setStep("");}}>Add</button></div>
      <input type="hidden" name="subtasks" value={JSON.stringify(steps)}/>
    </section>
    <section className="space-y-2 border-t border-stone-800 pt-4">
      <h3 className="text-sm font-medium text-stone-100">Collection / analysis outcome</h3>
      <label className="block text-xs text-stone-400">Result<select name="outcome" className={input + " mt-1"} value={outcome} onChange={e=>setOutcome(e.target.value)}>{outcomes.map(s=><option key={s} value={s}>{humanize(s)}</option>)}</select></label>
      <label className="block text-xs text-stone-400">Findings and remaining gaps<textarea name="outcome_notes" rows={3} maxLength={10000} className={input + " mt-1"} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    </section>
    <Message state={state}/>
    <div className="flex justify-end gap-2"><button type="button" className={button} onClick={onClose}>Close</button><button className={primary} disabled={pending}>{pending?"Saving…":task?"Save changes":"Create task"}</button></div>
  </form>;
}
function researchHref(projectId: string, kind: LinkKind, id: string) {
  const root = `/projects/${projectId}`;
  if (kind === "note") return `${root}/notes?note=${id}`;
  if (kind === "source") return `${root}/sources/${id}`;
  if (kind === "requirement") return `${root}/collection`;
  if (kind === "evidence") return `${root}?tab=evidence`;
  return root;
}
function Unlink({ projectId, taskId, linkId }: { projectId:string; taskId:string; linkId:string }) {
  const [state, action, pending] = useActionState(removeResearchLink.bind(null,projectId,taskId,linkId),{});
  return <form action={action}><button className={button} aria-label="Remove research link" disabled={pending}>×</button><Message state={state}/></form>;
}
function ResearchLinks({ projectId, taskId, links, catalog }: { projectId:string; taskId:string; links:ResearchLink[]; catalog:Catalog }) {
  const [kind,setKind] = useState<LinkKind>("note");
  const [target,setTarget] = useState("");
  const [state, action, pending] = useActionState(addResearchLink.bind(null,projectId,taskId),{});
  const options = catalog[kind].filter(o=>!links.some(l=>l[linkColumns[kind]]===o.id));
  return <section className="space-y-3 border-t border-stone-800 pt-4">
    <h3 className="text-sm font-medium text-stone-100">Linked research <span className="ml-1 text-stone-500">{links.length}</span></h3>
    {links.length===0 && <p className="text-xs text-stone-500">No research records linked yet.</p>}
    {linkKinds.map(k=>links.filter(l=>l[linkColumns[k]]).map(l=>{
      const id=l[linkColumns[k]]!;
      return <div key={l.id} className="flex items-center gap-2 rounded-lg border border-stone-800 bg-black/10 p-2"><div className="min-w-0 flex-1"><p className="text-[11px] text-stone-500">{linkLabels[k]}</p><Link className="block break-words text-sm text-amber-200 hover:underline" href={researchHref(projectId,k,id)}>{catalog[k].find(o=>o.id===id)?.label ?? "Research record"}</Link></div><Unlink projectId={projectId} taskId={taskId} linkId={l.id}/></div>;
    }))}
    <form action={action} className="space-y-2">
      <select aria-label="Research type" name="kind" className={input} value={kind} onChange={e=>{setKind(e.target.value as LinkKind);setTarget("");}}>{linkKinds.map(k=><option key={k} value={k}>{linkLabels[k]}</option>)}</select>
      <select aria-label="Research record" name="target" className={input} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select a record</option>{options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>
      <button className={button} disabled={pending||!options.some(o=>o.id===target)}>+ Link research</button><Message state={state}/>
    </form>
  </section>;
}
function Delete({ projectId,taskId,onClose }: { projectId:string; taskId:string; onClose:()=>void }) {
  const [state,action,pending]=useActionState(async (old:{error?:string;success?:string}, fd:FormData)=>{const r=await removeResearchTask(projectId,taskId,old,fd);if(r.success)onClose();return r;},{});
  return <details className="border-t border-stone-800 pt-4"><summary className="cursor-pointer text-xs text-red-300">Delete task</summary><form action={action} className="mt-2 space-y-2"><label className="flex items-center gap-2 text-xs text-stone-400"><input type="checkbox" name="confirm" value="yes" required/> Delete this task and its links permanently.</label><button className={button} disabled={pending}>Confirm deletion</button><Message state={state}/></form></details>;
}
export function TaskWorkspace({ projectId, projectName, tasks, links, catalog, initialTask, initialQuery, initialStatus, initialPriority, initialDeadline }: { projectId:string; projectName:string; tasks:Task[]; links:ResearchLink[]; catalog:Catalog; initialTask?:string; initialQuery?:string; initialStatus?:string; initialPriority?:string; initialDeadline?:string }) {
  const [view,setView]=useState<"board"|"list"|"deadlines">("board");
  const [selected,setSelected]=useState<string|null>(initialTask??null);
  const [query,setQuery]=useState(initialQuery??"");
  const [status,setStatus]=useState(initialStatus??"");
  const [priority,setPriority]=useState(initialPriority??"");
  const [kind,setKind]=useState("");
  const [dated,setDated]=useState(Boolean(initialDeadline));
  const shown=tasks.filter(t=>(!query||`${t.task_name} ${t.description}`.toLowerCase().includes(query.toLowerCase()))&&(!status||t.status===status)&&(!priority||t.priority===priority)&&(!kind||t.task_type===kind)&&(!dated||Boolean(t.deadline)));
  const active=tasks.find(t=>t.id===selected);
  const editing=selected==="new"||Boolean(active);
  const metrics=[["Open",tasks.filter(t=>t.status!=="COMPLETED").length],["In progress",tasks.filter(t=>t.status==="IN_PROGRESS").length],["Needs review",tasks.filter(t=>t.status==="IN_REVIEW").length],["Completed",tasks.filter(t=>t.status==="COMPLETED").length]];
  const taskCard=(t:Task)=><button type="button" key={t.id} onClick={()=>setSelected(t.id)} aria-pressed={selected===t.id} className={`w-full rounded-xl border p-3 text-left transition hover:border-amber-500/60 hover:bg-stone-800/50 focus-visible:outline-2 focus-visible:outline-amber-400 ${selected===t.id?"border-amber-500/70 bg-amber-950/20":"border-stone-800 bg-stone-900/80"}`}><div className="flex items-center justify-between gap-2"><span className="text-[11px] text-stone-400">{humanize(t.task_type)}</span><span className="citem-badge" data-tone={tone(t.priority)}>{humanize(t.priority)}</span></div><h3 className="mt-2 break-words text-sm font-medium leading-5 text-stone-100">{t.task_name}</h3>{t.description&&<p className="mt-1 line-clamp-2 text-xs leading-5 text-stone-400">{t.description}</p>}<div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-stone-800 pt-2 text-[11px] text-stone-400"><span>{dateLabel(t.deadline)}</span><span>{links.filter(l=>l.task_id===t.id).length} links · {t.subtasks.filter(s=>s.done).length}/{t.subtasks.length} steps</span></div></button>;
  return <section className="mx-auto max-w-[1600px] space-y-5 px-1">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-stone-500">{projectName} / Investigation</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-100">Tasks</h1></div><button className={primary} onClick={()=>setSelected("new")}>+ New task</button></header>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(([label,count])=><div key={label} className="rounded-xl border border-stone-800 bg-stone-900/60 p-4"><p className="text-xs text-stone-400">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-stone-100">{count}</p></div>)}</div>
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-800 bg-stone-900/40 p-3">
      <div className="flex gap-1 rounded-lg bg-black/30 p-1" role="group" aria-label="Task view">{(["board","list","deadlines"] as const).map(v=><button key={v} aria-pressed={view===v} onClick={()=>setView(v)} className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${view===v?"bg-stone-700 text-stone-100":"text-stone-400 hover:text-stone-100"}`}>{humanize(v)}</button>)}</div>
      <input className="field min-w-36 flex-1" aria-label="Search tasks" placeholder="Search tasks…" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select className="field max-w-36" aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{humanize(s)}</option>)}</select>
      <select className="field max-w-36" aria-label="Filter priority" value={priority} onChange={e=>setPriority(e.target.value)}><option value="">All priorities</option>{priorities.map(s=><option key={s} value={s}>{humanize(s)}</option>)}</select>
      <select className="field max-w-40" aria-label="Filter task type" value={kind} onChange={e=>setKind(e.target.value)}><option value="">All types</option>{taskTypes.map(s=><option key={s} value={s}>{humanize(s)}</option>)}</select>
      <label className="flex items-center gap-2 text-xs text-stone-400"><input type="checkbox" checked={dated} onChange={e=>setDated(e.target.checked)}/> Has deadline</label>
      <button className={button} onClick={()=>{setQuery("");setStatus("");setPriority("");setKind("");setDated(false);}}>Reset</button>
    </div>
    <div className={editing?"grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_390px]":"min-w-0"}>
      <div className="min-w-0">
        {view==="board"?<div className="grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-3">{statuses.map(s=><section key={s} className="min-h-48 rounded-xl border border-stone-800 bg-black/10 p-3"><h2 className="mb-3 flex items-center gap-2 text-xs font-medium text-stone-300"><span className={`h-2 w-2 rounded-full ${dots[s]}`}/>{humanize(s)}<span className="ml-auto tabular-nums text-stone-500">{shown.filter(t=>t.status===s).length}</span></h2><div className="space-y-2">{shown.filter(t=>t.status===s).map(taskCard)}</div>{!shown.some(t=>t.status===s)&&<p className="rounded-lg border border-dashed border-stone-800 p-3 text-center text-xs text-stone-500">No tasks</p>}</section>)}</div>:<div className="space-y-2">{(view==="deadlines"?shown.filter(t=>t.deadline).sort((a,b)=>a.deadline!.localeCompare(b.deadline!)):shown).map(t=><div className="flex items-center gap-2" key={t.id}><span className={`h-2 w-2 shrink-0 rounded-full ${dots[t.status]}`} title={humanize(t.status)}/>{taskCard(t)}</div>)}{(view==="deadlines"?!shown.some(t=>t.deadline):!shown.length)&&<p className="rounded-xl border border-stone-800 p-6 text-center text-sm text-stone-500">No matching tasks.</p>}</div>}
      </div>
      {editing&&<aside key={selected} aria-label="Task details" className="space-y-4 rounded-xl border border-stone-700 bg-stone-900/80 p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-stone-500">{active?humanize(active.status):"New task"}</p><h2 className="mt-1 break-words text-lg font-semibold text-stone-100">{active?.task_name??"Create task"}</h2></div><button aria-label="Close task details" className={button} onClick={()=>setSelected(null)}>×</button></div><TaskEditor projectId={projectId} task={active??null} onClose={()=>setSelected(null)} onSaved={setSelected}/>{active&&<><ResearchLinks projectId={projectId} taskId={active.id} links={links.filter(l=>l.task_id===active.id)} catalog={catalog}/><Delete projectId={projectId} taskId={active.id} onClose={()=>setSelected(null)}/></>}</aside>}
    </div>
  </section>;
}
