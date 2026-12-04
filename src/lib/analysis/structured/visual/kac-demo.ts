import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import {brainstormSchemas} from "../brainstorm";
import {demoId,demoEntries,demoSession,demoCurrent} from "./preview-demo";
import {kacNodeKey,type AssumptionData,type KacExternal} from "./kac-projection";
const at="2026-12-04T09:00:00.000Z";
export const kacDemoSession:AnalysisSession={...demoSession,id:demoId(401),method:"KAC",title:"Suspicious Authentication Activity · Assumptions",objective:"Identify which assumptions require validation before drawing conclusions.",revision:17,review_required:true};
const e=(n:number,kind:string,revision:number,data:Record<string,unknown>):AnalysisEntry=>({id:demoId(n),session_id:kacDemoSession.id,kind,revision,data,archived:false,updated_at:at});
const mat=demoEntries.filter(e=>e.kind==="MATERIAL").map(e=>({...e,session_id:kacDemoSession.id}));
const base:AssumptionData={statement:"",rationale:"Synthetic analyst rationale; not a verified observation.",necessity:"ESSENTIAL",criticality:"CRITICAL",status:"UNTESTED",supporting:[],contradicting:[],invalidating:"",impact:"",plan:"",reviewOn:null,hypothesisId:null,relatedSessionId:null};
const a=(id:number,revision:number,patch:Partial<AssumptionData>)=>e(id,"ASSUMPTION",revision,{...base,...patch,hypothesisVersion:patch.hypothesisId?demoId(601):null,sessionRevision:patch.relatedSessionId?28:null});
const assumptions=[
 a(410,8,{statement:"The logged source address identifies the originating device.",rationale:"Device attribution depends on this assumption; a gateway may obscure ownership.",supporting:[demoId(12)],contradicting:[demoId(13)],invalidating:"Network records show shared NAT or proxy egress.",impact:"Device attribution cannot be supported by this address alone.",plan:"Obtain DHCP, NAT and firewall records for the exact event window.",reviewOn:"2026-12-03",hypothesisId:demoId(600),relatedSessionId:demoSession.id}),
 a(411,9,{statement:"The failed and successful login events use a consistent time reference.",criticality:"HIGH",status:"CHALLENGED",supporting:[demoId(10),demoId(11)],contradicting:[demoId(13)],impact:"The sequence may be misordered.",plan:"Compare event timestamps with NTP and scheduler timestamps.",reviewOn:"2026-12-06"}),
 a(412,10,{statement:"The successful login used the same target account as the failures.",criticality:"HIGH",status:"SUPPORTED",supporting:[demoId(10),demoId(11)],impact:"The events may represent unrelated activity.",plan:"Verify account identifiers and logon IDs.",reviewOn:"2026-12-08"}),
 a(413,11,{statement:"All endpoint activity after the successful login was recorded.",criticality:"CRITICAL",status:"INVALIDATED",contradicting:[demoId(14)],impact:"Absence of evidence cannot establish absence of activity.",plan:"Collect additional endpoint logs and identify coverage gaps.",reviewOn:"2026-12-04"}),
 a(414,12,{statement:"The backup scheduler job was configured to use svc_backup.",criticality:"MEDIUM",necessity:"CONTRIBUTING",status:"UNTESTED",supporting:[demoId(13)],impact:"Benign scheduler explanation becomes less plausible.",plan:"Review the scheduled job configuration.",reviewOn:"2026-12-10"}),
 a(415,13,{statement:"The event ingestion pipeline did not duplicate the failures.",criticality:"LOW",necessity:"NONESSENTIAL",status:"SUPPORTED",supporting:[demoId(10)],impact:"Observed failure counts would need reconciliation.",plan:"Compare event IDs with original logs."}),
 a(416,14,{statement:"The source network is controlled by one identifiable organization.",criticality:"MEDIUM",necessity:"UNKNOWN",status:"UNTESTED",plan:"Request ownership information."}),
];
const gap:Material={id:demoId(620),type:"INFORMATION_GAP",label:"Source-device ownership is unknown",version:null,status:"OPEN",availability:"AVAILABLE",source:null,annotation:null,assertion:null,lineage:null};
const requirement:Material={...gap,id:demoId(621),type:"COLLECTION_REQUIREMENT",label:"Collect NAT and firewall records"};
const feedback=[e(430,"FEEDBACK",15,{originId:demoId(410),type:gap.type,recordId:gap.id,reason:"Validate actual source ownership.",basis:gap}),e(431,"FEEDBACK",16,{originId:demoId(410),type:requirement.type,recordId:requirement.id,reason:"Obtain records to test source ownership.",basis:requirement})];
export const kacDemoCurrent=new Map<string,Material|null>([...demoCurrent,[demoId(430),gap],[demoId(431),requirement]]);
export type KacDemoState={session:AnalysisSession;entries:AnalysisEntry[];journal:{revision:number;statement:string;status:string}[]};
export function initialKacDemo():KacDemoState{return {session:{...kacDemoSession},entries:[...mat,...assumptions,...feedback],journal:assumptions.map(a=>({revision:a.revision,statement:String(a.data.statement),status:String(a.data.status)})).reverse()};}
export function kacDemoWarnings(state:KacDemoState){
 return new Set(state.entries.filter(e=>e.kind==="ASSUMPTION"&&typeof e.data.reviewOn==="string"&&e.data.reviewOn<="2026-12-04").map(e=>e.id));
}
export function kacDemoExternal(state:KacDemoState):KacExternal{
 const changed=state.entries.find(e=>e.id===demoId(410))?.revision!==8;
 return {hypotheses:[{id:kacNodeKey("HYPOTHESIS",demoId(600)),kind:"HYPOTHESIS",title:"Possible credential guessing followed by valid login",href:null,revision:1,status:"OPEN",review:"UNKNOWN"}],
 sessions:[{id:kacNodeKey("SESSION",demoSession.id),kind:"SESSION",title:"Structured Brainstorming · Authentication",href:"/preview31-demo",revision:28,status:"IN_PROGRESS",review:"NO_CHANGE_RECORDED"},{id:kacNodeKey("SESSION",demoId(610)),kind:"SESSION",title:"Competing Hypotheses · Synthetic ACH",href:null,revision:5,status:"IN_PROGRESS",review:changed?"REQUIRED":"NO_CHANGE_RECORDED"}],
 ach:[{node:{id:kacNodeKey("ACH_ASSUMPTION",demoId(611)),kind:"ACH_ASSUMPTION",title:"ACH uses the source identity assumption",href:null,revision:4,status:"Pinned assumption rev 8",review:changed?"REQUIRED":"NO_CHANGE_RECORDED"},assumptionId:demoId(410),sessionId:demoId(610),pinnedRevision:8}],
 judgments:[{node:{id:kacNodeKey("JUDGMENT",demoId(612)),kind:"JUDGMENT",title:"Insufficient evidence to establish compromise",href:null,revision:1,status:"DRAFT",review:changed?"REQUIRED":"NO_CHANGE_RECORDED"},sessionId:kacDemoSession.id}],
 warnings:[]};
}
// Separate demo-only change; the real editor uses the authorized revision-aware API.
export function updateKacDemo(state:KacDemoState,id:string,status:AssumptionData["status"],rationale:string):KacDemoState|null{
 const old=state.entries.find(e=>e.kind==="ASSUMPTION"&&e.id===id);
 if(!old)return null;
 const {hypothesisVersion,sessionRevision,...raw}=old.data;
 const parsed=brainstormSchemas.ASSUMPTION.safeParse({...raw,status,rationale});
 if(!parsed.success)return null;
 const revision=state.session.revision+1;
 return {session:{...state.session,revision},entries:state.entries.map(e=>e.id===id?{...e,revision,data:{...parsed.data,hypothesisVersion,sessionRevision}}:e),journal:[{revision,statement:parsed.data.statement,status},...state.journal]};
}
