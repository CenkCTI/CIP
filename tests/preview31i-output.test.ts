import {describe,it,expect} from "vitest";
import {outputFixtures} from "@/lib/analysis/structured/visual/output-demo-fixtures";
import {analyticalOutputSchema,buildOutput,selectOutputRows,appearances,type OutputSettings} from "@/lib/analysis/structured/visual/output-model";
import {renderSvg,renderHtml,renderJson,MAX_EXPORT_HEIGHT,MAX_EXPORT_WIDTH} from "@/lib/analysis/structured/visual/output-render";
const stamp="2026-12-04T15:00:00.000Z",id="00000000-0000-4000-8000-123456789012";
const settings:OutputSettings={title:"",appearance:"LIGHT",caption:"",query:"",group:"",reviewOnly:false,excluded:new Set(),exclusionRationale:"",section:1};
describe("3.1I portable analytical outputs",()=>{
 it("produces validated real vector and structured outputs from every canonical demo method",()=>{
  const sources=outputFixtures();expect(sources.map(s=>s?.method)).toEqual(["SB","KAC","QIC","ACH","ISC","JUDGMENT"]);
  for(const s of sources){if(!s)throw Error("fixture projection unavailable");const c=s.candidates[0];const o=buildOutput(s,c,settings,stamp,id),graphic=renderSvg(o);
   expect(graphic.svg).toContain("<svg");expect(graphic.width).toBe(MAX_EXPORT_WIDTH);expect(graphic.height).toBeLessThanOrEqual(MAX_EXPORT_HEIGHT);expect(graphic.svg).toContain("Revision "+s.revision);expect(graphic.svg).toContain("Legend");expect(graphic.svg).toContain("Excluded references and reasons");
   expect(analyticalOutputSchema.parse(JSON.parse(renderJson(o)))).toEqual(o);expect(renderHtml(o)).toContain("<h2>Selected analytical records</h2>");expect(o.rows.length+o.excluded.length).toBe(c.rows.length);
  }
 });
 it("escapes markup, removes private URLs and UUIDs, uses no active SVG/HTML content",()=>{
  const s=outputFixtures()[0]!,c=s.candidates[0],x={...settings,title:'<script>alert("x")</script>',caption:'<img onerror=alert(1)> https://private.example/storage/v1/object/secret abc 00000000-0000-4000-8000-000000000001 password=verysecret'};
  const o=buildOutput(s,c,x,stamp,id),svg=renderSvg(o).svg,html=renderHtml(o),json=renderJson(o);
  expect(svg).toContain("&lt;script&gt;");expect(html).toContain("&lt;img");expect(svg).not.toMatch(/<script|<foreignObject|<image|<a\s|<[^>]+\sonerror\s*=/i);
  expect(html).not.toMatch(/<script|<img|<iframe/i);expect(json).not.toContain("private.example");expect(json).not.toContain("verysecret");expect(json).not.toContain("00000000-0000-4000-8000-000000000001");
 });
 it("keeps all population references with explicit exclusions and rejects missing rationale",()=>{
  const s=outputFixtures()[0]!,c=s.candidates[0],first=c.rows[0],excluded=new Set([first.key]);
  expect(()=>buildOutput(s,c,{...settings,excluded},stamp,id)).toThrow("Explain");
  const x={...settings,excluded,exclusionRationale:"Exclude duplicate observation for this report.",sectionSize:1 as const};
  const o=buildOutput(s,c,x,stamp,id);expect(o.excluded).toContainEqual({ref:"R0001",reason:"ANALYST"});expect(o.rows).toHaveLength(1);
  expect(o.excluded.some(r=>r.reason==="OTHER_SECTION")).toBe(true);expect(selectOutputRows(c,x).sections).toBe(c.rows.length-1);
 });
 it("all themes preserve semantic payload and output is bounded",()=>{
  const s=outputFixtures()[3]!,c=s.candidates[0],outputs=appearances.map(appearance=>buildOutput(s,c,{...settings,appearance},stamp,id));
  expect(outputs.map(o=>o.rows)).toEqual([outputs[0].rows,outputs[0].rows,outputs[0].rows]);
  expect(new Set(outputs.map(o=>renderSvg(o).svg)).size).toBe(3);
  const c2={...c,rows:[{...c.rows[0],fields:Array.from({length:40},(_,i)=>({label:"Long field "+i,value:"x".repeat(8000)}))}]},s2={...s,candidates:[c2]};
  expect(()=>renderSvg(buildOutput(s2,c2,settings,stamp,id))).toThrow(/safe visual size/);
 });
 it("exports actual matrix states and explicit judgment roles, not computed confidence",()=>{
  const sources=outputFixtures(),a=sources[3]!,j=sources[5]!;
  const matrix=buildOutput(a,a.candidates[0],settings,stamp,id);expect(matrix.rows.every(r=>r.matrix?.length===3)).toBe(true);
  const map=buildOutput(j,j.candidates[0],settings,stamp,id);expect(map.rows.every(r=>r.relation?.role)).toBe(true);expect(renderSvg(map).svg).toContain("<path");
 });
});
