import {test,expect} from "@playwright/test";
import {readFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {createCanvas,loadImage} from "@napi-rs/canvas";
const methods=[["SB",""],["KAC","method=kac&"],["QIC","method=qic&"],["ACH","method=ach&"],["ISC","method=isc&"],["JUDGMENT","method=judgment&"]] as const;
for(const [method,query] of methods)test(method+" real SVG PNG JSON HTML downloads",async({page},info)=>{
 const writes:string[]=[];page.on("request",r=>{if(r.method()==="POST"&&r.url().includes("/api/"))writes.push(r.url());});
 await page.goto("/preview31-demo?"+query+"workspace=output");
 const studio=page.getByRole("region",{name:"Create Analytical Output"});
 await studio.getByLabel("Appearance").selectOption(method==="ACH"?"FOREST":method==="ISC"?"NIGHT":"LIGHT");
 await studio.getByLabel("Output title").fill("Synthetic "+method+" report");
 await studio.getByLabel("Analyst caption (optional)").fill("Fictional acceptance fixture. No live information.");
 await studio.getByRole("button",{name:"Generate output preview"}).click();
 const preview=studio.getByRole("region",{name:"Generated output preview"});
 await expect(preview.getByRole("img")).toBeVisible();
 await expect(preview.getByRole("button",{name:"Download SVG"})).toBeDisabled();
 await preview.getByRole("checkbox").check();
 const files:Record<string,Buffer>={};const dir=info.outputPath("exports");await mkdir(dir,{recursive:true});
 for(const ext of ["svg","png","json","html"]){const event=page.waitForEvent("download");await preview.getByRole("button",{name:"Download "+ext.toUpperCase()}).click();const d=await event;expect(d.suggestedFilename()).toMatch(new RegExp("\\."+ext+"$"));const path=join(dir,method+"."+ext);await d.saveAs(path);files[ext]=await readFile(path);expect(files[ext].length).toBeGreaterThan(100);}
 const json=JSON.parse(files.json.toString("utf8"));expect(json.source.method).toBe(method);expect(json.source.revision).toBeGreaterThan(0);expect(json.schemaVersion).toBe(1);expect(json.rows.length+json.excluded.length).toBe(json.population);
 const svg=files.svg.toString("utf8"),html=files.html.toString("utf8");
 expect(svg).toContain("Synthetic "+method+" report");expect(svg).toContain(json.outputId);expect(svg).not.toMatch(/<script|<foreignObject|<image|<a\s/i);expect(html).toContain(json.outputId);expect(html).toContain("<h2>Legend</h2>");expect(html).not.toMatch(/<script|<iframe/i);
 expect(files.png.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
 const width=files.png.readUInt32BE(16),height=files.png.readUInt32BE(20);expect(width).toBe(1440);expect(height).toBeGreaterThan(100);expect(height).toBeLessThanOrEqual(8192);expect(svg).toContain('height="'+height+'"');
 const image=await loadImage(files.png),canvas=createCanvas(width,height),ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,width,height).data;let changed=0;for(let p=0;p<pixels.length;p+=4)if(pixels[p]!==pixels[0]||pixels[p+1]!==pixels[1]||pixels[p+2]!==pixels[2])changed++;expect(changed).toBeGreaterThan(1000);
 expect(writes).toEqual([]);
 await studio.getByLabel("Output title").fill("Changed after preview");await expect(preview.getByRole("button",{name:"Download SVG"})).toHaveCount(0);
});
