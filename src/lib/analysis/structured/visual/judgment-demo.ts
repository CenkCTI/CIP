import type {Judgment,JudgmentBasis,JudgmentData,Binding} from "../judgments";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import {demoId,demoEntries,demoSession} from "./preview-demo";
import {projectJudgment,type SessionContext} from "./judgment-projection";
const p=demoSession.project_id,j=demoId(5000),sb=demoSession.id,kac=demoId(5001),ach=demoId(5002);
const stamp=(day:number)=>"2026-12-0"+day+"T09:00:00Z";
const m=demoEntries.find(e=>e.id===demoId(10))!.data.basis as Material;
const mk=(id:number,type:string,label:string,sessionId:string,revision:number,extra:Record<string,unknown>={}):Binding=>({id:demoId(id),type,label,sessionId,revision,updatedAt:stamp(2),...extra});
const bindings={
 sb:mk(1,"SESSION","Structured Brainstorming · Authentication",sb,28,{method:"SB",version:"synthetic-sb-input-1"}),
 kac:mk(5001,"SESSION","Key Assumptions Check · Source ownership",kac,12,{method:"KAC",version:"synthetic-kac-input-1"}),
 ach:mk(5002,"SESSION","ACH · Competing hypotheses",ach,20,{method:"ACH",version:"synthetic-ach-input-1"}),
 hypothesis:{id:demoId(5201),type:"HYPOTHESIS",label:"Credential guessing",revision:1,version:demoId(5202),updatedAt:stamp(2)},
 gap:{id:demoId(5203),type:"INFORMATION_GAP",label:"Post-login telemetry missing",version:stamp(2)},
 material:mk(10,"MATERIAL",m.label,sb,3,{material:m}),
 finding:mk(5301,"FINDING","Scheduled job is a plausible alternative",ach,17),
 assumption:mk(5302,"ASSUMPTION","Source address identifies originating device",kac,8),
 behavior:mk(5303,"MATERIAL","Synthetic behavior assessment · Authentication",ach,19,{material:{...m,type:"BEHAVIOR_ASSESSMENT",id:demoId(5304),version:demoId(5305),attack:{assessmentRevision:1,assessmentReviewId:demoId(5305),reviewRequired:false}}}),
};
const data:JudgmentData={title:"Authorization of the authentication activity remains unresolved",statement:"The available evidence does not establish whether the access was authorized.",question:"Was the svc_backup authentication sequence authorized?",questionId:null,status:"DRAFT",confidence:null,confidenceRationale:"",limitations:"The source identity and post-login telemetry are incomplete.",alternatives:"Credential guessing, a misconfigured scheduled job or credential rotation remain plausible.",implications:"Preserve competing explanations and prioritize collection.",changeConditions:"Independent ownership and endpoint telemetry could change the assessment.",changeRationale:"Initial analyst draft for synthetic authentication activity.",replacementId:null,sessions:[sb,kac,ach],hypotheses:[bindings.hypothesis.id],gaps:[bindings.gap.id],supporting:[bindings.material.id],contradicting:[bindings.finding.id],limiting:[bindings.assumption.id]};
const make=(revision:number,d:JudgmentData):Judgment=>({id:demoId(5100+revision),project_id:p,judgment_id:j,revision,title:d.title,confidence:d.confidence,status:d.status,question_id:null,data:d,saved_at:stamp(revision),saved_by:demoId(5009),reviewed_at:d.status==="REVIEWED"?stamp(revision):null});
const first=make(1,data);
const second=make(2,{...data,status:"IN_REVIEW",confidence:"LOW",confidenceRationale:"Incomplete source identity and telemetry limit discrimination among alternatives.",supporting:[bindings.material.id,bindings.behavior.id],changeRationale:"Add explicit behavior context and prepare for review."});
const third=make(3,{...second.data,status:"REVIEWED",confidence:"LOW",changeRationale:"Inspected the explicit analytical basis and retained the original statement."});
export const judgmentDemoVersions=[first,second,third];
const all:Binding[]=Object.values(bindings);
const roleFields=[["SESSION","sessions"],["HYPOTHESIS","hypotheses"],["GAP","gaps"],["SUPPORTING","supporting"],["CONTRADICTING","contradicting"],["LIMITATION","limiting"]] as const;
const pairs=(v:Judgment)=>roleFields.flatMap(([role,field])=>v.data[field].map((id,i)=>({id:demoId(6000+v.revision*200+roleFields.findIndex(x=>x[0]===role)*30+i),role,record_id:id,binding:all.find(b=>b.id===id)!})));
const contexts:SessionContext[]=[
 {session:{...demoSession,title:bindings.sb.label},entries:demoEntries.filter(e=>e.kind==="IDEA"||e.kind==="MATERIAL"),total:demoEntries.filter(e=>e.kind==="IDEA"||e.kind==="MATERIAL").length,unavailable:false},
 ...([{sessionId:kac,method:"KAC",title:bindings.kac.label,rev:12,kind:"ASSUMPTION",target:bindings.assumption},{sessionId:ach,method:"ACH",title:bindings.ach.label,rev:20,kind:"FINDING",target:bindings.finding}] as const).map(x=>{
  const session:AnalysisSession={...demoSession,id:x.sessionId,method:x.method,title:x.title,revision:x.rev};
  const entries:AnalysisEntry[]=[{id:x.target.id,session_id:x.sessionId,kind:x.kind,archived:false,revision:x.target.revision??1,updated_at:stamp(2),data:{title:x.target.label,statement:x.target.label,rationale:"Synthetic analyst note.",supporting:[demoId(5400)],contradicting:[],objects:[]}},{id:demoId(5400),session_id:x.sessionId,kind:"MATERIAL",archived:false,revision:3,updated_at:stamp(2),data:{basis:m,type:"SOURCE",recordId:m.id,role:"CONTEXT",reason:"Synthetic linked material"}}];
  return {session,entries,total:entries.length,unavailable:false};
 }),
];
export function projectJudgmentDemo(version:string=third.id,compare:string=first.id,context:string="",changed=false){
 const shown=judgmentDemoVersions.find(v=>v.id===version)??third;
 const other=judgmentDemoVersions.find(v=>v.id===compare);
 const live=(b:Binding):Binding=>{if(!changed)return b;const x=b as Binding&{material?:Material};
  if(b.id===bindings.kac.id)return {...b,revision:13,version:"synthetic-kac-input-2"}; // explicit current revision
  if(b.id===bindings.assumption.id)return {...b,revision:9};
  if(b.id===bindings.hypothesis.id)return {...b,revision:2,version:demoId(5204)};
  if(b.id===bindings.material.id)return {...b,material:{...m,source:{...m.source!,reviewId:demoId(5500),grade:"C"}}} as Binding;
  if(b.id===bindings.behavior.id&&x.material)return {...b,material:{...x.material,version:demoId(5306),attack:{...x.material.attack,assessmentRevision:2,assessmentReviewId:demoId(5306),reviewRequired:true}}} as Binding;
  return b;
 };
 const rows:JudgmentBasis[]=pairs(shown).map(b=>({...b,current_binding:live(b.binding)}));
 const methods=new Map([[sb,"SB"],[kac,"KAC"],[ach,"ACH"]]);
 const ctx=contexts.find(c=>c.session.id===context)??null;
 return projectJudgment(shown,{...third,review_required:changed},rows,judgmentDemoVersions,3,other?{judgment:other,rows:pairs(other)}:null,methods,ctx);
}
