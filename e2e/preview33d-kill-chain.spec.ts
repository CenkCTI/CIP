import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Kill Chain independent phases, matrix and timeline at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);
  await page.goto("/preview31-demo?method=kill-chain");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Cyber Kill Chain"})).toBeVisible();
  await page.getByRole("button",{name:/02 Weaponization UNKNOWN/}).click();
  await expect(page.getByRole("region",{name:"Phase inspector"}).getByText(/No saved phase assessment/)).toBeVisible();
  await page.getByRole("button",{name:/03 Delivery NOT OBSERVED/}).click();
  await expect(page.getByRole("region",{name:"Phase inspector"}).getByText(/Gateway telemetry for the one-hour/)).toBeVisible();
  await page.getByRole("button",{name:"Exploitation DETECT controls"}).click();
  await expect(page.getByRole("region",{name:"Phase inspector"}).getByText(/Test date 2026-12-02 · Result PASS/)).toBeVisible();
  await expect(page.getByText("Approximately early December · APPROXIMATE")).toBeVisible();
  await expect(page.getByRole("region",{name:"Phase matrix"}).getByText("UNKNOWN · unsaved",{exact:true})).toHaveCount(3);
  await page.screenshot({path:info.outputPath("kill-chain-"+viewport.width+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 });
}
