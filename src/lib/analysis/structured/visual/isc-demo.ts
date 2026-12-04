import type {AnalysisEntry,AnalysisSession} from "../schema";
import {demoId,demoEntries,demoSession,demoCurrent} from "./preview-demo";
import {projectIsc,canRecordObservation,type ObservationInput,type DefinitionRevision,type WarningRow,type AssumptionRef} from "./isc-projection";
import type {HypothesisVersion} from "../../hypotheses/schema";
const recorded="2026-12-04T10:00:00.000Z";
const session:AnalysisSession={...demoSession,id:demoId(3000),method:"ISC",title:"Suspicious Authentication Activity · Signposts",objective:"Manually review developments and document coverage limitations.",scope:"Synthetic monitoring review, 25 November – 4 December 2026.",revision:40};
const e=(n:number,kind:string,revision:number,data:Record<string,unknown>,updated_at=recorded):AnalysisEntry=>({id:demoId(n),session_id:session.id,kind,revision,data,archived:false,updated_at});
const def=(title:string,description:string,monitoring:number[],reviewOn:string,extra:Record<string,unknown>={})=>({title,description,baseline:"Initial authentication sequence only.",expected:"Additional corroborated relevant observation.",trigger:"A recorded observation meets the analyst-defined criterion.",monitoring:monitoring.map(demoId),window:"Review the available reporting for the defined observation window.",implications:"Reconsider the competing explanations if the recorded criterion is met.",alternatives:"Approved maintenance or incomplete telemetry may explain the observations.",reviewOn,hypothesisId:null,assumptionId:null,hypothesisVersion:null,assumptionRevision:null,monitoringToken:"synthetic-monitoring-basis",...extra});
const old=def("Repeated authentication activity","Monitor additional service account failures.",[10],"2026-12-02",{trigger:"Another recorded failed login burst in the reviewed window.",hypothesisId:demoId(1200),hypothesisVersion:demoId(1100)});
const h:HypothesisVersion={id:demoId(1100),hypothesis_id:demoId(1200),revision:1,title:"Credential guessing",proposition:"Unauthorized credential guessing caused the observed authentication sequence.",disconfirmation_test:"Compare independent authorization and device records.",rationale:"Synthetic working hypothesis.",status:"OPEN",authored_at:recorded,supersedes_id:null};
const a:AssumptionRef={id:demoId(410),session_id:demoId(401),revision:9,data:{statement:"The logged address identifies the originating device.",status:"INVALIDATED"}};
const signposts=[
 e(3101,"SIGNPOST",18,{...old,trigger:"Another independently corroborated failed login burst.",monitoring:[demoId(10),demoId(13)]}),
 e(3102,"SIGNPOST",8,def("Backup job authorization","Review approved backup activity and scheduler records.",[13],"2026-12-06")),
 e(3103,"SIGNPOST",9,def("Post-login endpoint telemetry","Determine whether endpoint activity becomes available.",[14],"2026-12-03",{assumptionId:a.id,assumptionRevision:8})),
 e(3104,"SIGNPOST",10,def("Device ownership confirmation","Collect device ownership information.",[],"2026-12-07")),
];
function obs(n:number,rev:number,sp:number,dr:number,observedOn:string|null,from:string|null,through:string|null,state:ObservationInput["state"],coverage:ObservationInput["coverage"],triggerState:ObservationInput["triggerState"],observed:string,recordedAt:string,material:number[]){
 return e(n,"OBSERVATION",rev,{signpostId:demoId(sp),signpostRevision:dr,observedOn,from,through,state,coverage,triggerState,observed,coverageNotes:"Synthetic analyst documented the reviewed scope and its limitations.",rationale:"Synthetic assessment rationale; observation and trigger remain independent judgments.",implications:"Retain alternative explanations until sufficient information is available.",material:material.map(demoId),materialToken:"synthetic-observation-basis"},recordedAt);
}
const observations=[
 obs(3201,12,3101,7,"2026-11-29","2026-11-25","2026-11-30","NOT_OBSERVED","ADEQUATE","NOT_MET","No matching failures in the documented reviewed logs.","2026-12-01T10:00:00Z",[10]),
 obs(3202,14,3101,7,"2026-11-30","2026-11-29","2026-12-02","PARTIALLY_OBSERVED","PARTIAL","PARTIAL","Some authentication failures were recorded; identity is unresolved.","2026-12-02T10:00:00Z",[10]),
 obs(3203,19,3101,18,"2026-12-04",null,null,"OBSERVED","UNKNOWN","UNKNOWN","A further failure was recorded; trigger not independently corroborated.","2026-12-04T09:00:00Z",[10]),
 obs(3204,20,3101,18,"2026-11-27",null,null,"UNKNOWN","UNKNOWN","UNKNOWN","Late-entered earlier report has insufficient context.","2026-12-04T10:00:00Z",[10]),
 obs(3205,21,3102,8,"2026-12-03","2026-12-02","2026-12-04","OBSERVED","ADEQUATE","MET","Analyst recorded an approved scheduler job matching the criterion.","2026-12-04T10:10:00Z",[13]),
 obs(3206,22,3103,9,null,"2026-12-01","2026-12-04","UNKNOWN","INADEQUATE","UNKNOWN","Endpoint telemetry is incomplete; absence cannot be assessed.","2026-12-04T10:20:00Z",[14]),
];
export type IscDemoState={session:AnalysisSession;entries:AnalysisEntry[];history:DefinitionRevision[];warnings:WarningRow[];hypotheses:HypothesisVersion[];assumptions:AssumptionRef[]};
export function initialIscDemo():IscDemoState{return {session,entries:[...demoEntries.filter(e=>e.kind==="MATERIAL").map(e=>({...e,session_id:session.id})),...signposts,...observations,e(3301,"FEEDBACK",30,{type:"COLLECTION_REQUIREMENT",originId:demoId(3103),reason:"Collect complete endpoint telemetry for the documented window.",basis:{id:demoId(3331),type:"COLLECTION_REQUIREMENT",label:"Synthetic collection requirement · complete endpoint logs",version:"synthetic-revision",status:"ACTIVE",availability:"AVAILABLE",source:null,annotation:null,assertion:null,lineage:null}})],history:[{id:demoId(3101),revision:7,savedAt:"2026-11-25T09:00:00Z",data:old}],warnings:signposts.map((s,i)=>({id:s.id,overdue:i===0||i===2,review_required:i===2})),hypotheses:[h],assumptions:[a]};}
export function projectIscDemo(state:IscDemoState){return projectIsc(state.session,state.entries,state.history,false,state.warnings,state.hypotheses,state.assumptions,demoCurrent);}
export function appendIscDemo(state:IscDemoState,input:ObservationInput):IscDemoState|null{
 const d=projectIscDemo(state);if(d.status!=="ready")return null;
 const s=d.signposts.find(s=>s.id===input.signpostId);if(!s||!canRecordObservation(d,s,input)||state.entries.length>=600)return null;
 const revision=state.session.revision+1;
 const observation=e(4000+revision,"OBSERVATION",revision,{...input,signpostRevision:s.revision,materialToken:"synthetic-observation-basis"},recorded);
 return {...state,session:{...state.session,revision},entries:[...state.entries,observation]};
}
