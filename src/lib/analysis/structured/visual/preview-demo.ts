import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import {brainstormSchemas} from "../brainstorm";
import {newIdea,type IdeaData,type Destination,type DestinationState} from "./brainstorm-projection";

// Entirely invented training fixture. No credentials, real customer data or database access.
export const demoId=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const at="2026-12-04T09:00:00.000Z";
export const demoSession:AnalysisSession={
 id:demoId(1),project_id:demoId(2),method:"SB",title:"Suspicious Authentication Activity",
 question:"What explains the failed authentication burst and one successful login to SRV-FILE-01?",
 question_id:null,objective:"Generate competing explanations and prioritize collection.",
 scope:"Synthetic authentication events for svc_backup; 08:00–09:00 UTC, 4 December 2026.",
 limitations:"Training data only. Source ownership and post-authentication activity are unknown. Neither compromise nor attacker attribution is established.",
 status:"IN_PROGRESS",revision:28,review_on:null,updated_at:at,
};
const entry=(n:number,kind:string,revision:number,data:Record<string,unknown>):AnalysisEntry=>({id:demoId(n),session_id:demoSession.id,kind,revision,data,archived:false,updated_at:at});
const evidence=(n:number,label:string,type:Material["type"],reason:string,grade:string|number|null):AnalysisEntry=>{
 const basis:Material={id:demoId(n+100),label,type,version:demoId(n+200),status:"ACTIVE",availability:"AVAILABLE",source:{id:demoId(190),reviewId:demoId(191),grade:"B",stale:false},annotation:type==="ANNOTATION"?{id:demoId(n+100),reviewId:demoId(n+300),grade,stale:false}:null,assertion:null,lineage:null};
 return entry(n,"MATERIAL",n-7,{type,recordId:basis.id,role:"CONTEXT",reason,basis});
};
const materials=[
 evidence(10,"Windows Security log · 147 failed logons","SOURCE","Synthetic event export: account svc_backup, destination SRV-FILE-01.",null),
 evidence(11,"One successful authentication · 08:47 UTC","EVIDENCE","Success after failures; this sequence alone does not establish compromise.",null),
 evidence(12,"Source address 203.0.113.42 · ownership unknown","ANNOTATION","RFC 5737 documentation address, used solely for this exercise.",3),
 evidence(13,"Backup scheduler log · service account job","SOURCE","Synthetic scheduled job is an alternative explanation; correlate timestamps.",null),
 evidence(14,"Post-authentication telemetry missing","INFORMATION_GAP","No subsequent process or file activity is available.",null),
];
function idea(n:number,revision:number,statement:string,group:string,category:IdeaData["category"],status:IdeaData["status"],evaluation:string,refs:number[],related:number[],order:number):AnalysisEntry{
 return entry(n,"IDEA",revision,{...newIdea(statement,group,category,[]),status,evaluation,rationale:"Synthetic analyst working note. Requires validation against the available observations.",material:refs.map(demoId),related:related.map(demoId),order});
}
const ideas=[
 idea(20,8,"Password guessing against svc_backup may have preceded the successful login.","Malicious explanations","ALTERNATIVE_EXPLANATION","RETAINED","Compare source identity and failure patterns; a successful login is not proof of compromise.",[10,11,12],[21,23],0),
 idea(21,9,"A misconfigured backup task repeatedly attempted an expired credential.","Benign explanations","ALTERNATIVE_EXPLANATION","RETAINED","Scheduled service activity is plausible and needs correlation with the backup job log.",[10,13],[20,22],0),
 idea(22,10,"Credential rotation caused repeated failures before a valid retry.","Benign explanations","ALTERNATIVE_EXPLANATION","DEFERRED","Rotation history is not available in the synthetic evidence set.",[13],[21],1),
 idea(23,11,"The source address may represent a shared gateway rather than an individual device.","Unknowns","ASSUMPTION","RETAINED","The source ownership assumption materially affects interpretation.",[12],[20,24],0),
 idea(24,12,"Identify the actual device behind the observed source address.","Unknowns","UNKNOWN","RETAINED","Ownership is a material gap in the current information.",[12],[23],1),
 idea(25,13,"Collect endpoint process and file-access telemetry after the successful login.","Collection activities","COLLECTION_IDEA","RETAINED","Post-login activity is needed to distinguish benign use from potential misuse.",[11,14],[26],0),
 idea(26,14,"Watch for new unusual service-account activity after the authentication window.","Collection activities","EXPECTED_DEVELOPMENT","DEFERRED","Monitoring is useful only after coverage and normal behavior are established.",[11,14],[25],1),
 idea(27,15,"The evidence supports further investigation, not confirmed account compromise.","Preliminary conclusions","POTENTIAL_CONCLUSION","RETAINED","The observation pattern is relevant but alternative explanations and missing telemetry remain.",[10,11,14],[20,21],0),
 idea(28,16,"A duplicate event ingestion pipeline inflated the apparent failure count.","Benign explanations","ALTERNATIVE_EXPLANATION","UNREVIEWED","",[10],[22],2),
 idea(29,17,"An unrelated external scan explains all recorded service-account activity.","Malicious explanations","ALTERNATIVE_EXPLANATION","DISCARDED","Deprioritized because the account-specific pattern warrants more targeted alternatives; not disproven.",[10],[20],1),
 idea(30,18,"Check the timestamp alignment between authentication and scheduler logs.","Collection activities","COLLECTION_IDEA","UNREVIEWED","",[10,13],[25],2),
 idea(31,19,"Determine whether the successful authentication used the expected logon type.","","UNKNOWN","UNREVIEWED","",[11],[],0),
];
const conversionSpecs:{origin:number;revision:number;type:Destination;title:string;status:string;reason:string}[]=[
 {origin:20,revision:8,type:"HYPOTHESIS",title:"Possible credential guessing followed by valid login",status:"OPEN",reason:"Retain as a falsifiable alternative, not a confirmed finding."},
 {origin:23,revision:11,type:"KAC",title:"Observed source address identifies the originating device",status:"UNTESTED",reason:"Test the assumption before drawing conclusions about source identity."},
 {origin:24,revision:12,type:"INFORMATION_GAP",title:"Actual source-device ownership unknown",status:"OPEN",reason:"Document the missing information needed to distinguish alternatives."},
 {origin:25,revision:13,type:"COLLECTION_REQUIREMENT",title:"Collect post-authentication endpoint telemetry",status:"OPEN",reason:"Obtain information needed to evaluate subsequent activity."},
 {origin:26,revision:14,type:"ISC",title:"Unusual service-account activity after the login",status:"Recorded signpost (no lifecycle state)",reason:"Define a monitoring development, without claiming it has occurred."},
 {origin:27,revision:15,type:"JUDGMENT",title:"Insufficient evidence to establish compromise",status:"DRAFT",reason:"Record a provisional analytic conclusion with explicit limitations."},
];
const conversions=conversionSpecs.map((s,i)=>entry(40+i,"CONVERSION",20+i,{originId:demoId(s.origin),originRevision:s.revision,targetType:s.type,targetSession:s.type==="KAC"||s.type==="ISC"?demoId(80+i):null,recordId:demoId(60+i),reason:s.reason,scope:demoSession.scope}));
const finding=entry(50,"FINDING",26,{type:"OBSERVATION",title:"Authentication sequence observed",statement:"147 failed logons and one successful login appear in the fictional exercise data.",rationale:"The sequence merits investigation; it is not evidence sufficient for attribution.",limitations:"No post-authentication telemetry.",supporting:[demoId(10),demoId(11)],contradicting:[],objects:[demoId(20),demoId(21)]});
export const demoEntries=[...materials,...ideas,...conversions,finding];
export const demoTargets=new Map<string,DestinationState>(conversionSpecs.map((s,i)=>[s.type+":"+demoId(60+i),{title:s.title,status:s.status,available:true}]));
export const demoOrigins=new Map(ideas.map(i=>[i.id+":"+i.revision,String(i.data.statement)]));
export const demoCurrent=new Map<string,Material|null>(materials.map(m=>[m.id,m.data.basis as Material]));
export type DemoJournal={revision:number;description:string};
export type DemoState={session:AnalysisSession;entries:AnalysisEntry[];journal:DemoJournal[]};
export function initialDemo():DemoState{
 return {session:{...demoSession},entries:[...demoEntries],journal:[...demoEntries].sort((a,b)=>b.revision-a.revision).map(e=>({revision:e.revision,description:"Sample "+e.kind+" · "+String(e.data.statement??e.data.targetType??e.data.title??(e.data.basis as Material|undefined)?.label??"Record")}))};
}
// Deliberately separate in-memory reducer, not the canonical storage writer.
export function saveDemoIdea(state:DemoState,change:{entryId?:string;data:unknown},expected:number,id:string):DemoState|null{
 if(expected!==state.session.revision||state.session.status==="ARCHIVED")return null;
 const parsed=brainstormSchemas.IDEA.safeParse(change.data);
 if(!parsed.success)return null;
 const old=change.entryId?state.entries.find(e=>e.id===change.entryId&&e.kind==="IDEA"&&!e.archived):undefined;
 if(change.entryId&&!old)return null;
 if(!old&&(state.entries.length>=600||state.entries.filter(e=>e.kind==="IDEA"&&!e.archived).length>=300||state.entries.some(e=>e.id===id)))return null;
 if(parsed.data.material.some(ref=>!state.entries.some(e=>e.id===ref&&e.kind==="MATERIAL"&&!e.archived))||parsed.data.related.some(ref=>!state.entries.some(e=>e.id===ref&&e.kind==="IDEA"&&!e.archived)))return null;
 const revision=state.session.revision+1;
 const next:AnalysisEntry={id:old?.id??id,session_id:state.session.id,kind:"IDEA",archived:false,revision,data:parsed.data,updated_at:at};
 return {session:{...state.session,revision},entries:old?state.entries.map(e=>e.id===old.id?next:e):[...state.entries,next],journal:[{revision,description:"Local demo "+(old?"edit":"creation")+" · "+parsed.data.statement},...state.journal]};
}
