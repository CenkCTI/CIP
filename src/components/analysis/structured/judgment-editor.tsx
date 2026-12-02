import Link from "next/link";
import { basisLink, confidenceLevels, judgmentStatuses, type Binding, type Judgment, type JudgmentBasis } from "@/lib/analysis/structured/judgments";
import { label } from "@/lib/analysis/structured/schema";
import { many, options, prose, select, short } from "./fields";
import { MutationForm, type FieldOption } from "./mutation-form";

export type JudgmentChoices={questions:FieldOption[];sessions:FieldOption[];hypotheses:FieldOption[];gaps:FieldOption[];entries:FieldOption[];replacements:FieldOption[]};

export function JudgmentEditor({projectId,judgment,choices,basis,seed}:{projectId:string;judgment?:Judgment;choices:JudgmentChoices;basis:JudgmentBasis[];seed?:Record<string,unknown>}) {
  const keep=(list:FieldOption[],roles:string[])=>[...new Map([...basis.filter(item=>roles.includes(item.role)).map(item=>({
    value:item.record_id,label:item.binding.label,
  })),...list].map(item=>[item.value,item])).values()];
  const lifecycle=judgment?.status==="ARCHIVED"||judgment?.status==="SUPERSEDED"?["DRAFT"]:judgment?judgmentStatuses:["DRAFT"];
  const entryOptions=keep(choices.entries,["SUPPORTING","CONTRADICTING","LIMITATION"]);
  return <section className="card space-y-3">
    <h2 className="font-semibold">{judgment?"Revise analytical judgment":"Create draft judgment"}</h2>
    <p className="text-sm text-stone-400">Save as In review to capture the basis. Inspect it, then choose Reviewed. Confidence is assigned by the analyst.</p>
    <MutationForm endpoint={`/api/projects/${projectId}/analysis/judgments`} submit={judgment?"Save judgment revision":"Create draft judgment"}
      envelope={{judgmentId:judgment?.judgment_id??null,expected:judgment?.id??null}} after={judgment?undefined:`/projects/${projectId}/judgments/{id}`}
      defaults={judgment ? {...judgment.data,status:lifecycle.includes(judgment.status)?judgment.status:"DRAFT",
        replacementId:lifecycle.includes("SUPERSEDED")?judgment.data.replacementId:null,changeRationale:""}:{status:"DRAFT",...seed}}
      fields={[
        short("title","Title",3,160),select("status","Lifecycle",options(lifecycle)),
        select("questionId","Linked Intelligence Question",choices.questions,true),
        prose("question","Analytical question",5,2000),prose("statement","Judgment statement",0,4000),
        select("confidence","Analytical confidence",options(confidenceLevels),true),
        prose("confidenceRationale","Confidence rationale",0,2000),
        many("sessions","Analytical session basis",keep(choices.sessions,["SESSION"])),
        many("hypotheses","Working hypotheses",keep(choices.hypotheses,["HYPOTHESIS"])),
        many("gaps","Information gaps",keep(choices.gaps,["GAP"])),
        many("supporting","Supporting material or analytical records",entryOptions),
        many("contradicting","Contradicting material or analytical records",entryOptions),
        many("limiting","Limiting findings or analytical records",entryOptions),
        prose("limitations","Limitations",0,2000),prose("alternatives","Alternative explanations",0,2000),
        prose("implications","Analytical implications",0,2000),prose("changeConditions","Conditions for reevaluation",0,2000),
        select("replacementId","Replacement judgment for supersession",choices.replacements,true),
        prose("changeRationale","Revision or review rationale",10,2000),
      ]}/>
  </section>;
}

export function JudgmentBasisList({projectId,basis,compare=false}:{projectId:string;basis:JudgmentBasis[];compare?:boolean}) {
  return <ul className="space-y-2">
    {basis.map(item=>{
      const current=item.current_binding;
      const changed=compare&&JSON.stringify(item.binding)!==JSON.stringify(current);
      return <li className="rounded border border-stone-800 p-2 text-sm" key={item.id}>
        <Link className="text-amber-300 underline" href={basisLink(projectId,item.binding)}>{item.binding.label}</Link>
        <p className="text-xs text-stone-400">{label(item.role)}{item.binding.revision!=null?` · Saved revision ${item.binding.revision}`:""}</p>
        {changed && <div className="mt-1 text-xs text-amber-200">
          <p>Review Required · {current? `Current ${current.revision!=null?`revision ${current.revision}`:"provenance"}`:"Dependency unavailable"}</p>
          {current?.updatedAt && <p>Last record update {current.updatedAt.slice(0,10)}</p>}
          <details className="mt-1"><summary className="cursor-pointer">Compare saved and current provenance</summary>
            {[[ "At assessment",item.binding ],["Current",current]].map(([heading,binding])=>
              <div key={String(heading)}><p className="mt-1 font-semibold">{String(heading)}</p>
                <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded bg-black/30 p-2">{JSON.stringify(binding as Binding|null,null,2)}</pre>
              </div>)}
          </details>
        </div>}
      </li>;
    })}
    {basis.length===0&&<li className="text-sm text-stone-400">No analytical basis recorded.</li>}
  </ul>;
}
