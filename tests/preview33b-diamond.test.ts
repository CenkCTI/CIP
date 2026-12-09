import {describe,it,expect} from "vitest";
import {diamondSchemas,diamondStoredFeature} from "@/lib/analysis/structured/diamond";
import {projectDiamond,compareDiamond} from "@/lib/analysis/structured/visual/diamond-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {saveSchema,type AnalysisSession,type AnalysisEntry} from "@/lib/analysis/structured/schema";
const id=(n:number)=>"33000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const session:AnalysisSession={id:id(1),project_id:id(2),method:"DM",title:"Night Owl synthetic investigation",question:"What can we establish?",question_id:null,objective:"",scope:"",limitations:"",status:"IN_PROGRESS",review_on:null,revision:8,updated_at:"2026-12-09T00:00:00Z"};
export const event={title:"Unknown attacker event",status:"DRAFT",confidence:null,rationale:"",supporting:[],contradicting:[],gaps:[],from:null,through:null,phase:"UNKNOWN",result:"UNKNOWN",direction:"",methodology:"",resources:"",technology:"",socioPolitical:"",limitations:""};
export const feature={title:"Shared relay domain",eventId:id(3),corner:"INFRASTRUCTURE",assessment:"OBSERVED",confidence:"LOW",rationale:"Synthetic evidence describes the relay domain.",supporting:[id(6)],contradicting:[],gaps:[],canonicalId:id(6),hypothesisId:null,firstSeen:null,lastSeen:null,notes:"No actor attribution."};
const material={type:"INDICATOR",id:id(7),label:"relay.example.invalid",version:"2026-12-09",status:null,availability:"AVAILABLE",source:null,annotation:null,assertion:null,lineage:null};
export const pin={id:id(6),revision:2,type:"INDICATOR",recordId:id(7),label:material.label,version:material.version,availability:"AVAILABLE",fingerprint:"a".repeat(64),sourceGrade:null,sourceReview:null,annotationGrade:null,annotationReview:null,assertionGrade:null,assertionReview:null,behaviorReview:null};
const entry=(n:number,kind:string,data:Record<string,unknown>,revision:number):AnalysisEntry=>({id:id(n),session_id:session.id,kind,data,archived:false,revision,updated_at:session.updated_at});
export function fixture(){const entries=[entry(3,"DM_EVENT",{...event,pins:[]},3),entry(4,"DM_EVENT",{...event,title:"Second synthetic event",pins:[]},4),entry(6,"MATERIAL",{type:"INDICATOR",recordId:id(7),role:"SUPPORTING",reason:"",basis:material},2),entry(5,"DM_FEATURE",{...feature,pins:[pin],hypothesis:null},5),entry(8,"DM_FEATURE",{...feature,eventId:id(4),pins:[pin],hypothesis:null},6)];const shared=projectSession(session,entries,new Map([[id(6),material as never]]));return {entries,shared,data:projectDiamond(session,entries,shared,new Map())};}
describe("PREVIEW-3.3B Diamond",()=>{
 it("allows unknown attacker, unknown time and no components",()=>{expect(diamondSchemas.DM_EVENT.safeParse(event).success).toBe(true);expect(saveSchema.safeParse({sessionId:session.id,expected:1,requestId:id(2),change:{op:"ENTRY",kind:"DM_EVENT",data:event}}).success).toBe(true);});
 it("rejects invented confidence, reversed time, duplicate references and wrong canonical corner",()=>{
  expect(diamondSchemas.DM_EVENT.safeParse({...event,from:"2026-12-10",through:"2026-12-09"}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,supporting:[]}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,assessment:"UNKNOWN"}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,contradicting:[id(6)]}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,corner:"VICTIM"}).success).toBe(false);
  expect(diamondStoredFeature.safeParse({...feature,pins:[{...pin,type:"ACTOR"}],hypothesis:null}).success).toBe(false);
 });
 it("projects exact identity without inferring adversary and keeps missing corners unknown",()=>{
  const {data}=fixture();if(data.status!=="ready")throw Error("fixture unavailable");
  expect(data.events).toHaveLength(2);const comparison=compareDiamond(data.events[0],data.events[1]);
  expect(comparison.find(x=>x.corner==="INFRASTRUCTURE")?.shared).toHaveLength(1);
  expect(comparison.find(x=>x.corner==="ADVERSARY")?.shared).toHaveLength(0);
  expect(data.events.every(e=>e.features.length===1)).toBe(true);
 });
 it("flags changed pinned material revisions without rewriting feature and rejects foreign parent",()=>{
  const {entries}=fixture();const updated=entries.map(e=>e.kind==="MATERIAL"?{...e,revision:7}:e);
  const projected=projectSession(session,updated,new Map());const data=projectDiamond(session,updated,projected,new Map());
  if(data.status!=="ready")throw Error("fixture unavailable");expect(data.events[0].features[0].review).toBe("REQUIRED");expect(data.events[0].features[0].data.pins[0].revision).toBe(2);
  const bad=entries.map(e=>e.kind==="DM_FEATURE"?{...e,data:{...e.data,eventId:id(99)}}:e);
  expect(projectDiamond(session,bad,projectSession(session,bad,new Map()),null).status).toBe("unavailable");
 });
});
