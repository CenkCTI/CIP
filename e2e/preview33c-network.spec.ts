import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Diamond pivot and activity network at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);
  await page.goto("/preview31-demo?method=diamond-network");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Diamond Network"})).toBeVisible();
  await page.getByLabel("Pivot starting event").selectOption({label:"Unknown attacker event"});
  await expect(page.getByRole("region",{name:"Exact matches"}).getByText(/Other session relay event/)).toBeVisible();
  await expect(page.getByRole("region",{name:"Saved candidate decisions"}).getByText(/Shared report rejected/)).toBeVisible();
  await expect(page.getByRole("region",{name:"Accepted thread branches"}).getByText(/Accepted .* branch · ACCEPTED/)).toHaveCount(2);
  await expect(page.getByText("EXCLUDED events (1)")).toBeVisible();
  await page.getByLabel("Graph focus").selectOption({label:"Alternative branch event"});
  await page.screenshot({path:info.outputPath("diamond-network-"+viewport.width+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 });
}
