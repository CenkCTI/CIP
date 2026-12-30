import {describe,it,expect} from "vitest";
import {networkFixture} from "@/lib/analysis/structured/visual/diamond-network-demo";
import {pivotResults,threadGraph,projectNetwork,type NetworkReady} from "@/lib/analysis/structured/visual/diamond-network-projection";
import {diamondNetworkSchemas,storedNetworkRelation} from "@/lib/analysis/structured/diamond-network";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {projectDiamond} from "@/lib/analysis/structured/visual/diamond-projection";
import {historicalSource,historyBundleSchema} from "@/lib/analysis/structured/visual/history-model";
import {id} from "@/lib/analysis/structured/visual/diamond-demo";
const ready=()=>{const {data}=networkFixture();if(data.status!=="ready")throw Error("fixture unavailable");return data;};
describe("PREVIEW-3.3C network semantics",()=>{
 it("separates exact saved identity, accepted links and rejected candidate, including other authorized session",()=>{
  const data=ready(),p=pivotResults(data,id(3),id(6))!;
  expect(p.exact.map(m=>m.event.id)).toEqual([id(4)]);
  expect(p.external.map(m=>m.event_id)).toEqual([id(91)]);
  expect(p.recorded).toHaveLength(2);expect(p.reviewed.map(m=>m.data.decision)).toEqual(["REJECTED"]);
  expect(p.candidates).toHaveLength(0);
  expect(data.events.every(e=>e.canonical.every(c=>c.corner!=="ADVERSARY"))).toBe(true);
 });
 it("shows a new weak candidate without persisting or accepting it",()=>{
  const d=ready();d.relations=d.relations.filter(r=>r.data.decision!=="REJECTED");
  const p=pivotResults(d,id(3),id(6))!;
  expect(p.candidates).toHaveLength(1);expect(p.candidates[0].anchorId).toBe(id(6));expect(p.recorded).toHaveLength(2);
 });
 it("keeps two accepted branches and excludes group exclusion from thread membership",()=>{
  const d=ready(),g=threadGraph(d,id(10));
  expect(g.nodes).toHaveLength(3);expect(g.edges.map(r=>r.data.toEventId)).toEqual([id(4),id(9)]);
  expect(d.memberships.filter(m=>m.data.containerId===id(11)&&m.data.state==="EXCLUDED")).toHaveLength(1);
 });
 it("bounds graph nodes and edges, preserves focus and discloses omissions",()=>{
  const d=ready(),template=d.memberships[0],edge=d.relations[0];
  const events=Array.from({length:60},(_,i)=>({id:id(100+i),title:"Event "+i,revision:1,canonical:[],supporting:[]}));
  const memberships=events.map((e,i)=>({...template,id:id(200+i),data:{...template.data,containerId:id(10),eventId:e.id,state:"INCLUDED" as const,order:i}}));
  const relations=events.slice(0,47).flatMap((a,i)=>events.slice(i+1,48).map((b,j)=>({...edge,id:id(1000+i*60+j),data:{...edge.data,threadId:id(10),decision:"ACCEPTED" as const,type:"PRECEDES" as const,fromEventId:a.id,toEventId:b.id}})));
  const g=threadGraph({...d,events,memberships,relations} as NetworkReady,id(10),id(159));
  expect(g.nodes).toHaveLength(48);expect(g.nodes.some(n=>n.id===id(159))).toBe(true);expect(g.edges.length).toBeLessThanOrEqual(120);expect(g.omittedNodes).toBe(12);expect(g.omittedEdges).toBeGreaterThan(0);
  const ids=new Set(g.nodes.map(n=>n.id));expect(g.edges.every(r=>ids.has(r.data.fromEventId)&&ids.has(r.data.toEventId))).toBe(true);
 });
 it("rejects foreign inventory, invalid decision, fake pin fields and unsupported thread state",()=>{
  const f=networkFixture(),bad=projectNetwork(f.session,f.entries,f.shared,f.diamond,{...f.external,rows:[{...f.external.rows[0],project_id:id(999)}]});
  expect(bad.status==="ready"&&bad.external.unavailable&&bad.external.rows.length===0).toBe(true);
  const {recordPins,pins,witnessPins,...input}=ready().relations[0].data;
  expect(diamondNetworkSchemas.DM_RELATION.safeParse({...input,decision:"ACCEPTED",confidence:null}).success).toBe(false);
  expect(diamondNetworkSchemas.DM_RELATION.safeParse({...input,toEventId:input.fromEventId}).success).toBe(false);
  expect(diamondNetworkSchemas.DM_RELATION.safeParse({...input,decision:"REJECTED",threadId:id(10)}).success).toBe(false);
  expect(diamondNetworkSchemas.DM_RELATION.safeParse({...input,pins,recordPins,witnessPins}).success).toBe(false);
  const rejected=ready().relations.find(r=>r.data.decision==="REJECTED")!;
  expect(storedNetworkRelation.safeParse({...rejected.data,witnessPins:[]}).success).toBe(false);
 });
 it("marks changed witness revisions for review and historical output retains pinned evidence",()=>{
  const f=networkFixture(),changed=f.entries.map(e=>e.id===id(5)?{...e,revision:21}:e);
  const shared=projectSession(f.session,changed,f.current),diamond=projectDiamond(f.session,changed,shared,new Map()),p=projectNetwork(f.session,changed,shared,diamond,f.external);
  if(p.status!=="ready")throw Error("projection unavailable");
  expect(p.relations.find(r=>r.id===id(19))?.review).toBe("REQUIRED");
  const bundle=historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:f.session.revision,savedAt:f.session.updated_at,token:"a".repeat(64),session:f.session,entries:changed.map(e=>({...e,project_id:f.session.project_id}))});
  const row=historicalSource(bundle)?.candidates.find(c=>c.id==="records")?.rows.find(r=>r.key===id(19));
  expect(row?.dependencies).toContainEqual({label:"Pinned witness revision",value:"5"});
 });
});
