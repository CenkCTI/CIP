// Explicitly synthetic fixture. No live data or external actions.
import {projectSession} from "./projection";
import {projectKillChain,chainComparison} from "./kill-chain-projection";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import type {DiamondPin} from "../diamond";
export const id=(n:number)=>"34000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const session:AnalysisSession={id:id(1),project_id:id(2),method:"CKC",title:"Night Owl synthetic attack chain",question:"Which phases are supported by this evidence?",question_id:null,objective:"",scope:"Synthetic training scenario only",limitations:"No attribution or continuous attack path inferred.",status:"IN_PROGRESS",revision:15,review_on:null,updated_at:"2026-12-10T00:00:00Z"};
const entry=(n:number,kind:string,data:Record<string,unknown>,revision=n):AnalysisEntry=>({id:id(n),session_id:session.id,kind,data,archived:false,revision,updated_at:session.updated_at});
const material=(n:number,label:string,type:Material["type"]="SOURCE")=>{const basis:Material={type,id:id(100+n),label,version:"2026-12-09T00:00:00Z",status:null,availability:"AVAILABLE",source:null,annotation:null,assertion:null,lineage:null};
 const pin:DiamondPin={id:id(n),revision:n,type,recordId:basis.id,label,version:basis.version,availability:"AVAILABLE",fingerprint:"a".repeat(64),sourceGrade:null,sourceReview:null,annotationGrade:null,annotationReview:null,assertionGrade:null,assertionReview:null,behaviorReview:null};
 return {entry:entry(n,"MATERIAL",{type,recordId:basis.id,role:"CONTEXT",reason:"",basis}),pin,basis};
};
const obs=material(3,"Synthetic appliance observation"),tel=material(4,"Scoped gateway telemetry evidence"),tst=material(5,"Scoped detection test results"),time=material(6,"Approximate appliance event","TIMELINE_EVENT"),gap=material(7,"Missing endpoint logs","INFORMATION_GAP");
const common={title:"Independent phase assessment",rationale:"Analyst records the assessment in the stated scope.",limitations:"Synthetic training material.",supporting:[],contradicting:[],gaps:[],context:[]};
export const phaseInput={...common,phase:"RECONNAISSANCE",status:"UNKNOWN",confidence:null,observedFrom:null,observedThrough:null,coverage:"UNKNOWN",telemetry:"",telemetryEvidence:[]};
export const controlInput={...common,title:"Proposed disruption control",phase:"EXPLOITATION",action:"DISRUPT",lifecycle:"PROPOSED",coverage:"UNKNOWN",scope:"Synthetic gateway scope only.",telemetry:"",testOn:null,testScope:"",testResult:null,testEvidence:[]};
const tp={id:time.pin.id,recordId:time.pin.recordId,from:"2026-12-01T10:15:00Z",through:null,precision:"APPROXIMATE",label:"Approximately early December"};
const evidence={...phaseInput,title:"Observed exploitation assessment",phase:"EXPLOITATION",status:"OBSERVED",confidence:"LOW",supporting:[obs.pin.id],context:[time.pin.id],gaps:[gap.pin.id],coverage:"PARTIAL",telemetry:"Appliance logs only; endpoint logs missing.",pins:[obs.pin,time.pin,gap.pin],timelinePins:[tp]};
const negative={...phaseInput,title:"Bounded delivery assessment",phase:"DELIVERY",status:"NOT_OBSERVED",confidence:"MODERATE",observedFrom:"2026-12-01T10:00:00Z",observedThrough:"2026-12-01T11:00:00Z",coverage:"ADEQUATE",telemetry:"Gateway telemetry for the one-hour monitored interval.",telemetryEvidence:[tel.pin.id],pins:[tel.pin],timelinePins:[]};
const tested={...controlInput,title:"Tested scoped detection",action:"DETECT",lifecycle:"TESTED",coverage:"VERIFIED",supporting:[obs.pin.id],telemetry:"Scoped appliance event logs.",testOn:"2026-12-02",testScope:"Synthetic gateway test, bounded to one appliance.",testResult:"PASS",testEvidence:[tst.pin.id],pins:[obs.pin,tst.pin],timelinePins:[]};
export function killChainFixture(){
 const materials=[obs,tel,tst,time,gap],entries=[...materials.map(m=>m.entry),entry(8,"CKC_PHASE_ASSESSMENT",{...phaseInput,pins:[],timelinePins:[]}),entry(9,"CKC_PHASE_ASSESSMENT",evidence),entry(10,"CKC_PHASE_ASSESSMENT",negative),entry(11,"CKC_PHASE_ASSESSMENT",{...phaseInput,title:"Installation not applicable",phase:"INSTALLATION",status:"NOT_APPLICABLE",rationale:"Scenario contains no malware installation requirement.",pins:[],timelinePins:[]}),entry(12,"CKC_ACTIVITY",{...common,title:"Observed appliance event",phase:"EXPLOITATION",status:"OBSERVED",confidence:"LOW",supporting:[obs.pin.id],from:null,through:null,pins:[obs.pin],timelinePins:[]}),entry(13,"CKC_CONTROL",{...controlInput,pins:[],timelinePins:[]}),entry(14,"CKC_CONTROL",tested)];
 const current=new Map(materials.map(m=>[m.entry.id,m.basis])),shared=projectSession(session,entries,current);
 const other:AnalysisSession={...session,id:id(90),title:"Alternative synthetic chain",revision:2};
 const comparison=chainComparison(other,[{...entry(91,"CKC_PHASE_ASSESSMENT",{...phaseInput,phase:"EXPLOITATION",status:"NOT_APPLICABLE",rationale:"This synthetic scenario has a different scope.",pins:[],timelinePins:[]},2),session_id:other.id}]);
 return {session,entries,current,shared,data:projectKillChain(session,entries,shared),comparison};
}
