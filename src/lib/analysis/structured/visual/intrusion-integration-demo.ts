// Explicitly synthetic fixture. Same canonical EVIDENCE across three sessions.
import {killChainFixture,id as ckId} from "./kill-chain-demo";
import {pyramidFixture,id as popId} from "./pyramid-demo";
import {event,session as dmBase} from "./diamond-demo";
import {integration,type Population} from "./intrusion-integration";
import type {AnalysisEntry,Material} from "../schema";
import type {DiamondPin} from "../diamond";
export const id=(n:number)=>"36000000-0000-4000-8000-"+String(n).padStart(12,"0");
export function integrationFixture(){
 const c=killChainFixture(),p=pyramidFixture(),projectId=id(1);
 const basis:Material={type:"EVIDENCE",id:id(2),label:"Shared synthetic evidence",version:"2026-12-10T00:00:00Z",status:null,availability:"AVAILABLE",source:null,annotation:null,assertion:null,lineage:null};
 function replaceEvidence(pop:Population,materialId:string):Population{
  const entries=pop.entries.map(e=>e.id===materialId?{...e,data:{...e.data,type:"EVIDENCE",recordId:basis.id,basis}}:{...e,data:{...e.data,...(Array.isArray(e.data.pins)?{pins:e.data.pins.map((p:DiamondPin)=>p.id===materialId?{...p,type:"EVIDENCE",recordId:basis.id,label:basis.label,version:basis.version}:p)}:{})}});
  return {session:{...pop.session,project_id:projectId},entries,current:new Map([...(pop.current??new Map()),[materialId,basis]])};
 }
 const chain=replaceEvidence(c,ckId(3)),pyramid=replaceEvidence(p,popId(5));
 const dmSession={...dmBase,id:id(3),project_id:projectId,revision:3};
 const pin:DiamondPin={id:id(4),revision:2,type:"EVIDENCE",recordId:basis.id,label:basis.label,version:basis.version,availability:"AVAILABLE",fingerprint:"a".repeat(64),sourceGrade:null,sourceReview:null,annotationGrade:null,annotationReview:null,assertionGrade:null,assertionReview:null,behaviorReview:null};
 const material:AnalysisEntry={id:pin.id,session_id:dmSession.id,kind:"MATERIAL",archived:false,revision:2,updated_at:dmSession.updated_at,data:{type:"EVIDENCE",recordId:basis.id,role:"SUPPORTING",reason:"",basis}};
 const dmEvent:AnalysisEntry={id:id(5),session_id:dmSession.id,kind:"DM_EVENT",archived:false,revision:3,updated_at:dmSession.updated_at,data:{...event,title:"Synthetic intrusion event",confidence:"LOW",rationale:"Analyst documents the shared evidence basis.",supporting:[pin.id],pins:[pin]}};
 const diamond:Population={session:dmSession,entries:[material,dmEvent],current:new Map([[material.id,basis]])};
 const phase=chain.entries.find(e=>e.id===ckId(9))!,hash=pyramid.entries.find(e=>e.id===popId(8))!,behavior=pyramid.entries.find(e=>e.id===popId(9))!;
 const endpoint=(e:AnalysisEntry)=>({id:e.id,kind:e.kind,revision:e.revision,title:e.data.title,sessionId:e.session_id});
 const makeLink=(n:number,target:AnalysisEntry,tier:string|null):AnalysisEntry=>({id:id(n),session_id:chain.session.id,kind:"INTRUSION_LINK",archived:false,revision:n-1,updated_at:chain.session.updated_at,data:{title:"Explicit phase assignment",phaseId:phase.id,targetSessionId:target.session_id,targetId:target.id,targetKind:target.kind,expectedPhaseRevision:phase.revision,expectedTargetRevision:target.revision,rationale:"Analyst assigns this existing record to exploitation.",supporting:[],phase:"EXPLOITATION",tier,pins:[],recordPins:[endpoint(phase),endpoint(target)]}});
 chain.session={...chain.session,revision:19};
 chain.entries=[...chain.entries,makeLink(17,hash,"HASH"),makeLink(18,behavior,"TTP"),makeLink(19,dmEvent,null)];
 return {chain,diamond,pyramid,data:integration(projectId,chain,diamond,pyramid),basis};
}
