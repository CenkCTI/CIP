import Link from "next/link";
import {diamondRelationTypes,diamondRelationDecisions,diamondMembershipStates,parseNetwork,isNetworkKind} from "@/lib/analysis/structured/diamond-network";
import {diamondConfidence} from "@/lib/analysis/structured/diamond";
import {EntryForm,ArchiveEntry,entryOptions,type SessionTools} from "./session-tools";
import {short,prose,select,many,options,order} from "./fields";
import type {AnalysisEntry} from "@/lib/analysis/structured/schema";
export function DiamondNetworkRecords({tools,selected}:{tools:SessionTools;selected?:string}){
 const active=tools.entries.filter(e=>!e.archived),events=entryOptions(active,["DM_EVENT"]),threads=entryOptions(active,["DM_THREAD"]),containers=entryOptions(active,["DM_THREAD","DM_GROUP"]);
 const evidence=entryOptions(active.filter(e=>!["INFORMATION_GAP","COLLECTION_REQUIREMENT"].includes(String(e.data.type))),["MATERIAL"]);
 const gaps=entryOptions(active.filter(e=>e.data.type==="INFORMATION_GAP"),["MATERIAL"]);
 const common=[short("title","Title",3,160),select("confidence","Analyst confidence (accepted relation requires confidence)",options(diamondConfidence),true),prose("rationale","Analytical rationale",10,2000),many("supporting","Supporting material",evidence),many("contradicting","Contradicting material",evidence),many("gaps","Information gaps",gaps)];
 const containerFields=[...common,prose("question","Intelligence question",5,2000),prose("criteria","Selection / ordering criteria",10,2000)];
 const relationFields=[...common,select("decision","Relationship decision",options(diamondRelationDecisions)),select("threadId","Activity thread (accepted PRECEDES / ENABLES only)",threads,true)];
 const membershipFields=[...common,select("state","Membership decision",options(diamondMembershipStates)),order()];
 const root="/projects/"+tools.session.project_id+"/analysis/"+tools.session.id;
 const network=active.filter(e=>isNetworkKind(e.kind)).sort((a,b)=>b.revision-a.revision||a.id.localeCompare(b.id));
 const picked=network.find(e=>e.id===selected),shown=picked?[picked,...network.filter(e=>e.id!==picked.id)].slice(0,24):network.slice(0,24);
 const form=(e:AnalysisEntry)=>{const p=parseNetwork(e.kind,e.data);if(!p)return <p role="alert">Saved network record unavailable.</p>;
  if(p.kind==="DM_RELATION")return <><p className="text-xs">{p.data.recordPins.map(x=>x.title+" · r"+x.revision).join(" → ")} · {p.data.type} · {p.data.source}</p><EntryForm tools={tools} entry={e} kind={e.kind} fields={relationFields} data={{fromEventId:p.data.fromEventId,toEventId:p.data.toEventId,type:p.data.type,source:p.data.source,anchorId:p.data.anchorId}} submit="Save relationship decision"/></>;
  if(p.kind==="DM_MEMBERSHIP")return <><p className="text-xs">{p.data.recordPins.map(x=>x.title+" · r"+x.revision).join(" / ")}</p><EntryForm tools={tools} entry={e} kind={e.kind} fields={membershipFields} data={{containerId:p.data.containerId,eventId:p.data.eventId}} submit="Save membership revision"/></>;
  return <EntryForm tools={tools} entry={e} kind={e.kind} fields={containerFields} submit="Save container revision"/>;
 };
 return <section id="diamond-network-records" className="card space-y-3"><h2 className="font-semibold">Diamond Relationship & Activity Records</h2><p className="text-xs text-stone-400">Accepted relationships require supporting material and analyst confidence. Rejected and pending candidates remain saved assessments, not accepted edges. Thread edges require included endpoints; archive dependent edges and members first.</p>
 {tools.session.status!=="ARCHIVED"&&<>
 {(["DM_THREAD","DM_GROUP"] as const).map(kind=><details key={kind}><summary className="cursor-pointer text-amber-300">New {kind==="DM_THREAD"?"Activity Thread":"Activity Group"}</summary><EntryForm tools={tools} kind={kind} fields={containerFields} submit={kind==="DM_THREAD"?"Create thread":"Create group"}/></details>)}
 {events.length>=2&&<details><summary className="cursor-pointer text-amber-300">New manual relationship</summary><EntryForm tools={tools} kind="DM_RELATION" fields={[select("fromEventId","From event",events),select("toEventId","To event",events),select("type","Relationship type",options(diamondRelationTypes)),...relationFields]} data={{source:"MANUAL",anchorId:null}} defaults={{decision:"PENDING"}} submit="Create relationship assessment"/></details>}
 {events.length>0&&containers.length>0&&<details><summary className="cursor-pointer text-amber-300">Add event membership</summary><EntryForm tools={tools} kind="DM_MEMBERSHIP" fields={[select("containerId","Thread or group",containers),select("eventId","Event",events),...membershipFields]} defaults={{title:"Event membership",state:"INCLUDED",order:0}} submit="Save membership"/></details>}
 </>}
 <p className="text-xs">Showing {shown.length} of {network.length} network records. All records can be opened from their Visual workbench links.</p>
 {shown.map(e=><details id={e.id} open={selected===e.id} className="rounded border border-stone-700 p-3 space-y-2" key={e.id}><summary className="cursor-pointer break-words text-sm">{String(e.data.title)} · {e.kind.replaceAll("_"," ")} · {String(e.data.decision??e.data.state??"")} · r{e.revision}</summary>{form(e)}<ArchiveEntry tools={tools} entry={e} submit="Archive network record"/>{tools.session.status!=="ARCHIVED"&&<Link className="text-xs text-amber-300 underline" href={root+"?workspace=records&feedback="+e.id+"#collection-feedback"}>Create collection feedback</Link>}</details>)}</section>;
}
