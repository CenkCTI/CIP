import {test,expect} from "@playwright/test";
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test("Versioned historical model diagrams at "+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);await page.goto("/preview31-demo?method=intrusion-output");
  await expect(page.getByRole("heading",{name:"OPERATION NIGHT OWL · Intrusion Outputs"})).toBeVisible();
  for(const [i,name] of ["Diamond","Kill Chain","Pyramid of Pain"].entries()){
   await page.getByLabel("Output model").selectOption(String(i));
   const preview=page.getByRole("region",{name:"Frozen output preview"});
   await expect(preview.getByText(/Renderer v2/)).toBeVisible();
   await expect(preview.getByRole("img")).toBeVisible();
   await page.screenshot({path:info.outputPath(name.replaceAll(" ","-")+"-"+viewport.width+".png"),fullPage:true});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  }
 });
}
