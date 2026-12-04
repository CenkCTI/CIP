import Link from "next/link";
import { compareIdeaText } from "@/lib/analysis/structured/visual/brainstorm-projection";
import { assumptionStatuses, conversionTargets, criticalities, ideaCategories, ideaStatuses, necessities } from "@/lib/analysis/structured/brainstorm";
import { label, type AnalysisEntry } from "@/lib/analysis/structured/schema";
import { date, many, options, order, prose, select, short } from "./fields";
import { type FieldOption } from "./mutation-form";
import { ArchiveEntry, EntryForm, entryOptions, type SessionTools } from "./session-tools";

export type SessionChoice = { id:string; title:string; method:string; revision:number; status:string };
const modes = ["Generation","Organization","Evaluation"];

function Conversion({ tools, item, sessions, signposts, judgments }: {
  tools:SessionTools; item:AnalysisEntry; sessions:SessionChoice[]; signposts:boolean; judgments:boolean;
}) {
  const targetType=conversionTargets[item.data.category as keyof typeof conversionTargets];
  if (!targetType || (targetType==="ISC" && !signposts) || (targetType==="JUDGMENT" && !judgments)) return null;
  const root=`/projects/${tools.session.project_id}`;
  const converted=tools.entries.find(e=>e.kind==="CONVERSION" && e.data.originId===item.id && e.data.targetType===targetType);
  if (converted) {
    const id=String(converted.data.recordId);
    const href=targetType==="HYPOTHESIS" ? `${root}/analysis/hypotheses/${id}`
      : targetType==="JUDGMENT" ? `${root}/judgments/${id}`
      : targetType==="KAC" || targetType==="ISC" ? `${root}/analysis/${String(converted.data.targetSession)}?workspace=records&record=${id}#${id}`
      : `${root}/collection?${targetType==="INFORMATION_GAP"?"gap":"requirement"}=${id}`;
    return <Link className="text-sm text-amber-300 underline" href={href}>Open converted record</Link>;
  }
  const sessionOptions=sessions.filter(session=>session.method===targetType && session.status!=="ARCHIVED")
    .map(session=>({value:`${session.id}:${session.revision}`,label:`${session.title} · Revision ${session.revision}`}));
  return <details open className="mt-2 border-t border-stone-800 pt-2">
    <summary className="cursor-pointer text-sm text-amber-300">Convert to {label(targetType).toLowerCase()}</summary>
    <EntryForm tools={tools} kind="CONVERSION" defaults={{statement:item.data.statement,title:String(item.data.statement).slice(0,100)}}
      data={{originId:item.id,targetType,targetSession:null,targetExpected:null,title:"",test:""}}
      fields={[
        ...(targetType==="KAC" || targetType==="ISC" ? [{...select("targetSession","Existing target session (optional)",sessionOptions,true),revisionField:"targetExpected"}] : []),
        ...(["KAC","ISC","HYPOTHESIS","JUDGMENT"].includes(targetType) ? [short("title", targetType==="KAC" || targetType==="ISC" ? "New session title" : "Title",targetType==="HYPOTHESIS"?8:3,160)] : []),
        prose("statement",targetType==="HYPOTHESIS"?"Falsifiable proposition":"Statement",targetType==="HYPOTHESIS"?20:5,targetType==="INFORMATION_GAP"?1000:3000),
        ...(targetType==="HYPOTHESIS" ? [prose("test","Disconfirmation test",20,2000)] : targetType==="KAC"?
          [prose("test","Validation plan",0,2000)] : targetType==="ISC" ? [prose("test","Trigger condition",10,2000)] : []),
        prose("rationale","Conversion rationale",10,2000),
      ]} submit="Confirm conversion" />
  </details>;
}

export function BrainstormWorkspace({ tools, mode, sessions, signposts=false, judgments=false, selected="", page=1 }: {
  tools:SessionTools; mode:string; sessions:SessionChoice[]; signposts?:boolean; judgments?:boolean; selected?:string; page?:number;
}) {
  const ideas=tools.entries.filter(e=>e.kind==="IDEA").sort((a,b)=>compareIdeaText(String(a.data.group),String(b.data.group))
    || Number(a.data.order)-Number(b.data.order)||compareIdeaText(a.id,b.id));
  const selectedMode=modes.includes(mode)?mode:"Generation";
  const pageSize=20;
  const openIdeas=ideas.slice((page-1)*pageSize,page*pageSize);
  const pageLink=(page:number,id?:string)=>`?workspace=records&mode=${selectedMode}&ideaPage=${page}${id?`&idea=${id}#${id}`:""}`;
  const fields=[
    prose("statement","Idea statement",3,3000),select("category","Category",options(ideaCategories)),short("group","Group",0,120),order(),
    prose("rationale","Idea notes",0,2000), select("status","Evaluation",options(ideaStatuses)),prose("evaluation","Evaluation rationale",0,2000),
    many("material","Linked material",entryOptions(tools.entries,["MATERIAL"])),
  ];
  return <section className="card space-y-3">
    <h2 className="font-semibold">Structured Brainstorming</h2>
    <nav aria-label="Brainstorming modes" className="flex flex-wrap gap-2">
      {modes.map(name=><Link className="citem-button-ghost" aria-current={name===selectedMode?"page":undefined} href={`?mode=${name}`} key={name}>{name}</Link>)}
    </nav>
    <p className="text-xs text-stone-400">{selectedMode==="Generation"?"Capture speculative ideas without ranking them."
      :selectedMode==="Organization"?"Group, order and relate ideas. Use the edit form to identify duplicates."
      :"Record relevance and limits before converting selected ideas."}</p>
    {selectedMode==="Generation" && <EntryForm tools={tools} kind="IDEA" data={{group:"",status:"UNREVIEWED",evaluation:"",order:0,material:[],related:[]}}
      fields={[prose("statement","New idea",3,3000),select("category","Category",options(ideaCategories)),prose("rationale","Notes",0,2000)]}
      defaults={{category:"OTHER"}} submit="Add idea"/>}
    {openIdeas.map(item=><details open={item.id===selected} className="rounded border border-stone-800 p-3" id={item.id} key={item.id}>
      <summary className="cursor-pointer break-words text-sm">{item.data.group ? `${String(item.data.group)} · ` : ""}{String(item.data.statement)} · {label(String(item.data.status))}</summary>
      <p className="mt-2 text-xs text-stone-400">{label(String(item.data.category))} · Revision {item.revision}</p>
      <p className="whitespace-pre-wrap text-xs text-stone-300">{String(item.data.evaluation)}</p>
      <Link className="text-xs text-amber-300 underline" href={pageLink(page,item.id)}>Inspect and edit idea</Link>
      {selected===item.id && <EntryForm tools={tools} kind="IDEA" entry={item} fields={[...fields,many("related","Related or duplicate ideas",entryOptions(tools.entries.filter(o=>o.id!==item.id),["IDEA"]))]} submit="Save idea revision" />}
      {selected===item.id && selectedMode==="Evaluation" && <Conversion tools={tools} item={item} sessions={sessions} signposts={signposts} judgments={judgments}/>}
      {selected===item.id && <ArchiveEntry tools={tools} entry={item} submit="Archive idea"/>}
    </details>)}
    <nav className="flex items-center gap-3 text-xs" aria-label="Idea pages">
      <span>{ideas.length} ideas · Page {page}</span>
      {page>1&&<Link className="text-amber-300 underline" href={pageLink(page-1)}>Previous</Link>}
      {ideas.length>page*pageSize&&<Link className="text-amber-300 underline" href={pageLink(page+1)}>Next</Link>}
    </nav>
  </section>;
}

export function AssumptionsWorkspace({ tools, criticality, status, sessions, hypotheses, requiresReview, selected="" }: {
  tools:SessionTools;criticality:string;status:string;sessions:SessionChoice[];hypotheses:FieldOption[];requiresReview:Set<string>;selected?:string;
}) {
  const material=entryOptions(tools.entries,["MATERIAL"]);
  const fields=[
    prose("statement","Assumption",5,3000),prose("rationale","Assessment rationale",10,2000),
    select("necessity","Necessity",options(necessities)),select("criticality","Criticality",options(criticalities)),
    select("status","Analyst assessment",options(assumptionStatuses)),date("reviewOn","Review date"),
    many("supporting","Supporting material",material),many("contradicting","Contradicting material",material),
    prose("invalidating","Invalidating conditions",0,2000),prose("impact","Impact if false",0,2000),prose("plan","Validation plan",0,2000),
    select("hypothesisId","Related hypothesis",hypotheses,true),
    select("relatedSessionId","Related analysis",sessions.map(v=>({value:v.id,label:v.title})),true),
  ];
  const entries=tools.entries.filter(v=>v.kind==="ASSUMPTION" && (!criticality || v.data.criticality===criticality) && (!status || v.data.status===status));
  return <section className="card space-y-3">
    <h2 className="font-semibold">Key Assumptions Check</h2>
    <form className="flex flex-wrap items-end gap-2">
      <label className="text-xs">Criticality<select className="field mt-1" name="criticality" defaultValue={criticality}><option value="">All</option>
        {criticalities.map(key=><option key={key}>{key}</option>)}</select></label>
      <label className="text-xs">Assessment<select className="field mt-1" name="assumptionStatus" defaultValue={status}><option value="">All</option>
        {assumptionStatuses.map(key=><option key={key}>{key}</option>)}</select></label>
      <button className="citem-button">Filter assumptions</button>
    </form>
    {!entries.length && <p className="text-xs text-stone-400">No matching assumptions.</p>}
    {entries.map(entry=><details open={selected===entry.id} id={entry.id} className="rounded border border-stone-800 p-3" key={entry.id}>
      <summary className="cursor-pointer break-words text-sm">{String(entry.data.statement)} · {String(entry.data.criticality)} · {String(entry.data.status)}</summary>
      {requiresReview.has(entry.id) && <p className="text-sm text-amber-300">Review Required · Related work or review date changed</p>}
      <p className="mt-2 whitespace-pre-wrap text-xs text-stone-300">{String(entry.data.rationale)}</p>
      <Link className="text-xs text-amber-300 underline" href={`?criticality=${encodeURIComponent(criticality)}&assumptionStatus=${encodeURIComponent(status)}&assumption=${entry.id}#${entry.id}`}>Inspect and edit assumption</Link>
      {selected===entry.id && <EntryForm tools={tools} kind="ASSUMPTION" entry={entry} fields={fields} submit="Save assumption revision"/>}
      {selected===entry.id && <ArchiveEntry tools={tools} entry={entry} submit="Archive assumption"/>}
    </details>)}
    <details><summary className="cursor-pointer text-amber-300">Create assumption</summary>
      <EntryForm tools={tools} kind="ASSUMPTION" fields={fields} defaults={{necessity:"UNKNOWN",criticality:"MEDIUM",status:"UNTESTED"}} submit="Create assumption"/>
    </details>
  </section>;
}
