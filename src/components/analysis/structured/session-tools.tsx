import Link from "next/link";
import { findingTypes, label, materialLink, materialRoles, materialTypes, relationTypes, type AnalysisEntry, type AnalysisSession, type Material } from "@/lib/analysis/structured/schema";
import { materialChoices, value, type Search } from "@/lib/analysis/structured/queries";
import { many, options, prose, select, short } from "./fields";
import { MutationForm, type AnalysisField, type FieldOption } from "./mutation-form";

export type SessionTools = { session: AnalysisSession; endpoint: string; entries: AnalysisEntry[] };
export const envelope = (session: AnalysisSession) => ({ sessionId: session.id, expected: session.revision });
export const entryOptions = (entries: AnalysisEntry[], kinds: string[]) => entries.filter(item => kinds.includes(item.kind) && !item.archived)
  .map(item => ({ value: item.id, label: String(item.data.title ?? item.data.statement ?? (item.data.basis as Material | undefined)?.label ?? label(item.kind)).slice(0, 130) }));

export function EntryForm({ tools, kind, entry, fields = [], defaults, heading, submit, data }: {
  tools: SessionTools; kind: string; entry?: AnalysisEntry; fields?: AnalysisField[]; defaults?: Record<string, unknown>; heading?: string; submit: string; data?: Record<string, unknown>;
}) {
  if (tools.session.status === "ARCHIVED") return null;
  return <MutationForm endpoint={tools.endpoint} envelope={envelope(tools.session)} heading={heading} submit={submit}
    fields={fields} defaults={defaults ?? entry?.data} fixed={{ op: "ENTRY", kind, entryId: entry?.id, data }} />;
}
export function ArchiveEntry({ tools, entry, submit = "Archive record" }: { tools: SessionTools; entry: AnalysisEntry; submit?: string }) {
  if (tools.session.status === "ARCHIVED") return null;
  return <MutationForm endpoint={tools.endpoint} envelope={envelope(tools.session)} submit={submit}
    fixed={{ op: "ARCHIVE", kind: entry.kind, entryId: entry.id }} />;
}

export function MaterialContext({ material }: { material?: Material | null }) {
  if (!material) return <p className="text-sm text-amber-300">Material unavailable</p>;
  return <dl className="grid gap-1 text-xs text-stone-300">
    <div><dt className="inline text-stone-400">Availability </dt><dd className="inline">{label(material.availability)}</dd></div>
    {([["Source reliability", material.source], ["Annotation credibility", material.annotation], ["Assertion credibility", material.assertion]] as const).map(([name, item]) =>
      item && <div key={name}><dt className="inline text-stone-400">{name} </dt><dd className="inline">{item.status && item.status !== "ACTIVE" ? "Unavailable" : item.grade ?? "Not evaluated"}{item.stale ? " · Stale" : ""}</dd></div>)}
    {material.source?.title && <div><dt className="inline text-stone-400">Source </dt><dd className="inline">{material.source.title}</dd></div>}
    {material.type === "SOURCE_CLAIM_ASSERTION" && <div><dt className="inline text-stone-400">Reporting lineage </dt>
      <dd className="inline">{material.lineage === null ? "Unavailable or beyond preview limit" : material.lineage.map(([, relation]) => label(relation)).join(", ") || "No recorded relation"}</dd></div>}
    {material.type === "MITRE" && material.attack && <div><dt className="inline text-stone-400">Technique mapping context </dt>
      <dd className="inline">{material.attack.mappingCount??0} explicit annotation mapping{material.attack.mappingCount===1?"":"s"}{material.attack.mappingsTruncated?" · first 100 shown":""}. Mapping is not an observed assessment.</dd></div>}
    {material.type === "BEHAVIOR_ASSESSMENT" && material.attack && <>
      <div><dt className="inline text-stone-400">Pinned assessment </dt><dd className="inline">Revision {material.attack.assessmentRevision} · {label(material.status??"")} · {material.attack.scope}</dd></div>
      <div><dt className="inline text-stone-400">Assessment context </dt><dd className="inline">{material.attack.context}</dd></div>
      {material.attack.reviewRequired&&<div className="font-semibold text-amber-300">Assessment itself requires provenance review</div>}
      <div className="text-stone-500">This is an analytical interpretation, not taxonomy, source quality, confidence, independent confirmation or attribution.</div>
    </>}
  </dl>;
}

export function Picker({ tools, filters, choices, picked }: {
  tools: SessionTools; filters: Search; choices: Awaited<ReturnType<typeof materialChoices>>;
  picked?: Material | null;
}) {
  const { session, entries } = tools;
  if (session.status === "ARCHIVED") return null;
  const root = `/projects/${session.project_id}/analysis/${session.id}`;
  const linked = entries.filter(entry => entry.kind === "MATERIAL" && !entry.archived);
  const fields = [select("role", "Reference role", options(materialRoles))];
  const query = (updates: Record<string, string>) => `${root}?${new URLSearchParams(Object.fromEntries(
    Object.entries({ ...filters, ...updates }).map(([key, val]) => [key, value(val)]))).toString()}`;
  return <details className="card" open={Boolean(picked || filters.type || filters.materialQ)}>
    <summary className="cursor-pointer font-semibold">Add Intelligence Material</summary>
    {picked && <article className="mt-3 space-y-2 rounded border border-amber-800 p-3">
      <Link href={materialLink(session.project_id, picked)} className="text-sm text-amber-300 underline">{picked.label}</Link>
      <MaterialContext material={picked} />
      {linked.some(e => e.data.type === picked.type && e.data.recordId === picked.id)
        ? <p className="text-xs">Already linked</p>
        : <EntryForm tools={tools} kind="MATERIAL" fields={fields} defaults={{role:"CONTEXT"}} data={{type:picked.type,recordId:picked.id,reason:""}} submit="Confirm material link" />}
    </article>}
    <form action={root} className="mt-3 grid gap-2 sm:grid-cols-2">
      <label className="text-xs">Material type<select className="field mt-1" name="type" defaultValue={choices.type}>
        {options(materialTypes).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="text-xs">Search material<input className="field mt-1" name="materialQ" maxLength={100} defaultValue={value(filters.materialQ)} /></label>
      <label className="text-xs">Source ID (optional)<input className="field mt-1" name="source" maxLength={36} defaultValue={value(filters.source)} /></label>
      <button className="citem-button self-end">Search inventory</button>
    </form>
    {choices.error ? <p className="mt-3 text-sm text-amber-300" role="alert">Material search unavailable.</p> :
      <ul className="mt-3 space-y-2">{choices.items.map(item => <li className="rounded border border-stone-800 p-2" key={item.id}>
        <Link className="text-sm font-medium text-amber-300 underline" href={query({pickType:choices.type,pickId:item.id})}>{item.title}</Link>
        {item.preview && <p className="break-words text-xs text-stone-400">{item.preview}</p>}
        {item.grade != null && <p className="text-xs">Annotation credibility · {item.grade}</p>}
        {linked.some(e => e.data.type === choices.type && e.data.recordId === item.id) && <p className="text-xs">Already linked</p>}
      </li>)}
      {!choices.items.length && <li className="text-xs text-stone-400">No matching material.</li>}
      </ul>}
    <div className="mt-2 flex gap-3 text-xs">
      {choices.page > 1 && <Link className="text-amber-300 underline" href={query({materialPage:String(choices.page - 1)})}>Previous material page</Link>}
      {(choices.count ?? 0) > choices.page * 20 && <Link className="text-amber-300 underline" href={query({materialPage:String(choices.page + 1)})}>Next material page</Link>}
    </div>
  </details>;
}

export function SessionFindings({ tools, selected }: { tools: SessionTools; selected?:string }) {
  const material = entryOptions(tools.entries, ["MATERIAL"]);
  const objects = entryOptions(tools.entries, ["IDEA","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION"]);
  const fields = [
    select("type","Finding type",options(findingTypes)), short("title","Finding title",3,160),
    prose("statement","Statement",10,3000), prose("rationale","Rationale",10,2000), prose("limitations","Limitations",0,2000),
    many("supporting","Supporting material",material), many("contradicting","Contradicting material",material), many("objects","Related method records",objects),
  ];
  return <section className="card space-y-3">
    <h2 className="font-semibold">Analytical findings</h2>
    {tools.entries.filter(e => e.kind === "FINDING" && !e.archived).map(entry => <details className="rounded border border-stone-800 p-3" id={entry.id} key={entry.id} open={selected===entry.id}>
      <summary className="cursor-pointer">{String(entry.data.title)} · Revision {entry.revision}</summary>
      <p className="my-2 whitespace-pre-wrap text-sm text-stone-300">{String(entry.data.statement)}</p>
      <p className="my-2 whitespace-pre-wrap text-xs text-stone-400">{String(entry.data.rationale)}</p>
      <EntryForm tools={tools} kind="FINDING" entry={entry} fields={fields} submit="Save finding revision" />
      <ArchiveEntry tools={tools} entry={entry} submit="Archive finding" />
      <Link className="inline-block text-sm text-amber-300 underline"
        href={`/projects/${tools.session.project_id}/judgments?session=${tools.session.id}&finding=${entry.id}`}>Use finding in judgment</Link>
    </details>)}
    {tools.session.status !== "ARCHIVED" && <details><summary className="cursor-pointer text-amber-300">New finding</summary>
      <EntryForm tools={tools} kind="FINDING" fields={fields} defaults={{type:"OBSERVATION"}} submit="Create finding" />
    </details>}
  </section>;
}

export function SessionFeedback({ tools, targets, current, initialOrigin }: {
  tools: SessionTools; targets: FieldOption[]; current: Map<string, Material | null>; initialOrigin?:string;
}) {
  const root = `/projects/${tools.session.project_id}`;
  const origins = entryOptions(tools.entries, ["FINDING","IDEA","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION","DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK","MATERIAL"]);
  return <section id="collection-feedback" className="card space-y-3">
    <h2 className="font-semibold">Collection feedback</h2>
    <ul className="space-y-2">{tools.entries.filter(e => e.kind === "FEEDBACK" && !e.archived).map(entry => {
      const basis = entry.data.basis as Material;
      const live = current.get(entry.id);
      return <li key={entry.id} id={entry.id} className="text-sm">
        <Link href={materialLink(tools.session.project_id,basis)} className="text-amber-300 underline">
          {label(basis.type)} {basis.id.slice(0,8)}</Link> · {live?.status ? label(live.status) : "Unavailable"}
        <p className="text-xs text-stone-400">{String(entry.data.reason)}</p>
      </li>;
    })}</ul>
    <Link href={root + "/collection"} className="text-sm text-amber-300 underline">Open Collection Planning</Link>
    {tools.session.status !== "ARCHIVED" && <div className="grid gap-3">
      {(["INFORMATION_GAP","COLLECTION_REQUIREMENT"] as const).map(type => <details key={type} open={Boolean(initialOrigin && type==="COLLECTION_REQUIREMENT")}>
        <summary className="cursor-pointer text-amber-300">{type === "INFORMATION_GAP" ? "Create or link Information Gap" : "Create or link Collection Requirement"}</summary>
        <EntryForm tools={tools} kind="FEEDBACK" data={{type,gapId:null}} defaults={{originId:initialOrigin}} fields={[
          select("recordId","Existing record (optional)",targets.filter(target=>target.label.startsWith(type)),true),
          prose("description","New record description",0,type === "INFORMATION_GAP" ? 1000 : 4000), prose("reason","Feedback rationale",10,2000),
          select("originId","Originating method record or finding",origins,true),
          ...(type === "COLLECTION_REQUIREMENT" ? [select("gapId","Link new requirement to gap",targets.filter(target=>target.label.startsWith("INFORMATION_GAP")),true)] : []),
        ]} submit="Save collection feedback" />
      </details>)}
    </div>}
  </section>;
}

export function SessionRelations({ tools, candidates }: { tools: SessionTools; candidates: FieldOption[] }) {
  const projectId = tools.session.project_id;
  return <section className="card space-y-3">
    <h2 className="font-semibold">Related analyses</h2>
    {tools.entries.filter(e => e.kind === "RELATION" && !e.archived).map(entry => <div key={entry.id} id={entry.id} className="text-sm">
      <Link className="text-amber-300 underline" href={`/projects/${projectId}/analysis/${String(entry.data.sessionId)}`}>
        {candidates.find(candidate=>candidate.value===entry.data.sessionId)?.label ?? "Related session"}</Link> · {label(String(entry.data.type))}
    </div>)}
    {candidates.length > 0 && <EntryForm tools={tools} kind="RELATION" fields={[
      select("sessionId","Related session",candidates), select("type","Relationship",options(relationTypes)), prose("reason","Relationship rationale",10,2000),
    ]} submit="Link analysis" />}
  </section>;
}
