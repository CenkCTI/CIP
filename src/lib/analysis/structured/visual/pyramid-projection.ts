import {parsePyramid,isPyramidKind,pyramidLimit,pyramidTiers,type DetectionData,type CoverageData,type PriorityData,type PyramidTier} from "../pyramid";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {VisualState} from "./projection";
type Review="REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED"|"NOT_APPLICABLE";
type Saved<T>={id:string;revision:number;data:T;review:Review};
export type DetectionRow=Saved<DetectionData>&{coverage:Saved<CoverageData>|null;priority:Saved<PriorityData>|null};
export type PyramidProjection={status:"ready";revision:number;rows:DetectionRow[];materialStates:Record<string,{revision:number;review:Review}>}|{status:"unavailable";message:string"};
export function projectPyramid(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState):PyramidProjection{
 const unavailable={status:"unavailable" as const,message:"Detection assessment records unavailable. Use canonical Records."};
 if(session.method!=="POP"||shared.status==="unavailable"||shared.groups.projectId!==session.project_id||shared.groups.sessionId!==session.id||shared.groups.sourceRevision!==session.revision||entries.length>600)return unavailable;
 const active=entries.filter(e=>!e.archived);
 if(active.some(e=>e.session_id!==session.id||e.revision>session.revision)||new Set(active.map(e=>e.id)).size!==active.length||shared.groups.data.records.length!==active.length)return unavailable;
 const byId=new Map(shared.groups.data.records.map(r=>[r.id,r]));
 if(active.some(e=>byId.get(e.id)?.kind!==e.kind||byId.get(e.id)?.revision!==e.revision))return unavailable;
 const rows:DetectionRow[]=[],children:AnalysisEntry[]=[];
 for(const e of active.filter(e=>isPyramidKind(e.kind))){const p=parsePyramid(e.kind,e.data);if(!p)return unavailable;const review=byId.get(e.id)!.review;
  if(p.kind==="POP_DETECTION")rows.push({id:e.id,revision:e.revision,data:p.data,review,coverage:null,priority:null});
  else children.push(e);
 }
 if(rows.length>pyramidLimit)return unavailable;
 const map=new Map(rows.map(r=>[r.id,r]));
 for(const e of children){const p=parsePyramid(e.kind,e.data);if(!p||p.kind==="POP_DETECTION")return unavailable;const row=map.get(p.data.detectionId);if(!row)return unavailable;
  const meta={id:e.id,revision:e.revision,review:byId.get(e.id)!.review};
  if(p.kind==="POP_COVERAGE_REVIEW"){if(row.coverage)return unavailable;row.coverage={...meta,data:p.data};}
  else {if(row.priority)return unavailable;row.priority={...meta,data:p.data};}
 }
 rows.sort((a,b)=>a.data.title.localeCompare(b.data.title)||a.id.localeCompare(b.id));
 return {status:"ready",revision:session.revision,rows,materialStates:Object.fromEntries(shared.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>[r.id,{revision:r.revision,review:r.review}]))};
}
export function effectiveCoverage(row:DetectionRow):"UNKNOWN"|"GAP"|"PARTIAL"|"VERIFIED"|"REVIEW_REQUIRED"{
 if(!row.coverage)return "UNKNOWN";
 if(row.coverage.review==="REQUIRED"||row.coverage.review==="UNKNOWN"||row.review==="REQUIRED"||row.review==="UNKNOWN")return "REVIEW_REQUIRED";
 return row.coverage.data.coverage;
}
export function coverageByTier(rows:DetectionRow[]){
 return pyramidTiers.map(tier=>{const rs=rows.filter(r=>r.data.tier===tier);return {tier,total:rs.length,tested:rs.filter(r=>r.coverage?.data.lifecycle==="TESTED").length,verified:rs.filter(r=>effectiveCoverage(r)==="VERIFIED").length,partial:rs.filter(r=>effectiveCoverage(r)==="PARTIAL").length,gap:rs.filter(r=>effectiveCoverage(r)==="GAP").length,unknown:rs.filter(r=>effectiveCoverage(r)==="UNKNOWN").length,review:rs.filter(r=>effectiveCoverage(r)==="REVIEW_REQUIRED").length};});
}
export function filterDetections(rows:DetectionRow[],tier:PyramidTier|"ALL",term:string,state:string){
 const q=term.trim().toLowerCase().slice(0,160);
 return rows.filter(r=>(tier==="ALL"||r.data.tier===tier)&&(!state||effectiveCoverage(r)===state)&&(!q||[r.data.title,r.data.targetDefinition,r.data.targetKind,...r.data.pins.map(p=>p.label)].some(t=>t.toLowerCase().includes(q))));
}
export function priorityRows(rows:DetectionRow[]){
 // Manual priority ordering only; no derived rank from the pyramid or numeric risk score.
 const order={HIGH:0,MODERATE:1,LOW:2,UNKNOWN:3};
 return [...rows].sort((a,b)=>order[a.priority?.data.priority??"UNKNOWN"]-order[b.priority?.data.priority??"UNKNOWN"]||a.data.title.localeCompare(b.data.title)||a.id.localeCompare(b.id));
}
