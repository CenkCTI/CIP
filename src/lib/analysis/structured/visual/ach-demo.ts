import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {HypothesisVersion} from "../../hypotheses/schema";
import {demoId,demoEntries,demoSession,demoCurrent} from "./preview-demo";
import {achSchemas,consistencyStates,diagnosticities} from "../ach";
import {projectAch,canEditCell,type Consistency,type Diagnosticity,type AchWarningRow,type AssumptionLookup} from "./ach-projection";
const at="2026-12-04T10:00:00.000Z";
const session:AnalysisSession={...demoSession,id:demoId(1000),method:"ACH",title:"Suspicious Authentication Activity · Competing Hypotheses",objective:"Compare plausible alternatives without automatic attribution.",revision:100};
const e=(n:number,kind:string,revision:number,data:Record<string,unknown>):AnalysisEntry=>({id:demoId(n),session_id:session.id,kind,revision,data,archived:false,updated_at:at});
const titles=["Credential guessing","Misconfigured backup job","Credential rotation"];
const propositions=["Unauthorized credential guessing caused the failed logons and subsequent login.","An authorized backup job used an expired credential before a successful retry.","A legitimate credential rotation caused repeated failures followed by an approved login."];
const evidenceSpecs:{statement:string;diagnosticity:Diagnosticity;material:number[];rationale:string}[]=[
 {statement:"147 failed logons for svc_backup",diagnosticity:"LOW",material:[10],rationale:"Repeated failures are compatible with several alternatives."},
 {statement:"One successful login followed the failed attempts",diagnosticity:"LOW",material:[11],rationale:"Success alone does not distinguish authorized and unauthorized activity."},
 {statement:"Backup scheduler records show a matching job window",diagnosticity:"HIGH",material:[13],rationale:"An aligned approved task would distinguish an automated benign explanation, subject to timestamp verification."},
 {statement:"Observed source address ownership is not verified",diagnosticity:"MEDIUM",material:[12],rationale:"Unverified source identity limits interpretation of the login origin."},
 {statement:"Post-login process and file telemetry is missing",diagnosticity:"NOT_ASSESSED",material:[14],rationale:""},
 {statement:"Failure and success timestamps need reconciliation",diagnosticity:"MEDIUM",material:[10,13],rationale:"Timing correlation can distinguish a scheduled job from an unrelated login."},
];
const pattern:(Consistency|null)[][]=[
 ["CONSISTENT","CONSISTENT","CONSISTENT"],["CONSISTENT","CONSISTENT","CONSISTENT"],
 ["INCONSISTENT","CONSISTENT","NEUTRAL"],["NEUTRAL","NOT_ASSESSED",null],
 [null,null,"NOT_ASSESSED"],["INCONSISTENT","NEUTRAL","INCONSISTENT"],
];
export type AchDemoState={session:AnalysisSession;entries:AnalysisEntry[];hypotheses:HypothesisVersion[];versions:HypothesisVersion[];warnings:AchWarningRow[];assumptions:AssumptionLookup[];journal:{revision:number;label:string}[]};
export function initialAchDemo(nearLimit=false):AchDemoState{
 const hCount=nearLimit?8:3,rCount=nearLimit?40:6;
 const hypotheses:HypothesisVersion[]=Array.from({length:hCount},(_,i)=>({id:demoId(1100+i),hypothesis_id:demoId(1200+i),revision:1,title:titles[i]??"Synthetic alternative "+(i+1),proposition:propositions[i]??"Synthetic competing explanation "+(i+1)+" for the same authentication event.",disconfirmation_test:"Obtain independent ownership and event context to test this alternative.",status:"OPEN",rationale:"Synthetic working hypothesis, not a verified conclusion.",authored_at:at,supersedes_id:null}));
 const members=hypotheses.map((h,i)=>e(1300+i,"ACH_HYPOTHESIS",8+i,{hypothesisId:h.hypothesis_id,hypothesisVersion:h.id,hypothesisRevision:h.revision,title:h.title,order:i}));
 const rows=Array.from({length:rCount},(_,i)=>{const s=evidenceSpecs[i%evidenceSpecs.length];return e(1400+i,"ACH_EVIDENCE",20+i,{statement:s.statement+(i>=6?" · sample "+(i+1):""),rationale:"Synthetic observation for comparing alternative explanations.",diagnosticity:i>=6?diagnosticities[i%4]:s.diagnosticity,diagnosticRationale:i>=6?"Synthetic diagnosticity rationale for bounded matrix testing.":s.rationale,material:s.material.map(demoId),order:i,materialToken:"synthetic-material-token-"+i,materialIds:s.material.map(demoId),materialRevisions:[],findingRevisions:[]});});
 const cells=rows.flatMap((r,i)=>members.flatMap((m,j)=>{
  const state=nearLimit?consistencyStates[(i+j)%4]:pattern[i][j];if(state===null)return [];
  return [e(2000+i*8+j,"ACH_CELL",nearLimit?70+i*8+j:40+i*3+j,{evidenceId:r.id,memberId:m.id,state,rationale:"Synthetic analyst assessment for this observation and alternative; requires validation.",evidenceRevision:i===5&&j===0?r.revision-1:r.revision,hypothesisId:m.data.hypothesisId,hypothesisVersion:m.data.hypothesisVersion,materialToken:r.data.materialToken})];
 }));
 const assumption=e(1500,"ACH_ASSUMPTION",70,{assumptionId:demoId(410),targetSession:demoId(401),assumptionRevision:8,rationale:"Source identity and timing affect the interpretation of this comparison."});
 const assumptions:AssumptionLookup[]=[{id:demoId(410),session_id:demoId(401),revision:9,data:{statement:"The logged source address identifies the originating device.",status:"INVALIDATED"}}];
 const materials=demoEntries.filter(e=>e.kind==="MATERIAL").map(e=>({...e,session_id:session.id}));
 const warnings=[...members,...rows,assumption].map(r=>({id:r.id,review_required:r.id===assumption.id||r.id===rows[3]?.id}));
 return {session:{...session,revision:nearLimit?400:100},entries:[...materials,...members,...rows,...cells,assumption],hypotheses,versions:hypotheses,warnings,assumptions,journal:cells.slice(-5).map(c=>({revision:c.revision,label:"Synthetic cell assessment · "+c.data.state}))};
}
export function projectAchDemo(state:AchDemoState){return projectAch(state.session,state.entries,state.hypotheses,state.versions,state.warnings,state.assumptions,demoCurrent);}
export function editAchDemo(state:AchDemoState,rowId:string,memberId:string,status:Consistency,rationale:string):AchDemoState|null{
 const data=projectAchDemo(state);
 if(data.status!=="ready")return null;
 const row=data.evidence.find(r=>r.id===rowId),member=data.members.find(m=>m.id===memberId),parsed=achSchemas.ACH_CELL.safeParse({evidenceId:rowId,memberId,state:status,rationale});
 if(!row||!member||!parsed.success||!canEditCell(data,row,member))return null;
 const old=data.cells.find(c=>c.evidenceId===rowId&&c.memberId===memberId),revision=state.session.revision+1;
 const entry:AnalysisEntry={id:old?.id??demoId(5000+revision),session_id:state.session.id,kind:"ACH_CELL",revision,archived:false,updated_at:at,data:{...parsed.data,evidenceRevision:row.revision,hypothesisId:member.hypothesisId,hypothesisVersion:member.version,materialToken:row.materialToken}};
 return {...state,session:{...state.session,revision},entries:[...state.entries.filter(e=>e.id!==entry.id),entry],journal:[{revision,label:row.statement+" × "+member.title+" · "+status},...state.journal]};
}
