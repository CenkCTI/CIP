import {describe,it,expect} from "vitest";
import {overviewDemo,overviewFixture,overviewSessions} from "@/lib/analysis/structured/visual/overview-demo";
import {buildOverview,nodeKey,parseFocus,filterSessions,groupSessions,guidance} from "@/lib/analysis/structured/visual/overview-projection";
import {demoId} from "@/lib/analysis/structured/visual/preview-demo";
describe("3.1H investigation overview",()=>{
 it("uses explicit relationship roles and leaves unrelated records isolated",()=>{
  const g=overviewDemo().graph,isolated=nodeKey("SESSION",demoId(7106));
  expect(g.nodes.some(n=>n.id===isolated)).toBe(true);
  expect(g.edges.some(e=>e.from===isolated||e.to===isolated)).toBe(false);
  expect(g.edges.some(e=>e.from===nodeKey("SESSION",demoId(1))&&e.to===nodeKey("SESSION",demoId(7102))&&e.role==="INFORMS")).toBe(true);
  expect(g.edges.some(e=>e.role==="CONTAINS_LIMITATION_RECORD"&&e.context)).toBe(true);
  expect(g.edges.some(e=>e.role==="ACH_MEMBERSHIP"&&e.context)).toBe(true);
  expect(g.edges.some(e=>e.role==="FEEDBACK_TARGET")).toBe(true);
  expect(g.edges.some(e=>e.role==="COLLECTS_FOR_GAP")).toBe(true);
 });
 it("rejects foreign record and foreign or old judgment basis",()=>{
  const p=overviewFixture(),foreign=demoId(99999);p.sessions.push({...p.sessions[0],id:foreign,project_id:foreign});
  p.entries.push({...p.entries[0],id:demoId(99998),project_id:foreign,data:{sessionId:demoId(7106),type:"INFORMS"}});
  p.basis.push({...p.basis[0],version_id:foreign,record_id:demoId(7106)});
  const g=buildOverview(p);expect(g.nodes.some(n=>n.id.includes(foreign))).toBe(false);expect(g.edges.some(e=>e.to===nodeKey("SESSION",demoId(7106)))).toBe(false);
  expect(overviewFixture().sessions).toHaveLength(6);
 });
 it("bounds graph and includes a selected late focus; counts stay population-wide",()=>{
  const id=nodeKey("SESSION",demoId(8059)),d=overviewDemo(id,true);
  expect(d.graph.nodes).toHaveLength(48);expect(d.graph.edges.length).toBeLessThanOrEqual(120);expect(d.graph.omitted).toBeGreaterThan(0);
  expect(d.graph.nodes[0].id).toBe(id);expect(d.metrics.sessions.find(m=>m.label==="SB")?.count).toBe(62);
 });
 it("keeps method guidance deterministic, independent filters and zero counts",()=>{
  expect(guidance.map(g=>g[1])).toEqual(["SB","KAC","QIC","ACH","ISC","JUDGMENT"]);
  expect(groupSessions(filterSessions(overviewSessions,"","ACH","IN_PROGRESS",true))[0].rows).toHaveLength(1);
  expect(filterSessions(overviewSessions,"unrelated","","",true)).toHaveLength(0);
  expect(overviewDemo().metrics.judgments.find(m=>m.label==="ARCHIVED")?.count).toBe(0);
  expect(parseFocus("SESSION|bad")).toBeNull();expect(parseFocus(nodeKey("SESSION",demoId(1)))?.id).toBe(demoId(1));
 });
});
