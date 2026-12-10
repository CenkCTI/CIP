import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Pyramid target, coverage and priority at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);
  await page.goto("/preview31-demo?method=pyramid");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Pyramid of Pain"})).toBeVisible();
  await page.getByRole("button",{name:"Hash Values layer"}).click();
  await expect(page.getByRole("region",{name:"Detection inspector"}).getByText(/Saved TESTED · VERIFIED · current VERIFIED/)).toBeVisible();
  await page.getByRole("button",{name:"TTPs layer"}).click();
  await expect(page.getByRole("region",{name:"Detection inspector"}).getByText(/Saved PROPOSED · GAP · current GAP/)).toBeVisible();
  await expect(page.getByRole("region",{name:"Telemetry gap analysis"}).getByText(/Endpoint behavior logs are not available/)).toBeVisible();
  await page.screenshot({path:info.outputPath("pyramid-"+viewport.width+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 });
}
