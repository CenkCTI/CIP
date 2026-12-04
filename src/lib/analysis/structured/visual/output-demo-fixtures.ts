import {projectSession} from "./projection";
import {initialDemo,demoCurrent,demoOrigins,demoTargets} from "./preview-demo";
import {projectBrainstorm} from "./brainstorm-projection";
import {initialKacDemo,kacDemoWarnings,kacDemoCurrent,kacDemoExternal} from "./kac-demo";
import {projectKac} from "./kac-projection";
import {qicDemoFixture,qicDemoReadAt,qicDemoDrill} from "./qic-demo";
import {projectQic,qualitySelection} from "./qic-projection";
import {initialAchDemo,projectAchDemo} from "./ach-demo";
import {initialIscDemo,projectIscDemo} from "./isc-demo";
import {projectJudgmentDemo} from "./judgment-demo";
import {sessionOutputs,judgmentOutputs} from "./output-adapters";
export function outputFixtures(){
 const s=initialDemo(),sp=projectSession(s.session,s.entries,demoCurrent);
 const sb=projectBrainstorm(s.session,s.entries,demoTargets,sp.status==="unavailable"?[]:sp.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>({id:r.id,label:r.title,review:r.review})),demoOrigins);
 const k=initialKacDemo(),kw=kacDemoWarnings(k),kp=projectSession(k.session,k.entries,kacDemoCurrent,kw),kac=projectKac(k.session,k.entries,kp,kacDemoExternal(k),kacDemoCurrent,"2026-12-04",kw,false);
 const q=qicDemoFixture(),qp=projectSession(q.session,q.entries,q.current,new Set(q.entries.filter(e=>e.kind==="QIC_DIMENSION").map(e=>e.id))),sel=qualitySelection(null,null,null,null,null),qic=projectQic(q.session,q.entries,qp,q.snapshot,qicDemoReadAt,sel,qicDemoDrill(q,sel));
 const a=initialAchDemo(),ap=projectSession(a.session,a.entries,demoCurrent,new Set(a.warnings.filter(w=>w.review_required).map(w=>w.id))),ach=projectAchDemo(a);
 const i=initialIscDemo(),ip=projectSession(i.session,i.entries,demoCurrent,new Set(i.warnings.filter(w=>w.overdue||w.review_required).map(w=>w.id))),isc=projectIscDemo(i);
 return [sessionOutputs(sp,{brainstorm:sb}),sessionOutputs(kp,{kac}),sessionOutputs(qp,{qic}),sessionOutputs(ap,{ach}),sessionOutputs(ip,{isc}),judgmentOutputs(projectJudgmentDemo())];
}
