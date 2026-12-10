import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Diamond board and comparison at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);
  await page.goto("/preview31-demo?method=diamond");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Diamond Model"})).toBeVisible();
  await expect(page.getByText("Unknown / no component recorded")).toHaveCount(3);
  await page.getByRole("button",{name:/Shared relay domain/}).click();
  const inspector=page.getByRole("region",{name:"Diamond evidence inspector"});
  await expect(inspector.getByText(/Pinned material revision 2/)).toHaveCount(2);
  await page.getByLabel("Compare selected event with").selectOption({label:"Unknown attacker event"});
  await expect(page.getByText("Shared canonical identity (1)")).toBeVisible();
  await page.screenshot({path:info.outputPath("diamond-"+viewport.width+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await page.getByLabel("Search events").fill("not a real event");
  await expect(page.getByText(/No matching events/)).toBeVisible();
 });
}
