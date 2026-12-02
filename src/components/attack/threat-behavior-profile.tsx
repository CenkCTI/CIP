import Link from "next/link";
import {loadThreatBehaviorProfile,profilePageSize,type ProfileModule} from "@/lib/attack/threat-profiles";

export async function ThreatBehaviorProfile({projectId,module,profileId,page,compare,entity,historical=false}:{projectId:string;module:ProfileModule;profileId:string;page:number;compare?:string;entity:Record<string,unknown>;historical?:boolean}){
  const data=await loadThreatBehaviorProfile(projectId,module,profileId,page,compare);
  const root=`/projects/${projectId}/${module}/${profileId}`;
  if(!data)return <section className="card"><h2 className="text-lg font-semibold">Threat Behavior Profile</h2><p role="status" className="text-amber-300">Profile read model unavailable. Verify migration 098. Existing entity relationships remain available below.</p></section>;
  const name=String(entity.name??"Profile");
  const {summary}=data;
  const href=(p:number)=>root+"?"+new URLSearchParams({profilePage:String(p),...(compare?{compare}:{}),...(historical?{historical:"1"}:{})}).toString()+"#behavior-profile";
  return <section id="behavior-profile" className="card space-y-4">
    <header><p className="citem-label">Adversary Behavior Analysis / {module}</p><h2 className="text-xl font-semibold text-stone-100">Threat Behavior Profile · {name}</h2>
      <p className="mt-1 text-sm text-stone-400">Explicit Investigation relationships only. Associated techniques do not establish use, observation, attribution, attack frequency or confidence.</p></header>
    {module==="malware"&&<p className="rounded border border-stone-800 p-3 text-xs text-stone-300"><strong>Recorded malware behavior / capability:</strong> {String(entity.behavior||"Not recorded")}<br/>Capability and source-reported behavior are not evidence of observed use in this Investigation.</p>}
    {module==="campaigns"&&<p className="text-xs text-stone-400">Recorded campaign dates: {String(entity.start_date||"Unknown")} – {String(entity.end_date||"Unknown")}. Explicit campaign timeline links below remain separate from technique associations.</p>}
    {module==="actors"&&<p className="text-xs text-stone-400">Related campaigns are shown in the existing actor relationship section below; technique overlap does not establish campaign membership or actor attribution.</p>}
    <div className="grid gap-2 sm:grid-cols-5">{Object.entries({ "Unique techniques":summary.unique_techniques,"Tactic memberships":summary.tactic_memberships,"Parent techniques":summary.parent_techniques,"Sub-techniques":summary.subtechniques,"Unresolved legacy":summary.unresolved }).map(([label,n])=><div key={label} className="rounded border border-stone-800 p-2"><strong className="text-xl text-stone-100">{n}</strong><p className="text-xs text-stone-400">{label}</p></div>)}</div>
    <div><h3 className="font-medium text-stone-200">Official tactic distribution</h3><p className="text-xs text-stone-500">A technique may belong to multiple tactics. Membership counts are not unique technique counts. Unresolved taxonomy is excluded.</p>
      {data.tactics.length?<div className="mt-2 grid gap-2 sm:grid-cols-2">{data.tactics.map(t=><div key={t.tactic} className="rounded border border-stone-800 p-2 text-xs"><div className="flex justify-between gap-2"><span>{t.tactic}</span><strong>{t.technique_count}</strong></div><div className="mt-2 h-1.5 rounded bg-stone-800"><div className="h-full rounded bg-amber-600" style={{width:`${100*t.technique_count/Math.max(1,summary.unique_techniques)}%`}}/></div></div>)}</div>:<p className="text-xs text-stone-400">No official tactic memberships available.</p>}
    </div>
    <h3 className="font-medium text-stone-200">Explicit technique associations</h3>
    {data.rows.length===0&&<p className="text-sm text-stone-400">No associations on this page. Missing links may reflect incomplete data.</p>}
    {data.rows.map(t=>{
      const assessment=data.assessments?.find(a=>a.mitre_technique_id===t.mitre_technique_id);
      const mappings=data.mappings?.filter(m=>m.mitre_technique_id===t.mitre_technique_id);
      return <article key={t.mitre_technique_id} className="space-y-2 rounded border border-stone-800 p-3">
        <div className="flex flex-wrap justify-between gap-2"><Link className="font-medium text-amber-300 underline" href={`/projects/${projectId}/mitre/${t.mitre_technique_id}`}>{t.attack_id} · {t.official_name??t.analyst_name}</Link><span className="citem-badge">{t.catalog_status}</span></div>
        <p className="text-xs text-stone-400">Official tactics: {t.official_tactics.join(", ")||"Unavailable"} · {t.technique_kind} · {t.release_version?"ATT&CK "+t.release_version:"Unverified legacy"}{t.technique_kind==="SUBTECHNIQUE"?(t.parentAttackId?" · Parent "+t.parentAttackId:t.officialMetadataAvailable?" · Parent not recorded in this release":" · Parent reference unavailable"):""}</p>
        <p className="text-xs text-stone-400">Relationship origin: explicit Investigation link ({t.relationship_table}); created {t.linked_at}. Relationship-specific observation/rationale not recorded in the existing link.</p>
        {t.officialUrl&&<a href={t.officialUrl} target="_blank" rel="noreferrer" className="text-xs text-amber-300 underline">Official MITRE definition</a>}
        {t.official_name&&t.official_name!==t.analyst_name&&<p className="text-xs text-stone-400">Preserved analyst name: {t.analyst_name}</p>}
        <div className="rounded bg-black/10 p-2 text-xs text-stone-400">
          <strong className="text-stone-200">Investigation assessment context — not an entity-level assessment</strong>
          {assessment?<><p>{assessment.assessment_status} · revision {assessment.revision} · {assessment.review_required?"Review Required":"Current"} · {assessment.assessment_scope}</p><p>{assessment.assessment_context}</p><p>Observation window: {assessment.observation_start??"Not recorded"} – {assessment.observation_end??"Not recorded"}</p><p>{assessment.limitations}</p></>:<p>{data.assessments===null?"Assessment context unavailable.":"No Investigation assessment recorded."}</p>}
        </div>
        <div className="space-y-2"><strong className="text-xs text-stone-300">Explicitly co-linked annotation context</strong>
          <p className="text-xs text-stone-500">Both the entity and technique are linked to this exact annotation. This is not a verified entity–behavior relationship.</p>
          {mappings?.length?mappings.map(m=><div key={m.mapping_id+":"+m.entity_output_id} className="rounded border border-stone-800 p-2 text-xs space-y-1">
            <Link href={`/projects/${projectId}/sources/${m.source_id}?annotation=${m.annotation_id}`} className="text-amber-300 underline">{m.source_title} · page {m.page_number??"—"}</Link>
            {m.archived_at&&<p className="text-amber-300">Archived source</p>}
            <p className="whitespace-pre-wrap break-words text-stone-300">{m.source_wording??"Original mapping wording not recorded"}</p>
            <p>{m.mapping_context??"Legacy context not recorded"} · {m.mapping_origin} · entity link {m.entity_mapping_origin} · {m.attack_catalog_release??"Legacy release unknown"}</p>
            <p>{m.mapping_rationale??"Rationale not recorded"}</p>
            <p>Source reliability: {m.source_reliability??"Not evaluated"}{m.source_reliability_stale?" (stale)":""} · Information credibility: {m.credibility??"Not evaluated"}{m.credibility_stale?" (stale)":""} · {m.subject_status??"Quality status unavailable"}</p>
            {m.evidence_id&&<Link className="text-amber-300 underline" href={`/projects/${projectId}?tab=evidence&view=evidence`}>Evidence Library (linked evidence ID: {m.evidence_id})</Link>}
          </div>):<p className="text-xs text-stone-400">{data.mappings===null?"Source context unavailable.":(data.mappingCount??0)>100?"No context in the bounded result; additional mappings may exist.":"No explicitly co-linked annotation recorded."}</p>}
        </div>
      </article>;
    })}
    {data.mappingCount!==null&&data.mappingCount>100&&<p className="text-xs text-amber-300">Showing at most 100 of {data.mappingCount} source contexts for this technique page; results are partial.</p>}
    <nav aria-label="Profile pagination" className="flex gap-3 text-sm">{page>1&&<Link href={href(page-1)} className="text-amber-300">Previous</Link>}<span>Page {page}</span>{page*profilePageSize<summary.unique_techniques&&<Link href={href(page+1)} className="text-amber-300">Next</Link>}</nav>
    <div className="border-t border-stone-800 pt-3 space-y-2"><h3 className="font-medium text-stone-200">Descriptive profile comparison</h3><p className="text-xs text-stone-400">Compare explicitly associated techniques only. No attribution probability or similarity score. Missing associations may reflect incomplete data. Picker limited to first 100 entities per type.</p>
      {data.optionsAvailable?<form action={root+"#behavior-profile"} method="get" className="flex flex-wrap gap-2">{historical&&<input type="hidden" name="historical" value="1"/>}<label className="flex-1">Compare with<select className="field" name="compare" defaultValue={compare??""}><option value="">Select another profile</option>{data.options.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label><button className="citem-button" type="submit">Compare</button><Link className="citem-button-ghost" href={root+(historical?"?historical=1":"")+"#behavior-profile"}>Clear</Link></form>:<p className="text-xs text-amber-300">Comparison options unavailable.</p>}
      {data.compareError&&<p role="alert" className="text-amber-300">Selected comparison unavailable.</p>}
      {data.comparison&&compare&&<p className="text-xs text-stone-400">For the selected profile’s separately scoped provenance, open <Link className="text-amber-300 underline" href={`/projects/${projectId}/${compare.startsWith("ACTOR:")?"actors":compare.startsWith("CAMPAIGN:")?"campaigns":"malware"}/${compare.split(":")[1]}#behavior-profile`}>{data.options.find(x=>x.value===compare)?.label??"selected profile"}</Link>. Shared taxonomy does not merge source contexts.</p>}
      {data.comparison&&<div className="grid gap-2 sm:grid-cols-3">{(["shared","only_a","only_b"] as const).map(kind=><div key={kind} className="rounded border border-stone-800 p-2"><strong>{kind==="shared"?"Shared":kind==="only_a"?"Only this profile":"Only selected profile"} · {data.comparison?.[kind]}</strong>{data.comparison?.items.filter(x=>x.kind===kind).map(x=><Link className="block text-xs text-amber-300" key={x.technique_id} href={`/projects/${projectId}/mitre/${x.technique_id}`}>{x.attack_id} · {x.name}</Link>)}{(data.comparison?.[kind]??0)>50&&<p className="text-xs">First 50 shown; count is exact.</p>}</div>)}</div>}
    </div>
  </section>;
}
