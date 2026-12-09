import {test,expect} from "@playwright/test";

test("desktop ACH demo: four states, keyboard, edit, exclusions and five outputs",async({page})=>{
 const writes:string[]=[];
 page.on("request",r=>{if(r.method()==="POST"&&r.url().includes("/api/"))writes.push(r.url());});
 await page.setViewportSize({width:1440,height:1000});
 await page.goto("/preview31-demo?method=ach");
 const matrix=page.getByRole("region",{name:"ACH visual comparison matrix"});
 await expect(matrix.getByRole("cell")).toHaveCount(18);
 const first=matrix.getByRole("button",{name:/^147 failed logons for svc_backup vs Credential guessing ·/});
 await first.click();
 const inspector=page.getByRole("region",{name:"ACH cell inspector"});
 await expect(inspector).toContainText("Pinned proposition:");
 await expect(inspector).toContainText("Source reliability: B");
 await first.press("ArrowRight");
 await expect(matrix.getByRole("button",{name:/^147 failed logons for svc_backup vs Misconfigured backup job ·/})).toBeFocused();
 await expect(inspector).toContainText("Misconfigured backup job");
 await first.click();
 await inspector.getByLabel("Consistency").selectOption("NEUTRAL");
 await inspector.getByLabel("Cell rationale").fill("Synthetic browser verification of an explicit neutral assessment.");
 await inspector.getByRole("button",{name:"Save local consistency assessment"}).click();
 await expect(first).toHaveAccessibleName(/NEUTRAL/);
 await expect(matrix.getByRole("button",{name:/Post-login process.*vs Credential guessing.*missing/})).toBeVisible();
 await expect(matrix.getByRole("button",{name:/Post-login process.*vs Credential rotation.*saved/})).toBeVisible();
 await page.getByRole("button",{name:"Sensitivity Comparison",exact:true}).click();
 await page.getByRole("checkbox",{name:"Backup scheduler records show a matching job window"}).check();
 await expect(page.getByText("1 excluded · 5 included · 6 full observations")).toBeVisible();
 await expect(page.getByText("Credential guessing · Δ I -1 · Δ High diagnosticity I -1")).toBeVisible();
 await page.getByRole("button",{name:"Reset sensitivity exclusions"}).click();
 await expect(page.getByText("0 excluded · 6 included · 6 full observations")).toBeVisible();
 await page.goto("/preview31-demo?method=ach&workspace=output");
 for(const name of ["ACH Evidence Matrix","Hypothesis Comparison Profile","Diagnosticity Summary","Sensitivity Comparison","Unresolved Contradictions and Assessment Gaps Summary"]){
  await page.getByRole("button",{name,exact:true}).click();
  await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
 }
 expect(writes).toEqual([]);
});

test("mobile ACH 8 by 40: local scrolling, sticky headers, keyboard last cell",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/preview31-demo?method=ach");
 await page.getByRole("button",{name:"Load 8 × 40 matrix"}).click();
 const matrix=page.getByRole("region",{name:"ACH visual comparison matrix"});
 await expect(matrix.getByRole("cell")).toHaveCount(320);
 const before=await matrix.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight}));
 expect(before.scrollWidth).toBeGreaterThan(before.width);
 expect(before.scrollHeight).toBeGreaterThan(before.height);
 await matrix.evaluate(el=>{el.scrollLeft=500;el.scrollTop=250;});
 const sticky=await matrix.evaluate(el=>{
  const head=el.querySelector("thead")!,label=el.querySelector("tbody th")!;
  return {x:el.scrollLeft,y:el.scrollTop,head:getComputedStyle(head).position,label:getComputedStyle(label).position,pageWidth:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth};
 });
 expect(sticky.x).toBeGreaterThan(0);expect(sticky.y).toBeGreaterThan(0);
 expect(sticky.head).toBe("sticky");expect(sticky.label).toBe("sticky");
 expect(sticky.pageWidth).toBeLessThanOrEqual(sticky.viewport+1);
 const firstRow=matrix.getByRole("row").nth(1);
 await firstRow.getByRole("cell").first().getByRole("button").click();
 await firstRow.getByRole("cell").first().getByRole("button").press("End");
 await expect(firstRow.getByRole("cell").last().getByRole("button")).toBeFocused();
 await expect(page.getByRole("region",{name:"ACH cell inspector"})).toContainText("Synthetic alternative 8");
});
