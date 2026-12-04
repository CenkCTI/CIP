import type {AnalysisEntry,AnalysisSession} from "../schema";
import {demoId,demoEntries,demoSession,demoCurrent} from "./preview-demo";
import {families,gradeCount,type QualityFamily,type QualityRow,type QualitySnapshot,type QualitySelection} from "./qic-projection";
const savedAt="2026-12-03T10:00:00.000Z",readAt="2026-12-04T10:00:00.000Z";
export const qicDemoReadAt=readAt;
export const qicDemoSession:AnalysisSession={...demoSession,id:demoId(701),method:"QIC",title:"Suspicious Authentication Activity · Information Quality",objective:"Assess source diversity, credibility, lineage and collection limitations.",revision:17,review_required:true};
const scopeId=demoId(702);
const record=(n:number,kind:string,revision:number,data:Record<string,unknown>,updated_at=savedAt):AnalysisEntry=>({id:demoId(n),session_id:qicDemoSession.id,kind,revision,data,archived:false,updated_at});
type DemoRows=Record<QualityFamily,QualityRow[]>;
function row(n:number,grade:string,label:string,extra:Partial<QualityRow["detail"]>={},stale=false):QualityRow{return {id:demoId(n),grade,stale,detail:{label,...extra}};}
const sources=[
 row(710,"B","Synthetic Windows authentication log",{sourceId:demoId(710),reviewId:demoId(810),archived:false}),
 row(711,"C","Synthetic backup scheduler report",{sourceId:demoId(711),reviewId:demoId(811),archived:false},true),
 row(712,"F","Unverified gateway report",{sourceId:demoId(712),reviewId:demoId(812),archived:false}),
 row(713,"Not evaluated","New endpoint collection report",{sourceId:demoId(713),archived:false}),
 row(714,"Unavailable","Archived earlier reporting extract",{sourceId:demoId(714),reviewId:demoId(814),archived:true},true),
];
const annotations=Array.from({length:26},(_,i)=>row(720+i,i===0?"2":i===1?"6":i===2?"Unavailable":i===3?"4":i<10?"3":"Not evaluated","Synthetic annotation "+(i+1)+" · "+(i<14?"Authentication log":"Scheduler report"),{sourceId:demoId(i===2?714:i<14?710:711),reviewId:i<10&&i!==2?demoId(820+i):null,subjectStatus:i===2?"SOURCE_ARCHIVED":"ACTIVE"},i===3));
const assertions=[
 row(750,"2","147 failed authentication events recorded",{sourceId:demoId(710),claimId:demoId(850),reviewId:demoId(950),stance:"ASSERTS"}),
 row(751,"3","Same event count repeated in another report",{sourceId:demoId(711),claimId:demoId(850),reviewId:demoId(951),stance:"ASSERTS"},true),
 row(752,"6","Gateway address identifies originating device",{sourceId:demoId(712),claimId:demoId(851),reviewId:demoId(952),stance:"ASSERTS"}),
 row(753,"Not evaluated","Successful login linked to backup job",{sourceId:demoId(711),claimId:demoId(852),stance:"QUALIFIES"}),
 row(754,"Unavailable","Archived observation on account activity",{sourceId:demoId(714),claimId:demoId(852),stance:"UNCLEAR"}),
 row(755,"2","Separate authentication sensor recorded the same failure burst",{sourceId:demoId(713),claimId:demoId(850),reviewId:demoId(955),stance:"ASSERTS"}),
];
const lineage=[
 row(760,"CITES","Scheduler report → Windows log",{fromAssertionId:demoId(751),toAssertionId:demoId(750),fromSourceId:demoId(711),toSourceId:demoId(710),fromSourceTitle:"Scheduler report",toSourceTitle:"Windows log",fromClaimId:demoId(850),toClaimId:demoId(850),reviewedAt:savedAt,revision:1,rationale:"The scheduler report explicitly cites the original Windows event export; it is not independent reporting.",reviewState:"CONTEXT_CHANGED",usableIndependent:false}),
 row(761,"INDEPENDENT_OBSERVATION","Separate sensor → Windows log",{fromAssertionId:demoId(755),toAssertionId:demoId(750),fromSourceId:demoId(713),toSourceId:demoId(710),fromSourceTitle:"Separate sensor",toSourceTitle:"Windows log",fromClaimId:demoId(850),toClaimId:demoId(850),reviewedAt:savedAt,revision:1,rationale:"Synthetic analyst review records separate sensor acquisition for this exact proposition. This is a fictional example, not independently verified real-world evidence.",reviewState:"RECORDED",usableIndependent:true}),
 row(762,"UNCLEAR","Gateway report → scheduler report",{fromAssertionId:demoId(752),toAssertionId:demoId(753),fromSourceId:demoId(712),toSourceId:demoId(711),fromSourceTitle:"Gateway report",toSourceTitle:"Scheduler report",fromClaimId:demoId(851),toClaimId:demoId(852),reviewedAt:savedAt,revision:1,rationale:"The relationship in the exercise is unresolved. No independence can be inferred.",reviewState:"RECORDED",usableIndependent:false}),
];
// Keep canonical-like demo relationships within one claim.
lineage[2]={...lineage[2],detail:{...lineage[2].detail,label:"Gateway report → Windows log",toAssertionId:demoId(750),toSourceId:demoId(710),toSourceTitle:"Windows log",fromClaimId:demoId(850),toClaimId:demoId(850)}};
assertions[2]={...assertions[2],detail:{...assertions[2].detail,claimId:demoId(850),label:"Gateway report repeats failure burst without original records"}};
const current:DemoRows={source:sources,annotation:annotations,assertion:assertions,lineage};
const prior:DemoRows={source:sources.filter(r=>r.id!==demoId(713)).map(r=>({...r,stale:false})),annotation:annotations.slice(0,24).map(r=>({...r,stale:false})),assertion:assertions.filter(r=>r.id!==demoId(755)).map(r=>({...r,stale:false})),lineage:lineage.slice(0,1).map(r=>({...r,detail:{...r.detail,reviewState:"RECORDED"}}))};
function snapshot(rows:DemoRows,mode:QualitySnapshot["scope"],token:string):QualitySnapshot{
 const counts:QualitySnapshot["counts"]={},stale:QualitySnapshot["stale"]={};
 for(const f of families){counts[f]={};for(const r of rows[f])counts[f][r.grade]=(counts[f][r.grade]??0)+1;stale[f]=rows[f].filter(r=>r.stale).length;}
 return {scope:mode,counts,stale,token,eligibleIndependent:rows.lineage.filter(r=>r.detail.usableIndependent).length};
}
const old=snapshot(prior,"INVESTIGATION","1".repeat(64));
const definition="All canonical quality subjects in the fictional authentication Investigation.";
const dimensionSpecs=[
 ["SOURCE_DIVERSITY","LIMITED","Most material originates from the same authentication log and scheduler.","Separate publications can repeat the same origin."],
 ["INDEPENDENT_CORROBORATION","PARTIAL","Some reporting relationships are explicitly reviewed in the fictional fixture.","One eligible relationship does not establish independence for every assertion."],
 ["INFORMATION_SUFFICIENCY","PARTIAL","The event sequence is recorded but device ownership and endpoint activity are missing.","Post-login telemetry not collected."],
 ["TEMPORAL_RELEVANCE","MIXED","The event timestamps are useful for this narrow exercise.","Earlier reports may be out of date."],
 ["POTENTIAL_BIAS","POSSIBLE","The scheduler report may overemphasize benign explanations.","No independent ownership verification."],
 ["COLLECTION_LIMITATIONS","MATERIAL","No complete process and file-access telemetry follows the login.","The missing data restricts conclusions."],
 ["CONTRADICTORY_INFORMATION","IDENTIFIED","The scheduler and gateway interpretations differ.","Reconcile source identity and timestamp alignment."],
] as const;
export function qicDemoFixture(narrow=false){
 const rows:DemoRows=narrow?{source:[sources[0]],annotation:annotations.slice(0,14).filter(r=>r.grade!=="Unavailable"),assertion:[assertions[0]],lineage:[]}:current;
 const mode:QualitySnapshot["scope"]=narrow?"SELECTED":"INVESTIGATION",revision=narrow?18:7,material=narrow?[demoId(10)]:[];
 const snap=snapshot(rows,mode,narrow?"3".repeat(64):"2".repeat(64));
 const scope=record(702,"QIC_SCOPE",revision,{scope:mode,definition:narrow?"Only the fictional Windows log material.":definition,material},narrow?readAt:savedAt);
 const entries=[...demoEntries.filter(e=>e.kind==="MATERIAL").map(e=>({...e,session_id:qicDemoSession.id})),scope,
  ...dimensionSpecs.map(([dimension,state,rationale,limitations],i)=>record(770+i,"QIC_DIMENSION",8+i,{dimension,state,rationale,limitations,reviewOn:"2026-12-04",material:[demoId(10),demoId(13)],snapshot:old,scopeId,scopeRevision:7,scopeDefinition:definition,scopeMaterial:[]}))];
 return {session:{...qicDemoSession,revision:narrow?18:17},entries,snapshot:snap,rows,current:demoCurrent};
}
export function qicDemoDrill(fixture:ReturnType<typeof qicDemoFixture>,selection:QualitySelection){
 const {snapshot,rows}=fixture;
 if(!selection.family)return null;
 const matches=rows[selection.family].filter(r=>selection.grade===null||selection.grade==="STALE"?selection.grade===null||r.stale:r.grade===selection.grade).sort((a,b)=>a.id.localeCompare(b.id));
 return {status:"ready",token:snapshot.token,scopeRevision:fixture.entries.find(e=>e.kind==="QIC_SCOPE")!.revision,family:selection.family,grade:selection.grade,page:selection.page,pageSize:20,total:gradeCount(snapshot,selection.family,selection.grade),rows:matches.slice((selection.page-1)*20,selection.page*20)};
}
