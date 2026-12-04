import {demoId,initialDemo} from "./preview-demo";
import {initialKacDemo} from "./kac-demo";
import {qicDemoFixture} from "./qic-demo";
import {initialAchDemo} from "./ach-demo";
import {initialIscDemo} from "./isc-demo";
import {projectJudgmentDemo,judgmentDemoVersions} from "./judgment-demo";
import {historyBundleSchema,type HistoryBundle} from "./history-model";
import type {AnalysisEntry,AnalysisSession} from "../schema";
const at="2026-12-04T10:00:00.000Z";
const bundle=(session:AnalysisSession,entries:AnalysisEntry[],next=false):HistoryBundle=>historyBundleSchema.parse({schemaVersion:1,kind:"SESSION",revision:session.revision,savedAt:session.updated_at,token:(next?"b":"a").repeat(64),session,entries:entries.map(e=>({...e,project_id:session.project_id}))});
export const historyDemoMethods=["SB","KAC","QIC","ACH","ISC","JUDGMENT"] as const;
export type HistoryDemoMethod=typeof historyDemoMethods[number];
export function historyDemoPair(method:HistoryDemoMethod):[HistoryBundle,HistoryBundle]{
 if(method==="JUDGMENT"){
  const make=(i:number)=>{const j=judgmentDemoVersions[i],p=projectJudgmentDemo(j.id);if(p.status!=="ready")throw Error("Demo judgment unavailable");return historyBundleSchema.parse({schemaVersion:1,kind:"JUDGMENT",revision:j.revision,savedAt:j.saved_at,token:(i===2?"b":"a").repeat(64),judgment:j,basis:p.basis.map(b=>({id:b.id,project_id:j.project_id,judgment_id:j.judgment_id,version_id:j.id,role:b.role,record_id:b.recordId,binding:b.pinned}))});};
  return [make(1),make(2)];
 }
 const s=method==="SB"?initialDemo():method==="KAC"?initialKacDemo():method==="QIC"?qicDemoFixture():method==="ACH"?initialAchDemo():initialIscDemo();
 const target=method==="SB"?"IDEA":method==="KAC"?"ASSUMPTION":method==="QIC"?"QIC_DIMENSION":method==="ACH"?"ACH_EVIDENCE":"SIGNPOST";
 const e=s.entries.find(x=>x.kind===target)!;
 const revision=s.session.revision+1;
 const next=s.entries.map(x=>x.id===e.id?{...x,revision,updated_at:at,data:{...x.data,...(method==="SB"?{statement:"Updated synthetic explanation after new collection."}:method==="KAC"?{status:"INVALIDATED",rationale:"Synthetic dependency no longer supports this assumption."}:method==="QIC"?{rationale:"New synthetic review records a collection limitation."}:method==="ACH"?{statement:"Updated synthetic evidence observation."}:{description:"Updated synthetic monitoring definition."})}}:x);
 if(method==="SB"){const a=next.find(x=>x.kind==="IDEA"&&x.id!==e.id);if(a){const i=next.indexOf(a);next[i]={...a,archived:true,revision,updated_at:at};}}
 return [bundle(s.session,s.entries),bundle({...s.session,revision,title:s.session.title+" · revised",updated_at:at},next,true)];
}
export const demoFrozenId=(n:number)=>demoId(9900+n);
