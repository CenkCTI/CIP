// Browser acceptance against real report components with synthetic HTTP/action responses.
// No Supabase credentials or production endpoints are used.
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const mockActions = `
export const createReportVersion=async()=>({}), updateProductMetadata=async()=>({}),
addReportReference=async()=>({}), unlinkReportReference=async()=>({}),
publishReportVersion=async()=>({}), readReportBasis=async()=>({ok:true,basis:{draft:globalThis.fixtureRevision??4,generation:0,versionNumber:0}}),
createCheckedReportVersion=async(x)=>{globalThis.fixtureVersion=x;globalThis.calls=(globalThis.calls??0)+1;return {ok:true,versionId:"v-returned",versionNumber:1}}, readQuality=async()=>({ok:true,quality:{fingerprint:"a".repeat(64),status:"SAVED",findings:[{id:"confidence",severity:"REVIEW",category:"Assessment",message:"Review confidence"}],review:null}}),
recordQuality=async(x)=>({ok:true,quality:{fingerprint:x.fingerprint,status:"SAVED",findings:[{id:"confidence",severity:"REVIEW",category:"Assessment",message:"Review confidence"}],review:{decision:x.decision,rationale:x.reason,fingerprint:x.fingerprint}}}),
publishQuality=async()=>({ok:true});
`;
const bundle = await build({
  entryPoints: ["tests/fixtures/preview5-browser.tsx"], bundle: true, write: false, outfile: "preview5.js",
  jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "fixture-actions", setup(b) {
    b.onResolve({ filter: /^next\/(link|navigation)$|(?:version|quality|provenance)-actions$/ }, a => ({ path: a.path, namespace: "fixture" }));
    b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({
      contents: a.path === "next/link" ? 'export default "a";' :
        a.path === "next/navigation" ? 'export const useRouter=()=>({refresh(){},push(){}});' : mockActions,
      loader: "js",
    }));
  }}],
});
const css = await readFile("src/components/reports/production-workspace.css");
const server = createServer((req,res) => {
  if(req.url === "/bundle.js"){res.setHeader("content-type","text/javascript");res.end(bundle.outputFiles[0].contents);}
  else if(req.url === "/style.css"){res.setHeader("content-type","text/css");res.end(css);}
  else {res.setHeader("content-type","text/html");res.end('<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/style.css"><div id="app"></div><script src="/bundle.js"></script>');}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser = await chromium.launch({ executablePath: process.env.PREVIEW5_CHROMIUM || undefined, args:["--no-sandbox"] });
try {
  const page=await browser.newPage({viewport:{width:1370,height:850}});
  page.setDefaultTimeout(7000);
  const errors=[], writes=[], downloads=[];page.on("pageerror",e=>errors.push(e.message));
  let revision=4, conflict=false;
  const entries=[
    {id:"h",kind:"ACH_HYPOTHESIS",revision:1,data:{title:"Hypothesis A",hypothesisVersion:"v1"}},
    ...Array.from({length:6},(_,i)=>({id:"e"+i,kind:"ACH_EVIDENCE",revision:1,data:{statement:"Evidence "+i,diagnosticity:"LOW"}})),
    {id:"c",kind:"ACH_CELL",revision:1,data:{memberId:"h",hypothesisVersion:"v1",evidenceId:"e0",evidenceRevision:1,state:"CONSISTENT"}},
  ];
  await page.route("**/api/projects/**",async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.pathname.includes("/export/")&&!url.searchParams.has("preview")){
      downloads.push(url);
      if(downloads.length===1)return route.fulfill({status:500,json:{error:"Synthetic failure"}});
      return route.fulfill({body:"synthetic file",headers:{"content-disposition":'attachment; filename="fixture.pdf"'}});
    }
    if(url.pathname.includes("/export/")) return route.fulfill({json:{digest:"fixture-digest",model:{
      title:"Synthetic export",type:"CTI",status:"DRAFT",metadata:{Language:"TR",TLP:"TLP:GREEN"},
      content:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Türkçe örnek"}]}]},figures:[],references:[],warnings:[]
    }}});
    if(req.method()==="POST" || req.method()==="PATCH"){
      if(conflict && req.method()==="PATCH") return route.fulfill({status:409,json:{code:"EDIT_CONFLICT"}});
      const body=req.postDataJSON();writes.push(body);
      if(req.method()==="PATCH" || body.document) revision++;
      await page.evaluate(n=>globalThis.fixtureRevision=n,revision);
      return route.fulfill({json:{ok:true,draft:revision,revision,savedAt:new Date().toISOString()}});
    }
    if(url.pathname.endsWith("/draft"))return route.fulfill({json:{revision}});
    if(url.searchParams.has("matrix"))return route.fulfill({json:entries});
    if(url.searchParams.has("state"))return route.fulfill({json:{revision:0,generation:0,versionNumber:0,pins:{},metadata:{},figures:[],irs:[],sources:[],sessions:[]}});
    const kind=url.searchParams.get("kind");
    const title=kind==="INDICATOR"?"example.test":kind==="SESSION"?"ACH session":kind==="JUDGMENT"?"Judgment A":"Reference title";
    return route.fulfill({json:{more:false,items:[{kind,id:"00000000-0000-4000-8000-000000000004",token:"test",title,details:{revision:2,confidence:"LOW",status:"REVIEWED",publisher:"Synthetic publisher",statement:"Synthetic assumption",criticality:"HIGH",rationale:"Synthetic rationale"},summary:"Synthetic assessment"}]}});
  });
  await page.goto("http://127.0.0.1:"+server.address().port);
  const btn=name=>page.getByRole("button",{name,exact:true}).first().click();
  const dialog=page.locator("dialog");
  const kind=async k=>{await page.getByRole("combobox",{name:"Material",exact:true}).selectOption(k);};
  const pick=async title=>{await dialog.getByText(title,{exact:true}).first().click();};
  const close=async()=>{await dialog.waitFor({state:"detached"});};
  await page.locator(".ProseMirror").waitFor();
  await btn("Production tools");await kind("JUDGMENT");await pick("Judgment A");
  await page.getByLabel("Action",{exact:true}).selectOption("Insert and link");await btn("Insert and link");await close();
  assert.ok(writes.some(x=>x.selection?.some(y=>y.kind==="JUDGMENT")));
  await btn("Production tools");await kind("INDICATOR");await pick("example.test");
  await page.getByLabel("Action",{exact:true}).selectOption("Insert and link");await btn("Insert and link");await close();
  assert.ok((await page.locator(".ProseMirror").innerText()).includes("example[.]test"));
  await btn("Production tools");await kind("SOURCE");await pick("Reference title");
  await dialog.locator("summary").filter({hasText:"Citation manager"}).click();await btn("Cite selection");await close();
  await btn("Production tools");await dialog.locator("summary").filter({hasText:"Visual reporting"}).click();
  await btn("Add stage");await page.getByLabel("name",{exact:true}).fill("Notification");
  for(const field of ["caption","alt","source"])await page.getByLabel(field,{exact:true}).last().fill("Synthetic "+field);
  await btn("Insert visual");await close();
  await btn("Production tools");await kind("SESSION");await pick("ACH session");
  await dialog.locator("summary").filter({hasText:"Visual reporting"}).click();
  await page.getByLabel("Visual type").selectOption("ACH");await btn("Load complete ACH session");
  await dialog.getByLabel("Exclude for sensitivity · Evidence 5").waitFor();
  await btn("Insert visual");await close();
  assert.ok(JSON.stringify(writes.at(-1).document).includes("Evidence 5"));
  await btn("Production tools");await kind("ASSUMPTION");await pick("Reference title");
  await dialog.locator("summary").filter({hasText:"Visual reporting"}).click();
  await page.getByLabel("Visual type").selectOption("ASSUMPTION");await btn("Insert visual");await close();
  assert.ok(JSON.stringify(writes.at(-1).document).includes("Synthetic assumption"));
  await btn("Production tools");await dialog.locator("summary").filter({hasText:"Visual reporting"}).click();
  await page.getByLabel("Visual type").selectOption("PNG");
  await page.getByLabel("Upload or paste an RGB/RGBA PNG").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEUlEQVR4nGNgmFH6Hy8eGQoANbWDAWFiBwcAAAAASUVORK5CYII=","base64")});
  for(const field of ["caption","alt","source"])await page.getByLabel(field,{exact:true}).last().fill("PNG "+field);
  await page.getByLabel("Include image in exports").check();await btn("Insert visual");await close();
  assert.ok(writes.at(-1).figures?.[0]?.include);
  await btn("Export");
  await page.getByRole("button",{name:"Create version & download PDF"}).dblclick();

  await page.getByText("Synthetic failure").waitFor();
  await btn("Retry download");
  await page.getByText("Download started.").waitFor();
  assert.equal(await page.evaluate(()=>globalThis.calls),1);
  assert.equal(downloads.length,2);
  assert.ok(downloads.every(u=>u.searchParams.get("versionId")==="v-returned"));
  assert.equal(await page.evaluate(()=>globalThis.fixtureVersion.draft),revision);
  await btn("Review");
  await btn("Run checks");await page.getByLabel("Review confidence").check();
  await page.getByLabel("Review rationale").fill("Synthetic review");await btn("Approve version");
  await page.getByText("Review recorded.").waitFor();page.once("dialog",d=>d.accept());
  await btn("Publish reviewed version");await page.getByText("Published.",{exact:true}).waitFor();
  await btn("Export");await page.getByText("Advanced options",{exact:true}).click();
  await page.getByLabel("Profile").selectOption("external");
  await page.getByLabel("File format").selectOption("docx");
  await btn("Download current draft");await page.getByText("Türkçe örnek").waitFor();
  assert.equal(await page.getByRole("button",{name:"Download reviewed file"}).isEnabled(),false);
  await page.getByLabel("I reviewed the current text for sensitive information.").check();
  await btn("Download reviewed file");await page.getByText("Download started.").waitFor();
  assert.equal(downloads.at(-1).searchParams.get("reviewed"),"fixture-digest");
  assert.ok(downloads.at(-1).pathname.endsWith("/docx"));
  assert.equal(downloads.at(-1).searchParams.get("revision"),String(revision));
  await page.setViewportSize({width:375,height:720});await btn("Production tools");
  assert.ok(await dialog.isVisible());await btn("Close");
  conflict=true;await page.locator(".ProseMirror p").first().click();await page.keyboard.type("Conflict");
  await page.getByText("Changed elsewhere · Reload").waitFor();
  await btn("Export");
  await btn("Download current draft");
  await page.getByText("Save failed. Resolve the draft conflict before exporting.").waitFor();
  assert.equal(downloads.length,3);
  assert.equal(await page.evaluate(()=>globalThis.calls),1);
  assert.deepEqual(errors,[]);
  console.log("PASS synthetic browser editor, checked version, judgment, IOC, citations, ACH, SAT, PNG, export preview, review, autosave conflict and mobile");
} finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
