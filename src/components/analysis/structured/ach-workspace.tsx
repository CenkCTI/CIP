import Link from "next/link";
import { consistencyStates, diagnosticities } from "@/lib/analysis/structured/ach";
import { label, type AnalysisEntry } from "@/lib/analysis/structured/schema";
import { value, type Search } from "@/lib/analysis/structured/queries";
import type { HypothesisVersion } from "@/lib/analysis/hypotheses/schema";
import { many, options, order, prose, select } from "./fields";
import { ArchiveEntry, EntryForm, entryOptions, type SessionTools } from "./session-tools";
import type { FieldOption } from "./mutation-form";

const cellLabels: Record<string,string> = {CONSISTENT:"C",INCONSISTENT:"I",NEUTRAL:"N",NOT_ASSESSED:"?"};
const ordered = (entries:AnalysisEntry[],kind:string) => entries.filter(e=>e.kind===kind).sort((a,b)=>Number(a.data.order)-Number(b.data.order));
export type AchRole = {hypothesis_id:string;role:string;source_label_snapshot:string;claim_summary_snapshot:string};

export function AchWorkspace({tools,filters,hypotheses,assumptions,warningIds,roles,unavailable}:{
  tools:SessionTools;filters:Search;hypotheses:HypothesisVersion[];assumptions:FieldOption[];warningIds:Set<string>;roles:AchRole[];unavailable:boolean;
}) {
  const members=ordered(tools.entries,"ACH_HYPOTHESIS");
  const evidence=ordered(tools.entries,"ACH_EVIDENCE");
  const cellByPair=new Map(tools.entries.filter(e=>e.kind==="ACH_CELL").map(e=>[`${e.data.evidenceId}:${e.data.memberId}`,e]));
  const hypothesesById=new Map(hypotheses.map(h=>[h.hypothesis_id,h]));
  const candidateOptions=hypotheses.filter(h=>h.status!=="RETIRED" && !members.some(m=>m.data.hypothesisId===h.hypothesis_id))
    .map(h=>({value:h.hypothesis_id,label:h.title}));
  const archive=tools.session.status==="ARCHIVED";
  const exclude=new Set(Array.isArray(filters.exclude)?filters.exclude:[value(filters.exclude)]);
  const evidenceTerm=value(filters.evidenceQ).slice(0,100).toLocaleLowerCase();
  const shown=evidence.filter(e=>!exclude.has(e.id) && String(e.data.statement).toLocaleLowerCase().includes(evidenceTerm));
  const selectedEvidence=shown.find(e=>e.id===filters.evidence);
  const selectedMember=members.find(e=>e.id===filters.member);
  const selectedCell=selectedEvidence && selectedMember?cellByPair.get(`${selectedEvidence.id}:${selectedMember.id}`):undefined;
  const selectedHypothesis=selectedMember?hypothesesById.get(String(selectedMember.data.hypothesisId)):undefined;
  const root=`/projects/${tools.session.project_id}/analysis`;
  const anchor=(row:AnalysisEntry,column:AnalysisEntry)=>{
    const params=new URLSearchParams({evidence:row.id,member:column.id});
    if (evidenceTerm) params.set("evidenceQ",evidenceTerm);
    for(const id of exclude) if(id) params.append("exclude",id);
    return `?${params.toString()}#ach-cell`;
  };
  const cellState=(row:AnalysisEntry,member:AnalysisEntry)=>String(cellByPair.get(`${row.id}:${member.id}`)?.data.state??"NOT_ASSESSED");
  const activeCount=members.filter(e=>{
    const h=hypothesesById.get(String(e.data.hypothesisId));
    return h && h.status!=="RETIRED";
  }).length;
  return <section className="card min-w-0 space-y-4">
    <h2 className="font-semibold">Analysis of Competing Hypotheses</h2>
    <p className="text-xs text-stone-400">Consistency compares one observation with one alternative. Diagnosticity describes how well that observation distinguishes alternatives. Counts do not select a winner.</p>
    {unavailable && <p role="alert" className="text-sm text-amber-300">Hypothesis or dependency data unavailable.</p>}
    {activeCount<2 && <p className="text-sm text-amber-300" role="status">Comparative analysis needs at least two active alternatives.</p>}
    <div className="grid gap-3 md:grid-cols-2">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Competing hypotheses · {members.length}/8</h3>
        <Link className="text-xs text-amber-300 underline" href={root + "/hypotheses"}>Create or edit a working hypothesis</Link>
        {members.map(member=>{
          const hypothesis=hypothesesById.get(String(member.data.hypothesisId));
          const evidenceRoles=roles.filter(r=>r.hypothesis_id===member.data.hypothesisId);
          return <details className="rounded border border-stone-800 p-2" key={member.id} id={member.id} open={filters.record===member.id||filters.member===member.id}>
            <summary className="cursor-pointer break-words text-sm">{hypothesis?.title??String(member.data.title)}{warningIds.has(member.id)?" · Review Required":""}</summary>
            {hypothesis && <div className="my-2 space-y-1 whitespace-pre-wrap text-xs">
              <p>{hypothesis.status} · Revision {hypothesis.revision}</p><p>{hypothesis.proposition}</p>
              <p>Disconfirmation · {hypothesis.disconfirmation_test}</p><p>Rationale · {hypothesis.rationale}</p>
            </div>}
            {evidenceRoles.length>0 && <ul className="my-2 space-y-1 text-xs text-stone-400">{evidenceRoles.map((item,index)=>
              <li key={index}>M2A {item.role} · {item.source_label_snapshot} · {item.claim_summary_snapshot}</li>)}</ul>}
            <Link className="text-xs text-amber-300 underline" href={`${root}/hypotheses/${String(member.data.hypothesisId)}`}>Original hypothesis and evidence roles</Link>
            {hypothesis && hypothesis.status!=="RETIRED" && <EntryForm tools={tools} kind="ACH_HYPOTHESIS" entry={member}
              data={{hypothesisId:member.data.hypothesisId}} fields={[order()]} submit="Review and save membership"/>}
            <ArchiveEntry tools={tools} entry={member} submit="Remove from comparison"/>
          </details>;
        })}
        {!archive && members.length<8 && candidateOptions.length>0 && <EntryForm tools={tools} kind="ACH_HYPOTHESIS"
          fields={[select("hypothesisId","Existing hypothesis",candidateOptions),order()]} defaults={{order:members.length}} submit="Add hypothesis"/>}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Evidence observations · {evidence.length}/40</h3>
        {evidence.map(row=><details className="rounded border border-stone-800 p-2" key={row.id} id={row.id} open={filters.record===row.id||filters.evidence===row.id}>
          <summary className="cursor-pointer break-words text-sm">{String(row.data.statement)}{warningIds.has(row.id)?" · Review Required":""}</summary>
          <p className="my-2 whitespace-pre-wrap text-xs text-stone-400">Diagnosticity · {label(String(row.data.diagnosticity))} · {String(row.data.diagnosticRationale)}</p>
          <EvidenceForm tools={tools} row={row}/>
          <ArchiveEntry tools={tools} entry={row} submit="Remove evidence row"/>
        </details>)}
        {!archive && evidence.length<40 && entryOptions(tools.entries,["MATERIAL","FINDING"]).length>0 && <details open={Boolean(tools.entries.find(e=>e.id===value(filters.achMaterial)&&e.kind==="MATERIAL"))}>
          <summary className="cursor-pointer text-sm text-amber-300" id="ach-new-evidence">New evidence observation</summary><EvidenceForm tools={tools} initialMaterial={tools.entries.find(e=>e.id===value(filters.achMaterial)&&e.kind==="MATERIAL")?.id}/>
        </details>}
        {!evidence.length && <p className="text-xs text-stone-400">Link material or write a finding, then specify the observation to compare.</p>}
      </section>
    </div>

    <details className="rounded border border-stone-800 p-3" open={Boolean(evidenceTerm || [...exclude].some(Boolean))}>
      <summary className="cursor-pointer text-sm">Sensitivity review and evidence search</summary>
      <form className="mt-2 space-y-2">
        <label className="block text-xs">Search evidence<input className="field mt-1" name="evidenceQ" maxLength={100} defaultValue={value(filters.evidenceQ)}/></label>
        <fieldset className="max-h-40 overflow-auto"><legend className="text-xs">Temporarily exclude observations</legend>
          {evidence.map(row=><label className="flex items-start gap-2 py-1 text-xs" key={row.id}>
            <input type="checkbox" name="exclude" value={row.id} defaultChecked={exclude.has(row.id)}/>{String(row.data.statement)}
          </label>)}
        </fieldset>
        <button className="citem-button">Update comparison view</button>
      </form>
    </details>
    <p className="text-xs text-stone-400">C consistent · I inconsistent · N neutral · ? not assessed. Showing {shown.length} of {evidence.length} evidence rows.</p>
    <div className="overflow-auto rounded border border-stone-800" role="region" aria-label="ACH comparison matrix" tabIndex={0}>
      <table className="w-full min-w-max text-left text-xs">
        <thead><tr className="bg-stone-950"><th scope="col" className="p-2">Evidence</th>
          {members.map(member=><th scope="col" className="max-w-40 break-words p-2" key={member.id}>{String(member.data.title)}</th>)}</tr></thead>
        <tbody>
          {shown.map(row=><tr key={row.id} className="border-t border-stone-800">
            <th scope="row" className="max-w-52 break-words p-2">{String(row.data.statement)}</th>
            {members.map(member=>{
              const cell=cellByPair.get(`${row.id}:${member.id}`);
              const state=cellState(row,member);
              const stale=Boolean(cell&&(warningIds.has(row.id) || warningIds.has(member.id)
                || cell.data.evidenceRevision!==row.revision || cell.data.hypothesisVersion!==member.data.hypothesisVersion));
              return <td key={member.id} className="p-2">
                <Link href={anchor(row,member)} aria-label={`${String(row.data.statement)} vs ${String(member.data.title)} · ${label(state)}${stale?" · Review required":""}`}
                  className={`inline-block rounded border px-3 py-1.5 underline ${state==="INCONSISTENT"?"border-red-800 text-red-200":state==="NOT_ASSESSED"?"border-stone-700 text-stone-400":"border-stone-700 text-stone-200"}`}>
                  {cellLabels[state]}{stale?" *":""}</Link>
              </td>;
            })}
          </tr>)}
        </tbody>
        <tfoot><tr className="border-t border-stone-700"><th scope="row" className="p-2">Descriptive counts</th>
          {members.map(member=><td className="space-y-1 p-2" key={member.id}>
            {consistencyStates.map(state=><div key={state}>{cellLabels[state]} {shown.filter(row=>cellState(row,member)===state).length}</div>)}
            <div className="text-stone-400">High diagnosticity I · {shown.filter(row=>row.data.diagnosticity==="HIGH"&&cellState(row,member)==="INCONSISTENT").length}</div>
            {shown.length!==evidence.length && <div className="text-amber-200">All rows I · {evidence.filter(row=>cellState(row,member)==="INCONSISTENT").length}</div>}
          </td>)}</tr></tfoot>
      </table>
    </div>
    {selectedEvidence && selectedMember && <section id="ach-cell" className="rounded border border-amber-800 p-3">
      <h3 className="text-sm font-semibold">Assess consistency</h3>
      <p className="mt-1 break-words text-xs text-stone-400">{String(selectedEvidence.data.statement)} · {String(selectedMember.data.title)}</p>
      {selectedCell && <p className="my-2 whitespace-pre-wrap text-xs text-stone-300">Previous rationale · {String(selectedCell.data.rationale)}</p>}
      {warningIds.has(selectedEvidence.id) || warningIds.has(selectedMember.id) || !selectedHypothesis || selectedHypothesis.status==="RETIRED"
        ? <p className="my-2 text-sm text-amber-200">Review the evidence and hypothesis membership before a new cell assessment.</p>
        : <EntryForm tools={tools} kind="ACH_CELL" entry={selectedCell} defaults={selectedCell?.data??{state:"NOT_ASSESSED"}}
          data={{evidenceId:selectedEvidence.id,memberId:selectedMember.id}} fields={[
            select("state","Consistency",options(consistencyStates)),prose("rationale","Cell rationale",10,2000),
          ]} submit="Save consistency assessment"/>}
    </section>}
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">Assumption dependencies</h3>
      {tools.entries.filter(e=>e.kind==="ACH_ASSUMPTION").map(entry=><div className="text-xs" key={entry.id} id={entry.id}>
        <Link className="text-amber-300 underline" href={`${root}/${String(entry.data.targetSession)}?workspace=records&record=${String(entry.data.assumptionId)}#${String(entry.data.assumptionId)}`}>
          {assumptions.find(a=>a.value===entry.data.assumptionId)?.label??"Related assumption"}</Link>
        {warningIds.has(entry.id)&&" · Review Required"}
        <EntryForm tools={tools} kind="ACH_ASSUMPTION" entry={entry} data={{assumptionId:entry.data.assumptionId}}
          fields={[prose("rationale","Reason for reliance",10,2000)]} submit="Review assumption link"/>
        <ArchiveEntry tools={tools} entry={entry} submit="Remove assumption link"/>
      </div>)}
      {assumptions.length>0 && !archive && <details><summary className="cursor-pointer text-xs text-amber-300">Link an assumption</summary>
        <EntryForm tools={tools} kind="ACH_ASSUMPTION" fields={[select("assumptionId","Project assumption",assumptions),
          prose("rationale","Reason for reliance",10,2000)]} submit="Link assumption"/>
      </details>}
    </section>
  </section>;
}

function EvidenceForm({tools,row,initialMaterial}:{tools:SessionTools;row?:AnalysisEntry;initialMaterial?:string}) {
  return <EntryForm tools={tools} kind="ACH_EVIDENCE" entry={row} defaults={row?.data??{diagnosticity:"NOT_ASSESSED",order:0,material:initialMaterial?[initialMaterial]:[]}}
    fields={[prose("statement","Evidence proposition or observation",8,3000),prose("rationale","Why this observation is relevant",10,2000),order(),
      select("diagnosticity","Diagnosticity",options(diagnosticities)),prose("diagnosticRationale","Diagnosticity rationale",0,2000),
      many("material","Supporting material or findings (1–12)",entryOptions(tools.entries,["MATERIAL","FINDING"])),
    ]} submit={row?"Review and save evidence":"Add evidence row"}/>;
}
