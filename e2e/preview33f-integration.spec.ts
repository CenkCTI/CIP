import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Unified matrix at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);await page.goto("/preview31-demo?method=integration");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Unified Threat Analysis"})).toBeVisible();
  await page.getByRole("button",{name:"Exploitation × Hash Values"}).click();
  await expect(page.getByRole("region",{name:"Matrix cell inspector"}).getByText(/VERIFIED · link CURRENT/)).toBeVisible();
  await page.getByRole("button",{name:"Exploitation × TTPs"}).click();
  await expect(page.getByRole("region",{name:"Matrix cell inspector"}).getByText(/GAP · link CURRENT/)).toBeVisible();
  await page.screenshot({path:info.outputPath("integration-"+viewport.width+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 });
}
