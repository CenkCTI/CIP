import {test,expect} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
const methods=[["SB","","Affinity Board","Affinity Map"],["KAC","?method=kac","Criticality × Assessment Matrix","Assumption Dependency Map"],["QIC","?method=qic","Information Quality Dashboard","Source Assertion Lineage Map"],["ISC","?method=isc","Observation Timeline","Trigger Dashboard"]] as const;
for(const width of [1366,1920,390])test("responsive SAT acceptance "+width,async({page},info)=>{
 await page.setViewportSize({width,height:width===390?844:width===1366?768:1080});
 const metrics:{method:string;viewport:number;readyMs:number;documentWidth:number;domNodes:number}[]=[];
 const errors:string[]=[],writes:string[]=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.method()==="POST"&&r.url().includes("/api/"))writes.push(r.url());});
 for(const [method,query,first,second] of methods){
  const start=Date.now();await page.goto("/preview31-demo"+query);
  const nav=page.getByRole("navigation",{name:"Analytical workspace modes"});await expect(nav).toBeVisible();
  const work=page.getByRole("region",{name:"Analytical workbench"});const firstButton=work.getByRole("button",{name:first,exact:true});
  await firstButton.focus();await page.keyboard.press("Enter");await expect(firstButton).toHaveAttribute("aria-pressed","true");
  const measure=await page.evaluate(()=>({documentWidth:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,domNodes:document.querySelectorAll("*").length}));
  expect(measure.documentWidth).toBeLessThanOrEqual(measure.viewport+1);
  metrics.push({method,viewport:width,readyMs:Date.now()-start,documentWidth:measure.documentWidth,domNodes:measure.domNodes});
  expect(measure.domNodes).toBeLessThan(5000);
  const dir=info.outputPath("screenshots");await mkdir(dir,{recursive:true});await page.screenshot({path:join(dir,method+"-"+width+".png"),fullPage:false});
  await work.getByRole("button",{name:second,exact:true}).click();
  await expect(work.getByRole("button",{name:second,exact:true})).toHaveAttribute("aria-pressed","true");
  const sizes=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));expect(sizes.document).toBeLessThanOrEqual(sizes.viewport+1);
  await nav.getByRole("button",{name:"Expand workspace"}).click();await expect(nav.getByRole("button",{name:"Restore workspace"})).toBeVisible();await nav.getByRole("button",{name:"Restore workspace"}).click();
 }
 expect(errors).toEqual([]);expect(writes).toEqual([]);
 await writeFile(info.outputPath("responsive-metrics.json"),JSON.stringify(metrics,null,2));
});
test("all six frozen methods remain available in the synthetic history workbench",async({page},info)=>{
 await page.setViewportSize({width:1366,height:768});await page.goto("/preview31-demo?method=history");
 for(const method of ["SB","KAC","QIC","ACH","ISC","JUDGMENT"]){
  await page.getByLabel("Demo analytical method").selectOption(method);const work=page.getByRole("region",{name:"Historical visual workbench"});
  await work.getByRole("button",{name:"Generate frozen preview"}).click();const preview=work.getByRole("region",{name:"Frozen output preview"});await expect(preview.getByRole("img")).toBeVisible();
  await work.getByLabel("I inspected the exact frozen content and authorize saving this immutable output.").check();await work.getByRole("button",{name:"Save frozen output"}).click();
  const frozen=page.getByRole("region",{name:"Frozen output content"});await expect(frozen.getByRole("img")).toBeVisible();const json=await frozen.getByRole("img").getAttribute("src");expect(json).toContain("data:image/svg+xml");
 }
 await expect(page.getByRole("heading",{name:"Synthetic frozen library · 6"})).toBeVisible();await page.screenshot({path:info.outputPath("six-frozen-outputs.png")});
});
