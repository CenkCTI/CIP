import Link from "next/link";
import { DiamondNetworkRecords } from "@/components/analysis/structured/diamond-network-records";
import { DiamondNetworkBoard } from "@/components/analysis/structured/visual/diamond-network-board";
import { projectNetwork } from "@/lib/analysis/structured/visual/diamond-network-projection";
import { entryOptions } from "@/components/analysis/structured/session-tools";
import { PyramidRecords } from "@/components/analysis/structured/pyramid-records";
import { PyramidBoard } from "@/components/analysis/structured/visual/pyramid-board";
import { projectPyramid } from "@/lib/analysis/structured/visual/pyramid-projection";
import { KillChainRecords } from "@/components/analysis/structured/kill-chain-records";
import { KillChainBoard } from "@/components/analysis/structured/visual/kill-chain-board";
import { projectKillChain,chainComparison } from "@/lib/analysis/structured/visual/kill-chain-projection";
import { DiamondRecords } from "@/components/analysis/structured/diamond-records";
import { DiamondBoard } from "@/components/analysis/structured/visual/diamond-board";
import { projectDiamond } from "@/lib/analysis/structured/visual/diamond-projection";
import { VisualWorkspace, type WorkspaceMode } from "@/components/analysis/structured/visual/visual-workspace";
import { projectBrainstorm, compareIdeaText } from "@/lib/analysis/structured/visual/brainstorm-projection";
import { brainstormTargets, brainstormOrigins } from "@/lib/analysis/structured/visual/brainstorm-targets";
import { projectKac } from "@/lib/analysis/structured/visual/kac-projection";
import { loadKacDependencies } from "@/lib/analysis/structured/visual/kac-dependencies";
import { projectQic, qualitySelection } from "@/lib/analysis/structured/visual/qic-projection";
import { loadQicDrilldown } from "@/lib/analysis/structured/visual/qic-drilldown";
import { projectAch, type AssumptionLookup } from "@/lib/analysis/structured/visual/ach-projection";
import { projectSession } from "@/lib/analysis/structured/visual/projection";
import { projectIsc } from "@/lib/analysis/structured/visual/isc-projection";
import { iscContext } from "@/lib/analysis/structured/visual/isc-queries";
import { SignpostsWorkspace } from "@/components/analysis/structured/signposts-workspace";

import { AchWorkspace, type AchRole } from "@/components/analysis/structured/ach-workspace";
import type { HypothesisVersion } from "@/lib/analysis/hypotheses/schema";

import { QicWorkspace } from "@/components/analysis/structured/qic-workspace";
import type { QicSnapshot } from "@/lib/analysis/structured/qic";

import { BrainstormWorkspace, AssumptionsWorkspace, type SessionChoice } from "@/components/analysis/structured/brainstorm-workspace";

import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { label, materialLink, materialRoles, materialTypes, methods, type AnalysisEntry, type AnalysisSession, type Material } from "@/lib/analysis/structured/schema";
import { materialChoices, pageOf, value, type Search } from "@/lib/analysis/structured/queries";
import { MutationForm } from "@/components/analysis/structured/mutation-form";
import { envelope, ArchiveEntry, EntryForm, MaterialContext, Picker, SessionFeedback, SessionFindings, SessionRelations } from "@/components/analysis/structured/session-tools";
import { options, prose, select, sessionFields } from "@/components/analysis/structured/fields";

export default async function SessionPage({ params, searchParams }: {
  params: Promise<{id:string;sessionId:string}>; searchParams: Promise<Search>;
}) {
  const { id, sessionId } = await params;
  if (!z.uuid().safeParse(sessionId).success) notFound();
  const context = await requireOwnedProject(id).catch(() => notFound());
  const { supabase, projectId } = context;
  const filters = await searchParams;
  const page = pageOf(filters.history);
  const base = `/projects/${projectId}/analysis`;
  const root = `${base}/${sessionId}`;
  const endpoint = `/api/projects/${projectId}/analysis/sessions`;
  const pickId = z.uuid().safeParse(filters.pickId);
  const pickType = z.enum(materialTypes).safeParse(filters.pickType);
  const [sessionResult, entriesResult, dependencies, revisions, questions, related, gapResult, requirementResult, choices, chosen] = await Promise.all([
    supabase.from("structured_analysis_directory_v1").select("*").eq("project_id",projectId).eq("id",sessionId).maybeSingle(),
    supabase.from("structured_analysis_entries").select("*").eq("project_id",projectId).eq("session_id",sessionId).eq("archived",false).limit(600),
    supabase.from("structured_analysis_dependencies_v1").select("id,kind,current_basis").eq("project_id",projectId).eq("session_id",sessionId).limit(600),
    supabase.from("structured_analysis_revisions").select("id,revision,saved_at,actor,change",{count:"exact"}).eq("project_id",projectId)
      .eq("session_id",sessionId).order("revision",{ascending:false}).range((page-1)*15,page*15-1),
    supabase.from("investigation_questions").select("id,question").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("structured_analysis_sessions").select("id,title,method,revision,status").eq("project_id",projectId).neq("id",sessionId).order("title").limit(100),
    supabase.from("investigation_information_gaps").select("id,description").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("collection_requirements").select("id,requirement").eq("project_id",projectId).order("sort_order").limit(100),
    materialChoices(context,filters),
    pickId.success && pickType.success
      ? supabase.rpc("structured_material_v1",{p_project:projectId,p_type:pickType.data,p_id:pickId.data})
      : {data:null,error:null},
  ]);
  if (sessionResult.error || entriesResult.error || revisions.error) return <p role="alert" className="card text-amber-200">Analytical session storage unavailable.</p>;
  if (!sessionResult.data) notFound();
  const session=sessionResult.data as AnalysisSession;
  const entries=(entriesResult.data ?? []) as AnalysisEntry[];
  const qicScope=session.method==="QIC"?entries.find(entry=>entry.kind==="QIC_SCOPE"):undefined;
  const qic=qicScope?await supabase.rpc("structured_qic_snapshot_v1",{
    p:projectId,s:sessionId,scope:qicScope.data.scope,refs:qicScope.data.material,
  }):{data:null,error:null};
  const memberIds=entries.filter(e=>e.kind==="ACH_HYPOTHESIS").map(e=>String(e.data.hypothesisId));
  const [achWarnings, achAssumptions, achRoles, achMembers]=session.method==="ACH"?await Promise.all([
    supabase.from("structured_ach_dependencies_v1").select("id,review_required").eq("project_id",projectId).eq("session_id",sessionId).limit(600),
    supabase.from("structured_analysis_entries").select("id,data").eq("project_id",projectId).eq("kind","ASSUMPTION").eq("archived",false)
      .order("updated_at",{ascending:false}).limit(150),
    memberIds.length?supabase.from("analytic_hypothesis_evidence_current_v1").select("hypothesis_id,role,source_label_snapshot,claim_summary_snapshot")
      .eq("project_id",projectId).in("hypothesis_id",memberIds).order("reviewed_at",{ascending:false}).limit(40):{data:[],error:null},
    memberIds.length?supabase.from("analytic_hypothesis_current_v1").select("*").eq("project_id",projectId).in("hypothesis_id",memberIds):{data:[],error:null},
  ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null},{data:[],error:null}];
  const signpostWarnings=session.method==="ISC"?await supabase.from("structured_signpost_dependencies_v1")
    .select("id,overdue,review_required").eq("project_id",projectId).eq("session_id",sessionId).limit(100):{data:[],error:null};
  const iscAssumptions=session.method==="ISC"?await supabase.from("structured_analysis_entries").select("id,data")
    .eq("project_id",projectId).eq("kind","ASSUMPTION").eq("archived",false).limit(150):{data:[],error:null};
  const materials=entries.filter(entry=>entry.kind==="MATERIAL");
  const incomingMaterial=pickId.success&&pickType.success?materials.find(e=>e.data.type===pickType.data&&e.data.recordId===pickId.data):undefined;
  const linkedTerm=value(filters.linkedQ).slice(0,100).toLocaleLowerCase();
  const linkedType=z.enum(materialTypes).safeParse(filters.linkedType);
  const visibleMaterials=materials.filter(e=>(!linkedType.success || e.data.type===linkedType.data)
    && (!linkedTerm || (e.data.basis as Material).label.toLocaleLowerCase().includes(linkedTerm)));
  const selected=materials.find(entry=>entry.id===(filters.inspect??filters.record)) ?? materials[0];
  const baseline=selected?.data.basis as Material | undefined;
  const current=new Map((dependencies.data??[]).map(row=>[row.id,row.current_basis as Material|null]));
  const live=selected ? current.get(selected.id) : null;
  const changed=Boolean(!dependencies.error && baseline && live && JSON.stringify(baseline)!==JSON.stringify(live));
  const [judgmentLinks, provenance]=await Promise.all([
    supabase.from("structured_judgment_sessions_v1").select("judgment_id,title,status").eq("project_id",projectId)
      .eq("session_id",sessionId).limit(30),
    baseline?supabase.from("fusion_inventory_items").select("gap_ids,requirement_ids,preview_text").eq("project_id",projectId)
      .eq("record_type",baseline.type).eq("record_id",baseline.id).maybeSingle():{data:null,error:null},
  ]);
  const tools={session,endpoint,entries};
  const questionOptions=(questions.data??[]).map(q=>({value:q.id,label:q.question}));
  const [hypothesisResult, assumptionResult] = (["KAC","ACH","ISC"].includes(session.method)) ? await Promise.all([
    supabase.from("analytic_hypothesis_current_v1").select("*").eq("project_id",projectId).order("title").limit(100),
    supabase.from("structured_assumption_dependencies_v1").select("id,review_required").eq("project_id",projectId).eq("session_id",sessionId).limit(600),
  ]) : [{data:[]},{data:[]}];
  const diamondHypotheses=session.method==="DM"?await supabase.from("analytic_hypothesis_current_v1").select("id,hypothesis_id,title,status").eq("project_id",projectId).neq("status","RETIRED").order("title").limit(100):{data:[],error:null};
  const diamondHypothesisOptions=(diamondHypotheses.data??[]).map(h=>({value:h.hypothesis_id,label:h.title}));
  const hypothesisOptions=(hypothesisResult.data??[]).map(h=>({value:h.hypothesis_id,label:h.title}));
  const assumptionWarnings=new Set((assumptionResult.data??[]).filter(row=>row.review_required).map(row=>row.id as string));
  const linkedSessions=(related.data??[]) as SessionChoice[];
  const candidates=(related.data??[]).map(s=>({value:s.id,label:s.title}));
  const feedbackTargets=[
    ...(gapResult.data??[]).map(g=>({value:g.id,label:`INFORMATION_GAP · ${g.description}`})),
    ...(requirementResult.data??[]).map(r=>({value:r.id,label:`COLLECTION_REQUIREMENT · ${r.requirement}`})),
  ];
  // Legacy form links use their existing query keys and remain in Records mode.
  // Use a separate "workspace" parameter so SB's Generation/Organization/Evaluation mode is unchanged.
  const requestedMode=value(filters.workspace);
  const workspace:WorkspaceMode=requestedMode==="visual"||requestedMode==="records"||requestedMode==="output"||requestedMode==="history"
    ?requestedMode:filters.history?"history":Object.keys(filters).some(key=>key!=="workspace")?"records":"visual";
  const workspaceLink=(mode:WorkspaceMode,overrides:Record<string,string>={})=>{
    const params=new URLSearchParams();
    for(const [key,val] of Object.entries(filters)) {
      if(typeof val==="string") params.set(key,val);
      else if(Array.isArray(val)) for(const item of val) params.append(key,item);
    }
    params.set("workspace",mode);
    for(const [key,val] of Object.entries(overrides))params.set(key,val);
    return root+"?"+params.toString();
  };
  const modeLinks={visual:workspaceLink("visual"),records:workspaceLink("records"),output:workspaceLink("output"),history:workspaceLink("history")};
  const reviewIds=new Set([...assumptionWarnings,...(achWarnings.data??[]).filter(r=>r.review_required).map(r=>String(r.id)),
    ...(signpostWarnings.data??[]).filter(r=>r.overdue||r.review_required).map(r=>String(r.id))]);
  if(qicScope&&qic.data&&!qic.error) {
    const snapshot=qic.data as QicSnapshot;
    const today=new Date().toISOString().slice(0,10);
    for(const entry of entries.filter(e=>e.kind==="QIC_DIMENSION")) {
      if((entry.data.snapshot as QicSnapshot|undefined)?.token!==snapshot.token||entry.data.scopeRevision!==qicScope.revision||
        (typeof entry.data.reviewOn==="string"&&entry.data.reviewOn<=today)) reviewIds.add(entry.id);
    }
  }
  if(session.method==="POP"){const today=new Date().toISOString().slice(0,10);for(const e of entries.filter(e=>e.kind.startsWith("POP_")))if(typeof e.data.reviewOn==="string"&&e.data.reviewOn<=today)reviewIds.add(e.id);}
  const projection=projectSession(session,entries,dependencies.error?null:current,reviewIds,
    Boolean(achWarnings.error||signpostWarnings.error||qic.error||(qicScope&&!qic.data)||("error" in assumptionResult&&assumptionResult.error)));
  const pyramidData=session.method==="POP"?projectPyramid(session,entries,projection):undefined;
  const killChainData=session.method==="CKC"?projectKillChain(session,entries,projection):undefined;
  const comparisonId=z.uuid().safeParse(value(filters.compareChain));
  const compareList=killChainData&&workspace==="visual"?await supabase.from("structured_analysis_sessions").select("id,title",{count:"exact"}).eq("project_id",projectId).eq("method","CKC").neq("status","ARCHIVED").neq("id",sessionId).order("title").order("id").limit(100):{data:[],count:0,error:null};
  const compareOptions=(compareList.data??[]).map(s=>({value:s.id,label:s.title}));
  const compareAllowed=killChainData&&workspace==="visual"&&comparisonId.success&&comparisonId.data!==sessionId;
  const [comparisonSession,comparisonEntries]=compareAllowed&&comparisonId.success?await Promise.all([supabase.from("structured_analysis_directory_v1").select("*").eq("project_id",projectId).eq("id",comparisonId.data).eq("method","CKC").neq("status","ARCHIVED").maybeSingle(),supabase.from("structured_analysis_entries").select("*").eq("project_id",projectId).eq("session_id",comparisonId.data).eq("kind","CKC_PHASE_ASSESSMENT").eq("archived",false).limit(8)]):[{data:null,error:null},{data:[],error:null}];
  const comparison=comparisonSession.data&&!comparisonSession.error&&!comparisonEntries.error?chainComparison(comparisonSession.data as AnalysisSession,(comparisonEntries.data??[]) as AnalysisEntry[]):null;
  const diamondData=session.method==="DM"?projectDiamond(session,entries,projection,diamondHypotheses.error?null:new Map((diamondHypotheses.data??[]).map(h=>[h.hypothesis_id,h.id]))):undefined;
  const externalPivot=diamondData&&workspace==="visual"?await supabase.from("structured_diamond_pivot_inventory_v1").select("*",{count:"exact"}).eq("project_id",projectId).neq("session_id",sessionId).order("session_id").order("event_id").order("feature_id").limit(600):{data:[],count:0,error:null};
  const diamondNetwork=diamondData?projectNetwork(session,entries,projection,diamondData,{rows:externalPivot.data??[],total:externalPivot.count,unavailable:Boolean(externalPivot.error)}):undefined;
  const diamondWriter=session.status==="ARCHIVED"?undefined:{endpoint,sessionId,expected:session.revision,root,materials:entryOptions(materials.filter(e=>!["INFORMATION_GAP","COLLECTION_REQUIREMENT"].includes(String(e.data.type))),["MATERIAL"])};
  const [sbTargets,sbOrigins]=session.method==="SB"?await Promise.all([brainstormTargets(context,entries),brainstormOrigins(context,session.id,entries)]):[new Map(),new Map()];
  const sbData=session.method==="SB"?projectBrainstorm(session,entries,sbTargets,projection.status==="unavailable"?[]:projection.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>({id:r.id,label:r.title,review:r.review})),sbOrigins):undefined;
  const knownAssumptionReviews=new Set((assumptionResult.data??[]).filter(row=>typeof row.review_required==="boolean").map(row=>String(row.id)));
  const kacReviewIncomplete=Boolean("error" in assumptionResult&&assumptionResult.error)||entries.some(e=>e.kind==="ASSUMPTION"&&!knownAssumptionReviews.has(e.id));
  const kacData=session.method==="KAC"?projectKac(session,entries,projection,await loadKacDependencies(context,session,entries),dependencies.error?null:current,new Date().toISOString().slice(0,10),assumptionWarnings,kacReviewIncomplete):undefined;
  const kacFeedbackLinks=Object.fromEntries(entries.filter(e=>e.kind==="ASSUMPTION").map(e=>[e.id,root+"?workspace=records&record="+e.id+"&feedback="+e.id+"#collection-feedback"]));
  const qicSelection=qualitySelection(filters.qicFamily,filters.qicGrade,filters.qicPage,filters.qicView,filters.qicToken,filters.qicScopeRevision);
  const qicData=session.method==="QIC"?projectQic(session,entries,projection,qic.error?null:qic.data,new Date().toISOString(),qicSelection,
    workspace==="visual"||workspace==="output"?await loadQicDrilldown(context,session,qicScope,qic.error?null:qic.data,qicSelection):null):undefined;
  const achVersionIds=[...new Set(entries.filter(e=>e.kind==="ACH_HYPOTHESIS"||e.kind==="ACH_CELL").map(e=>String(e.data.hypothesisVersion)))].filter(id=>z.uuid().safeParse(id).success);
  const achAssumptionIds=entries.filter(e=>e.kind==="ACH_ASSUMPTION").map(e=>String(e.data.assumptionId)).filter(id=>z.uuid().safeParse(id).success);
  // Bounded IN batches also cover historical cell versions without exceeding URL limits.
  const chunks=(ids:string[])=>Array.from({length:Math.ceil(ids.length/80)},(_,i)=>ids.slice(i*80,i*80+80));
  const [achVersions,achLinkedAssumptions]=session.method==="ACH"?await Promise.all([
    Promise.all(chunks(achVersionIds).map(ids=>supabase.from("analytic_hypothesis_versions").select("*").eq("project_id",projectId).in("id",ids))),
    Promise.all(chunks([...new Set(achAssumptionIds)]).map(ids=>supabase.from("structured_analysis_entries").select("id,session_id,revision,data").eq("project_id",projectId).eq("kind","ASSUMPTION").eq("archived",false).in("id",ids))),
  ]):[[],[]];
  const achData=session.method==="ACH"?projectAch(session,entries,(achMembers.data??[]) as HypothesisVersion[],achVersions.flatMap(r=>r.error?[]:r.data??[]) as HypothesisVersion[],achWarnings.error?null:achWarnings.data??[],achLinkedAssumptions.some(r=>r.error)?null:achLinkedAssumptions.flatMap(r=>r.data??[]) as AssumptionLookup[],dependencies.error?null:current):undefined;
  const iscExtra=session.method==="ISC"?await iscContext(context,session,entries):null;
  const iscData=iscExtra?projectIsc(session,iscExtra.entries,iscExtra.history,iscExtra.historyIncomplete,signpostWarnings.error?null:signpostWarnings.data??[],iscExtra.hypotheses,iscExtra.assumptions,dependencies.error?null:current):undefined;
  const iscFeedbackLinks=Object.fromEntries(entries.filter(e=>e.kind==="SIGNPOST"||e.kind==="OBSERVATION").map(e=>[e.id,root+"?workspace=records&record="+e.id+"&feedback="+e.id+"#collection-feedback"]));
  const sortedIdeas=entries.filter(e=>e.kind==="IDEA").sort((a,b)=>compareIdeaText(String(a.data.group),String(b.data.group))||Number(a.data.order)-Number(b.data.order)||compareIdeaText(a.id,b.id));
  const focused=entries.find(e=>e.id===value(filters.record));
  const originIdea=focused?.kind==="CONVERSION"?sortedIdeas.find(i=>i.id===focused.data.originId):undefined;
  const focusedIdea=focused?.kind==="IDEA"?focused:originIdea;
  const selectedIdea=focusedIdea?.id??value(filters.idea);
  const ideaPage=focusedIdea?Math.floor(sortedIdeas.findIndex(i=>i.id===focusedIdea.id)/20)+1:pageOf(filters.ideaPage);
  const recordLinks=Object.fromEntries(entries.map(e=>{
    const params=new URLSearchParams({workspace:"records",record:e.id});
    let anchor="#"+e.id;
    if(e.kind==="MATERIAL") {params.set("inspect",e.id);anchor="";}
    if(e.kind==="CONVERSION") {params.set("mode","Evaluation");anchor="#"+String(e.data.originId);}
    if(e.kind==="ACH_CELL") {params.set("evidence",String(e.data.evidenceId));params.set("member",String(e.data.memberId));anchor="#ach-cell";}
    return [e.id,root+"?"+params.toString()+anchor];
  }));
  return <section className="mx-auto max-w-[1650px] space-y-4 pb-10">
    <header className="card">
      <div className="flex flex-wrap gap-3"><Link href={base} className="text-sm text-amber-300 underline">Analytical Workbench</Link><Link className="text-sm text-amber-300 underline" href={base+"/history/session/"+sessionId}>Historical Reconstruction &amp; Frozen Outputs</Link></div>
      <p className="citem-label mt-2">{methods[session.method].title} · {label(session.status)} · Revision {session.revision}</p>
      {methods[session.method].foundationOnly && <p className="mt-2 text-sm text-amber-200">Shared framework foundation: real session records, evidence references, findings, collection feedback and revision history are available. Dedicated model assessments and diagrams are not implemented yet.</p>}
      <h1 className="mt-1 break-words text-2xl font-semibold">{session.title}</h1>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-300">{session.question}</p>
      <Link className="mt-2 inline-block text-sm text-amber-300 underline" href={`/projects/${projectId}/judgments?session=${sessionId}`}>
        Create or link Analytical Judgment
      </Link> <Link className="text-sm text-amber-300 underline ml-3" href={base+"/integration?"+new URLSearchParams(session.method==="CKC"?{chain:sessionId}:session.method==="DM"?{diamond:sessionId}:session.method==="POP"?{pyramid:sessionId}:{}).toString()}>Unified Threat Analysis</Link>
      {Boolean(judgmentLinks.data?.length) && <ul className="mt-2 space-y-1 text-xs">
        {judgmentLinks.data?.map(item=><li key={item.judgment_id}><Link className="text-amber-300 underline"
          href={`/projects/${projectId}/judgments/${item.judgment_id}`}>{item.title}</Link> · {label(item.status)}</li>)}
      </ul>}
      {session.review_required && <p className="mt-2 font-semibold text-amber-300">Review Required</p>}
      {session.status==="ARCHIVED" && <p className="mt-2 text-sm text-stone-400">Archived session. Restore it to resume editing.</p>}
      {session.limitations && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-400">Limitations · {session.limitations}</p>}
      <details className="mt-3"><summary className="cursor-pointer text-sm text-amber-300">Session scope and lifecycle</summary>
        <MutationForm className="mt-2" endpoint={endpoint} submit="Save session revision" fields={sessionFields(questionOptions,session)}
          defaults={{...session,questionId:session.question_id,reviewOn:session.review_on}}
          envelope={envelope(session)} fixed={{op:"METADATA"}} />
      </details>
    </header>
    <VisualWorkspace key={session.id} intrusionEntries={workspace==="output"&&["DM","CKC","POP"].includes(session.method)?entries:undefined} projection={projection} mode={workspace} modeLinks={modeLinks} recordLinks={recordLinks} diamondPanel={diamondData?<><DiamondBoard data={diamondData} links={recordLinks} recordsHref={modeLinks.records}/>{diamondNetwork&&<DiamondNetworkBoard data={diamondNetwork} links={recordLinks} writer={diamondWriter} recordsHref={modeLinks.records}/>}</>:undefined} killChainPanel={killChainData?<KillChainBoard data={killChainData} links={recordLinks} recordsHref={modeLinks.records} root={session.status==="ARCHIVED"?undefined:root} comparison={comparison} compareOptions={compareOptions} comparisonId={comparisonId.success?comparisonId.data:""} comparisonUnavailable={Boolean(compareList.error||value(filters.compareChain)&&!comparison)} comparisonTotal={compareList.count}/>:undefined} pyramidPanel={pyramidData?<PyramidBoard data={pyramidData} links={recordLinks} recordsHref={modeLinks.records} root={session.status==="ARCHIVED"?undefined:root}/>:undefined} brainstorm={sbData} kac={kacData} kacFeedbackLinks={kacFeedbackLinks} qic={qicData} qicBase={root} ach={achData} achEndpoint={endpoint} isc={iscData} iscBase={root} iscEndpoint={endpoint} iscFeedbackLinks={iscFeedbackLinks}
      materialPanel={<div className="min-w-0 space-y-3">
        <section className="card">
          <h2 className="font-semibold">Session material</h2>
          {!materials.length && <p className="text-xs text-stone-400">No material linked.</p>}
          {materials.length>0&&<form className="mt-2 space-y-1" action={root}>
            <label className="block text-xs">Search linked material<input className="field mt-1" name="linkedQ" maxLength={100} defaultValue={value(filters.linkedQ)} /></label>
            <label className="block text-xs">Linked type<select className="field mt-1" name="linkedType" defaultValue={value(filters.linkedType)}><option value="">All types</option>
              {materialTypes.map(type=><option key={type} value={type}>{label(type)}</option>)}</select></label>
            <button type="submit" className="citem-button-ghost">Filter references</button>
          </form>}
          <ul className="mt-2 max-h-80 space-y-1 overflow-auto">{visibleMaterials.map(entry=><li key={entry.id}>
            <Link aria-current={entry.id===selected?.id?"true":undefined} className="block rounded border border-stone-800 px-2 py-1 text-xs text-amber-300"
              id={entry.id} href={`${root}?inspect=${entry.id}`}>{(entry.data.basis as Material).label} · {label(String(entry.data.role))}</Link>
          </li>)}</ul>
        </section>
        <Picker tools={tools} filters={filters} choices={choices} picked={chosen.data as Material|null} />
        {incomingMaterial&&<section className="card space-y-2"><h2 className="font-semibold">Continue with linked canonical material</h2><p className="text-xs">Existing reference reused; no canonical record duplicated. Select its entry in your model assessment.</p><div className="flex flex-wrap gap-3 text-xs"><Link className="text-amber-300 underline" href={root+"?workspace=records&record="+incomingMaterial.id}>Inspect material</Link><Link className="text-amber-300 underline" href={"/projects/"+projectId+"/judgments?session="+sessionId+"&finding="+incomingMaterial.id}>Link to Analytical Judgment</Link><Link className="text-amber-300 underline" href={root+"?workspace=records&feedback="+incomingMaterial.id+"#collection-feedback"}>Create Collection Requirement</Link>{session.method==="ACH"&&<Link className="text-amber-300 underline" href={root+"?workspace=records&achMaterial="+incomingMaterial.id+"#ach-new-evidence"}>Add to ACH Evidence</Link>}{session.method==="DM"&&<Link className="text-amber-300 underline" href="#diamond-records">Link material in Diamond assessment</Link>}{session.method==="CKC"&&<Link className="text-amber-300 underline" href="#kill-chain-records">Use material in phase assessment</Link>}{session.method==="POP"&&<Link className="text-amber-300 underline" href="#pyramid-records">Use material in detection assessment</Link>}</div></section>}
        {session.method==="CKC"&&entries.some(e=>e.kind==="INTRUSION_LINK")&&<section className="card space-y-2"><h2 className="font-semibold">Cross-model links</h2><Link className="text-amber-300 underline" href={base+"/integration?chain="+sessionId}>Review links and matrix</Link><p className="text-xs">{entries.filter(e=>e.kind==="INTRUSION_LINK").length} saved cross-model links.</p>{entries.filter(e=>e.kind==="INTRUSION_LINK"&&e.id===focused?.id).map(e=><article className="text-xs" key={e.id} id={e.id}>{String(e.data.title)} · r{e.revision} <ArchiveEntry tools={tools} entry={e}/></article>)}</section>}
        {chosen.error && <p className="text-sm text-amber-300" role="alert">Selected material unavailable.</p>}
      </div>}
      recordsPanel={<div className="min-w-0 space-y-3">
        {session.method==="POP" && <PyramidRecords tools={tools} selected={focused?.id??value(filters.record)}/>}
        {session.method==="CKC" && <KillChainRecords tools={tools} selected={focused?.id??value(filters.record)}/>}
        {session.method==="DM" && <><DiamondRecords tools={tools} hypotheses={diamondHypothesisOptions} selected={focused?.id}/><DiamondNetworkRecords tools={tools} selected={focused?.id}/></>}
        {session.method==="SB" && <BrainstormWorkspace tools={tools} mode={value(filters.mode)} sessions={linkedSessions}
          selected={selectedIdea} page={ideaPage} signposts judgments/>}
        {session.method==="KAC" && <AssumptionsWorkspace tools={tools} criticality={focused?.kind==="ASSUMPTION"?"":value(filters.criticality)} status={focused?.kind==="ASSUMPTION"?"":value(filters.assumptionStatus)}
          sessions={linkedSessions} hypotheses={hypothesisOptions} requiresReview={assumptionWarnings} selected={focused?.kind==="ASSUMPTION"?focused.id:value(filters.assumption)}/>}
        {session.method==="QIC" && <QicWorkspace tools={tools} snapshot={qic.data as QicSnapshot|null} unavailable={Boolean(qic.error)} selected={focused?.id}/> }
        {session.method==="ACH" && <AchWorkspace tools={tools} filters={filters}
          hypotheses={[...new Map(([...(hypothesisResult.data??[]),...(achMembers.data??[])] as HypothesisVersion[])
            .map(h=>[h.hypothesis_id,h])).values()]}
          assumptions={(achAssumptions.data??[]).map(row=>({value:row.id,label:String(row.data.statement)}))}
          warningIds={new Set((achWarnings.data??[]).filter(row=>row.review_required).map(row=>row.id as string))}
          roles={(achRoles.data??[]) as AchRole[]} unavailable={Boolean(achWarnings.error||achAssumptions.error||achRoles.error||achMembers.error)}/>}
        {session.method==="ISC" && <SignpostsWorkspace tools={tools} hypotheses={hypothesisOptions}
          assumptions={(iscAssumptions.data??[]).map(row=>({value:row.id,label:String(row.data.statement)}))}
          warnings={new Map((signpostWarnings.data??[]).map(row=>[row.id,{overdue:row.overdue,review_required:row.review_required}]))}
          unavailable={Boolean(signpostWarnings.error||iscAssumptions.error)} selected={focused?.id}/>}
        {focused&&["DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK"].includes(focused.kind)&&<p className="card text-sm"><Link className="text-amber-300 underline" href={"/projects/"+projectId+"/judgments?session="+sessionId+"&finding="+focused.id}>Use selected assessment in Analytical Judgment</Link></p>}
        <SessionFindings tools={tools} selected={focused?.id}/>
        <SessionFeedback tools={tools} targets={feedbackTargets} current={current} initialOrigin={value(filters.feedback)}/>
        <SessionRelations tools={tools} candidates={candidates}/>
      </div>}
      historyPanel={<section className="card">
          <h2 className="font-semibold">Revision history</h2><Link className="text-sm text-amber-300 underline" href={base+"/history/session/"+sessionId}>Historical Reconstruction &amp; Frozen Outputs</Link>
          <ol className="mt-2 space-y-2">{(revisions.data ?? []).map(row=><li key={row.id}>
            <details><summary className="cursor-pointer text-sm text-amber-300">Revision {row.revision} · {row.saved_at.slice(0,10)} · {row.change.entry?.kind ?? row.change.op}</summary>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-black/40 p-2 text-xs">{JSON.stringify(row.change,null,2)}</pre>
            </details></li>)}</ol>
          <div className="mt-2 flex gap-3 text-sm text-amber-300">
            {page>1 && <Link href={`${root}?history=${page-1}`}>Newer revisions</Link>}
            {(revisions.count??0)>page*15 && <Link href={`${root}?history=${page+1}`}>Older revisions</Link>}
          </div>
        </section>}
      materialInspector={<div className="card min-w-0 space-y-3">
        <h2 className="font-semibold">Material inspector</h2>
        {baseline && selected ? <>
          <Link className="break-words text-sm text-amber-300 underline" href={materialLink(projectId,baseline)}>{baseline.label} · Original record</Link>
          {changed && <p className="text-sm font-semibold text-amber-300">Review Required</p>}
          {(dependencies.error||!live)&&<p className="text-sm text-amber-300">Current provenance unavailable.</p>}
          {provenance.data?.preview_text && <p className="break-words text-xs text-stone-400">{provenance.data.preview_text.slice(0,320)}</p>}
          {(provenance.data?.gap_ids ?? []).slice(0,10).map((id:string)=><Link className="block text-xs text-amber-300 underline"
            key={id} href={`/projects/${projectId}/collection?gap=${id}#${id}`}>Linked gap · {id.slice(0,8)}</Link>)}
          {(provenance.data?.requirement_ids ?? []).slice(0,10).map((id:string)=><Link className="block text-xs text-amber-300 underline"
            key={id} href={`/projects/${projectId}/collection?requirement=${id}#${id}`}>Linked requirement · {id.slice(0,8)}</Link>)}
          <h3 className="text-xs font-semibold">At assessment</h3>
          <MaterialContext material={baseline}/>
          <h3 className="text-xs font-semibold">Current quality</h3>
          <MaterialContext material={live}/>
          {live?.availability==="AVAILABLE" && <EntryForm tools={tools} kind="MATERIAL" entry={selected}
            data={{type:baseline.type,recordId:baseline.id}} fields={[
              select("role","Reference role",options(materialRoles)),prose("reason","Review rationale",10,2000),
            ]} defaults={{role:selected.data.role}} submit="Save reviewed basis" />}
          <ArchiveEntry tools={tools} entry={selected} submit="Remove session reference"/>
        </> : <p className="text-sm text-stone-400">Choose a linked material record to inspect its provenance.</p>}
      </div>}/>
  </section>;
}
