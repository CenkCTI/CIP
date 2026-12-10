// Explicitly synthetic fixture. No live data or writes.
import {fixture,id,event,pin,session as diamondSession} from "./diamond-demo";
import {projectSession} from "./projection";
import {projectDiamond} from "./diamond-projection";
import {projectNetwork} from "./diamond-network-projection";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
const session:AnalysisSession={...diamondSession,revision:22};
const base={title:"Network assessment",confidence:null,rationale:"Synthetic analyst records a reasoned decision.",supporting:[],contradicting:[],gaps:[],pins:[],recordPins:[]};
const rp=(n:number,kind:string,title:string,revision:number)=>({id:id(n),kind,title,revision});
const a=rp(3,"DM_EVENT",event.title,3),b=rp(4,"DM_EVENT","Second synthetic event",4),c=rp(9,"DM_EVENT","Alternative branch event",9),th=rp(10,"DM_THREAD","Alternative activity branches",10),gp=rp(11,"DM_GROUP","Shared relay group",11);
const entry=(n:number,kind:string,data:Record<string,unknown>,revision=n):AnalysisEntry=>({id:id(n),session_id:session.id,kind,data,archived:false,revision,updated_at:session.updated_at});
const member=(n:number,container:ReturnType<typeof rp>,e:ReturnType<typeof rp>,order:number,state="INCLUDED")=>entry(n,"DM_MEMBERSHIP",{...base,title:"Membership · "+e.title,containerId:container.id,eventId:e.id,order,state,recordPins:[container,e],rationale:state==="EXCLUDED"?"No relay reference recorded.":"Included according to the stated analytical criteria."});
const relation=(n:number,to:ReturnType<typeof rp>,type:string)=>entry(n,"DM_RELATION",{...base,title:"Accepted "+type.toLowerCase()+" branch",confidence:"LOW",supporting:[id(6)],pins:[pin],recordPins:[a,to,th],witnessPins:[],fromEventId:a.id,toEventId:to.id,type,source:"MANUAL",anchorId:null,decision:"ACCEPTED",threadId:th.id});
export function networkFixture(){
 const previous=fixture().entries;
 const rejected=entry(19,"DM_RELATION",{...base,title:"Shared report rejected",rationale:"The same report does not independently corroborate a relationship.",recordPins:[a,b],pins:[pin],witnessPins:[{id:id(5),kind:"DM_FEATURE",title:"Shared relay domain",revision:5,eventId:a.id},{id:id(8),kind:"DM_FEATURE",title:"Shared relay domain",revision:6,eventId:b.id}],fromEventId:a.id,toEventId:b.id,type:"POSSIBLY_RELATED",source:"SHARED_MATERIAL",anchorId:id(6),decision:"REJECTED",threadId:null});
 const entries=[...previous,entry(9,"DM_EVENT",{...event,title:c.title,pins:[]}),entry(10,"DM_THREAD",{...base,title:th.title,question:"Which events could follow the initial event?",criteria:"Use only saved accepted relationships."}),entry(11,"DM_GROUP",{...base,title:gp.title,question:"Which events share a canonical relay?",criteria:"Include events with exact canonical relay reference."}),member(12,th,a,0),member(13,th,b,1),member(14,th,c,1),member(15,gp,a,0),member(16,gp,c,1,"EXCLUDED"),relation(17,b,"PRECEDES"),relation(18,c,"ENABLES"),rejected];
 const current=new Map(previous.filter(e=>e.kind==="MATERIAL").map(e=>[e.id,e.data.basis as Material]));
 const shared=projectSession(session,entries,current);
 const diamond=projectDiamond(session,entries,shared,new Map());
 const external={rows:[{project_id:session.project_id,session_id:id(90),event_id:id(91),event_title:"Other session relay event",event_revision:2,feature_id:id(92),feature_title:"Relay feature",feature_revision:4,corner:"INFRASTRUCTURE",canonical_type:"INDICATOR",canonical_record_id:pin.recordId,canonical_label:pin.label,assessment:"REPORTED"}],total:1,unavailable:false};
 return {session,entries,current,shared,diamond,external,data:projectNetwork(session,entries,shared,diamond,external)};
}
