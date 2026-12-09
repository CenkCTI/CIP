import {demoId,demoSession} from "./preview-demo";
import {buildOverview,localMetrics,type OverviewPopulation,type ScopedRecord,type OverviewData} from "./overview-projection";
import type {AnalysisSession} from "../schema";
const projectId=demoSession.project_id,asOf="2026-12-04";
const q=demoId(7101),sb=demoId(1),kac=demoId(7102),qic=demoId(7103),ach=demoId(7104),isc=demoId(7105),unrelated=demoId(7106),h=demoId(7201),j=demoId(7301),version=demoId(7302),gap=demoId(7401),req=demoId(7501);
export const overviewSessions:AnalysisSession[]=[
 {...demoSession,question_id:q,review_required:false},
 {...demoSession,id:kac,method:"KAC",title:"Source ownership assumptions",question_id:q,revision:12,review_on:"2026-12-02",review_required:true},
 {...demoSession,id:qic,method:"QIC",title:"Authentication telemetry quality",question_id:q,revision:18,status:"COMPLETED",review_required:false},
 {...demoSession,id:ach,method:"ACH",title:"Competing authentication explanations",question_id:q,revision:20,status:"IN_PROGRESS",review_required:true},
 {...demoSession,id:isc,method:"ISC",title:"Monitor authentication developments",question_id:q,revision:9,status:"IN_PROGRESS",review_required:true},
 {...demoSession,id:unrelated,method:"SB",title:"Unrelated training question",question_id:null,revision:1,status:"DRAFT",review_required:false},
];
const row=(id:string,title:string,status:string,extra:Partial<ScopedRecord>={}):ScopedRecord=>({id,project_id:projectId,title,status,...extra});
const entry=(n:number,s:string,kind:string,data:Record<string,unknown>)=>row(demoId(n),kind==="FEEDBACK"?String(data.reason):kind,kind,{session_id:s,revision:3,data});
export function overviewFixture():OverviewPopulation{
 return {projectId,sessions:overviewSessions.map(s=>({...s})),questions:[row(q,"Was the svc_backup activity authorized?","OPEN")],hypotheses:[row(h,"Credential guessing","TESTING",{revision:2})],judgments:[row(j,"Authorization remains unresolved","REVIEWED",{question_id:q,revision:3,review_required:true,data:{versionId:version}})],gaps:[row(gap,"Post-login endpoint telemetry missing","OPEN")],requirements:[row(req,"Collect complete endpoint logs","COLLECTING")],
 entries:[entry(7601,sb,"RELATION",{sessionId:kac,type:"INFORMS"}),entry(7602,kac,"RELATION",{sessionId:ach,type:"CHALLENGES"}),entry(7603,qic,"RELATION",{sessionId:ach,type:"INFORMS"}),entry(7604,ach,"ACH_HYPOTHESIS",{hypothesisId:h}),entry(7605,kac,"ASSUMPTION",{hypothesisId:h,relatedSessionId:sb}),entry(7606,isc,"FEEDBACK",{type:"COLLECTION_REQUIREMENT",recordId:req,reason:"Obtain complete monitoring logs"}),entry(7607,qic,"FEEDBACK",{type:"INFORMATION_GAP",recordId:gap,reason:"Document incomplete telemetry"}),entry(7608,sb,"CONVERSION",{targetType:"HYPOTHESIS",recordId:h})],
 basis:[{project_id:projectId,judgment_id:j,version_id:version,role:"SESSION",record_id:ach},{project_id:projectId,judgment_id:j,version_id:version,role:"SESSION",record_id:qic},{project_id:projectId,judgment_id:j,version_id:version,role:"HYPOTHESIS",record_id:h},{project_id:projectId,judgment_id:j,version_id:version,role:"GAP",record_id:gap},{project_id:projectId,judgment_id:j,version_id:version,role:"LIMITATION",record_id:demoId(7700),binding:{sessionId:kac}}],
 requirementLinks:[{project_id:projectId,requirement_id:req,gap_id:gap,id:demoId(7801)}],scope:"Synthetic investigation, 6 saved sessions and related records. Fixture scope only; no live data.",warnings:[],omitted:0,focus:null};
}
export function overviewDemo(focus:string="",large=false):OverviewData{
 const p=overviewFixture();p.focus=focus||null;
 if(large){p.sessions=[...p.sessions,...Array.from({length:60},(_,i)=>row(demoId(8000+i),"Isolated training session "+(i+1),"DRAFT",{method:"SB",revision:1}))];p.scope="Synthetic near-limit graph: 66 sessions; 48-node / 120-edge display bound. No inferred edges.";}
 const metrics=localMetrics(p.sessions,p.judgments,p.hypotheses,1,2,[{label:"Session reviews",count:1},{label:"Assumption reviews",count:1},{label:"QIC dimension reviews",count:0},{label:"Signpost reviews",count:1}],asOf);
 return {metrics,graph:buildOverview(p)};
}
