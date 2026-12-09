import {test,expect} from "@playwright/test";
test("overview map, explicit edges, independent method and session filters",async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto("/preview31-demo?method=overview");
 const graph=page.getByLabel("Investigation analysis graph",{exact:true});
 await expect(graph.locator(".react-flow__node")).toHaveCount(13);
 const groups=page.getByRole("region",{name:"Analysis graph record groups"});
 await groups.getByRole("button",{name:"Unrelated training question",exact:true}).click();
 await expect(page.getByRole("region",{name:"Analysis map inspector"})).toContainText("No explicit edges in retrieved scope");
 await page.getByLabel("What do you need to do?").selectOption("ACH");await page.getByLabel("Choose any method").selectOption("ISC");
 await expect(page.getByRole("link",{name:/Open demo: Indicators/})).toHaveAttribute("href","/preview31-demo?method=isc");
 await page.getByRole("button",{name:"Load bounded large graph"}).click();
 await expect(graph.locator(".react-flow__node")).toHaveCount(48);
 await expect(page.getByText(/retrieved nodes omitted by graph bound/)).toBeVisible();
 await page.getByLabel("Session search").fill("source ownership");
 await expect(page.getByRole("link",{name:/Source ownership assumptions/})).toBeVisible();
});
test("mobile overview accessible groups and graph filtering",async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto("/preview31-demo?method=overview");
 await page.getByRole("button",{name:"Hide graph",exact:true}).click();
 await page.getByLabel("Graph record type").selectOption("HYPOTHESIS");
 await page.getByRole("button",{name:"Canonical hypotheses · 1",exact:true}).click();
 await page.getByRole("button",{name:"Credential guessing",exact:true}).click();
 await expect(page.getByRole("region",{name:"Analysis map inspector"})).toContainText("HYPOTHESIS");
 const widths=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));expect(widths.document).toBeLessThanOrEqual(widths.viewport+1);
});
