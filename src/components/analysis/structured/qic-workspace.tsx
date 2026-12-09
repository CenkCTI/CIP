import { label } from "@/lib/analysis/structured/schema";
import { qicDimensions, type QicDimension, type QicSnapshot } from "@/lib/analysis/structured/qic";
import { date, many, options, prose, select } from "./fields";
import { EntryForm, entryOptions, type SessionTools } from "./session-tools";

const qualityFamilies = [
  ["source","Source reliability A–F",["A","B","C","D","E","F","Not evaluated","Unavailable"]],
  ["annotation","Annotation credibility 1–6",["1","2","3","4","5","6","Not evaluated","Unavailable"]],
  ["assertion","Assertion credibility 1–6",["1","2","3","4","5","6","Not evaluated","Unavailable"]],
  ["lineage","Recorded reporting lineage",["INDEPENDENT_OBSERVATION","CITES","DERIVED_FROM","SHARES_PRIMARY_SOURCE","UNCLEAR"]],
] as const;

function Distribution({ snapshot }: { snapshot:QicSnapshot }) {
  return <div className="grid gap-2 sm:grid-cols-2">
    {qualityFamilies.map(([key,title,grades])=><section className="rounded border border-stone-800 p-2" key={key}>
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-1 text-xs">
        {grades.map(grade=><div key={grade} className="min-w-0">
          <dt className="break-words text-stone-400">{label(grade)}</dt><dd>{snapshot.counts[key]?.[grade]??0}</dd>
        </div>)}
        {key!=="lineage" && <div><dt className="text-stone-400">Stale reviews</dt><dd>{snapshot.stale[key]??0}</dd></div>}
      </dl>
    </section>)}
  </div>;
}

export function QicWorkspace({ tools, snapshot, unavailable, selected }: {tools:SessionTools;snapshot:QicSnapshot|null;unavailable:boolean;selected?:string}) {
  const scope=tools.entries.find(e=>e.kind==="QIC_SCOPE");
  const material=entryOptions(tools.entries,["MATERIAL"]);
  return <section className="card space-y-3">
    <h2 className="font-semibold">Quality of Information Check</h2>
    <p className="text-xs text-stone-400">Distributions are descriptive. Stale reviews overlap the grade counts. Recorded lineage represents analyst-reviewed reporting relationships.</p>
    <details id={scope?.id} open={!scope||scope.id===selected}><summary className="cursor-pointer text-amber-300">Evaluation scope {scope && `· ${label(String(scope.data.scope))}`}</summary>
      {scope && <p className="my-2 text-sm text-stone-300">{String(scope.data.definition)}</p>}
      <EntryForm tools={tools} kind="QIC_SCOPE" entry={scope}
        defaults={scope?.data??{scope:"SELECTED",material:[]}}
        fields={[select("scope","Population",[{value:"SELECTED",label:"Selected material"},{value:"INVESTIGATION",label:"Entire Investigation"}]),
          many("material","Selected material (empty includes all session references)",material),prose("definition","What question and period does this scope cover?",10,2000),
        ]} submit="Save scope revision"/>
    </details>
    {unavailable && <p role="alert" className="text-sm text-amber-300">Information quality overview unavailable.</p>}
    {snapshot && <Distribution snapshot={snapshot}/>}
    {scope && (Object.entries(qicDimensions) as [QicDimension,readonly string[]][]).map(([dimension,states])=>{
      const entry=tools.entries.find(e=>e.kind==="QIC_DIMENSION" && e.data.dimension===dimension);
      const old=entry?.data.snapshot as QicSnapshot | undefined;
      const changed=Boolean(entry && (!snapshot || old?.token!==snapshot.token || entry.data.scopeRevision!==scope.revision
        || (typeof entry.data.reviewOn==="string" && entry.data.reviewOn<=new Date().toISOString().slice(0,10))));
      return <details className="rounded border border-stone-800 p-3" key={dimension} id={entry?.id} open={Boolean(entry&&entry.id===selected)}>
        <summary className="cursor-pointer text-sm">{label(dimension)} · {entry?label(String(entry.data.state)):"Not assessed"}</summary>
        {changed && <p className="text-sm text-amber-300">{unavailable?"Current quality unavailable":"Review Required · Scope, date or inputs changed"}</p>}
        {entry && <p className="my-2 whitespace-pre-wrap text-sm text-stone-300">{String(entry.data.rationale)}</p>}
        {old && <details className="my-2"><summary className="cursor-pointer text-xs text-stone-400">Quality at assessment · Revision {entry?.revision}</summary>
          <Distribution snapshot={old}/>
        </details>}
        {snapshot && <EntryForm tools={tools} kind="QIC_DIMENSION" entry={entry} data={{dimension}} defaults={entry?.data??{state:"UNKNOWN"}}
          fields={[select("state","Assessment",options(states)),date("reviewOn","Review date"),prose("rationale","Rationale",10,2000),
            prose("limitations","Limitations",0,2000),many("material","Relevant material",material),
          ]} submit="Save dimension assessment"/>}
      </details>;
    })}
  </section>;
}
