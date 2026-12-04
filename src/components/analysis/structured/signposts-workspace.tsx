import Link from "next/link";
import { coverageStates, observationStates, triggerStates } from "@/lib/analysis/structured/signposts";
import { label } from "@/lib/analysis/structured/schema";
import { date, many, options, prose, select, short } from "./fields";
import { ArchiveEntry, EntryForm, entryOptions, type SessionTools } from "./session-tools";
import type { FieldOption } from "./mutation-form";

export function SignpostsWorkspace({tools,hypotheses,assumptions,warnings,unavailable,selected}:{
  tools:SessionTools;hypotheses:FieldOption[];assumptions:FieldOption[];warnings:Map<string,{overdue:boolean;review_required:boolean}>;unavailable:boolean;selected?:string;
}) {
  const signposts=tools.entries.filter(e=>e.kind==="SIGNPOST");
  const observations=tools.entries.filter(e=>e.kind==="OBSERVATION").sort((a,b)=>b.revision-a.revision);
  const material=entryOptions(tools.entries,["MATERIAL"]);
  const signpostFields=[
    short("title","Signpost title",3,160),date("reviewOn","Next review date"),
    prose("description","What to monitor and why",5,3000),prose("baseline","Baseline",0,2000),
    prose("expected","Expected observation",0,2000),prose("trigger","Trigger criterion",10,2000),
    many("monitoring","Monitoring sources",material),prose("window","Planned observation window",0,2000),
    prose("implications","Analytical implications",0,2000),prose("alternatives","Alternative explanations",0,2000),
    select("hypothesisId","Related hypothesis",hypotheses,true),select("assumptionId","Related assumption",assumptions,true),
  ];
  const observationFields=[
    date("observedOn","Event date"),date("from","Coverage window start"),date("through","Coverage window end"),
    select("state","Observation state",options(observationStates)),select("coverage","Coverage",options(coverageStates)),
    select("triggerState","Trigger assessment",options(triggerStates)),
    prose("observed","Observed information",5,3000),prose("coverageNotes","Monitoring coverage and limitations",10,2000),
    prose("rationale","Observation assessment rationale",10,2000),prose("implications","Analytical implications",0,2000),
    many("material","Supporting material",material),
  ];
  return <section className="card space-y-3">
    <h2 className="font-semibold">Indicators &amp; Signposts of Change</h2>
    <p className="text-xs text-stone-400">Record observations manually. A negative observation requires documented adequate coverage. Review dates help plan the next analyst review.</p>
    {unavailable && <p className="text-sm text-amber-300" role="alert">Signpost dependency information unavailable.</p>}
    {!signposts.length && <p className="text-xs text-stone-400">No signposts recorded.</p>}
    {signposts.map(entry=>{
      const history=observations.filter(o=>o.data.signpostId===entry.id);
      const current=history[0];
      const warning=warnings.get(entry.id);
      return <details className="rounded border border-stone-800 p-3" id={entry.id} key={entry.id} open={selected===entry.id||history.some(o=>o.id===selected)}>
        <summary className="cursor-pointer break-words text-sm">{String(entry.data.title)} · {current?label(String(current.data.state)):"No recorded observation"}</summary>
        {(warning?.overdue||warning?.review_required||(current && current.data.signpostRevision!==entry.revision))
          && <p className="mt-2 text-sm text-amber-300">Review Required · {warning?.overdue?"Scheduled review is due":"Definition or dependency changed"}</p>}
        <p className="my-2 whitespace-pre-wrap text-xs text-stone-300">Baseline · {String(entry.data.baseline || "Unspecified")}</p>
        <p className="my-2 whitespace-pre-wrap text-xs text-stone-300">Trigger · {String(entry.data.trigger)}</p>
        <details className="my-2" open={selected===entry.id}><summary className="cursor-pointer text-xs text-amber-300">Edit signpost and monitoring basis</summary>
          <EntryForm tools={tools} kind="SIGNPOST" entry={entry} fields={signpostFields} submit="Save signpost revision"/>
        </details>
        {history.length>0 && <details className="my-2" open={history.some(o=>o.id===selected)}><summary className="cursor-pointer text-sm">Observation history · {history.length}</summary>
          <ol className="mt-2 max-h-80 space-y-3 overflow-auto">{history.map(item=><li className="rounded border border-stone-800 p-2 text-xs" id={item.id} key={item.id}>
            <p className="font-semibold">{label(String(item.data.state))} · {label(String(item.data.coverage))} coverage · Trigger {label(String(item.data.triggerState))}</p>
            <p>Observation {String(item.data.observedOn??[item.data.from,item.data.through].join(" to "))} · Recorded {item.updated_at.slice(0,10)} · Revision {item.revision}</p>
            <p className="mt-1 whitespace-pre-wrap">{String(item.data.observed)}</p>
            <p className="whitespace-pre-wrap text-stone-300">{String(item.data.rationale)} · {String(item.data.coverageNotes)}</p>
          </li>)}</ol>
        </details>}
        {tools.session.status!=="ARCHIVED" && <details className="my-2">
          <summary className="cursor-pointer text-sm text-amber-300">Record observation</summary>
          <EntryForm tools={tools} kind="OBSERVATION" data={{signpostId:entry.id}} fields={observationFields}
            defaults={{state:"UNKNOWN",coverage:"UNKNOWN",triggerState:"UNKNOWN"}} submit="Record observation"/>
        </details>}
        <div className="my-2"><Link className="text-xs text-amber-300 underline" href={`?feedback=${entry.id}#collection-feedback`}>Create linked review requirement</Link></div>
        <ArchiveEntry tools={tools} entry={entry} submit="Archive signpost"/>
      </details>;
    })}
    {signposts.length<100 && tools.session.status!=="ARCHIVED" && <details><summary className="cursor-pointer text-amber-300">Create signpost</summary>
      <EntryForm tools={tools} kind="SIGNPOST" fields={signpostFields} submit="Create signpost"/>
    </details>}
  </section>;
}
