import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {enterpriseRelease} from "./attack-catalog-release.mjs";
const bytes=readFileSync(process.argv[2]);
if(bytes.length!==enterpriseRelease.expectedBytes||createHash("sha256").update(bytes).digest("hex")!==enterpriseRelease.datasetSha256)throw Error("Unverified dataset");
const {objects}=JSON.parse(bytes.toString("utf8"));
const active=o=>o&&!o.revoked&&!o.x_mitre_deprecated;
const external=o=>o.external_references?.find(r=>r.source_name==="mitre-attack"&&r.external_id);
const techniques=new Map(objects.filter(o=>o.type==="attack-pattern"&&o.x_mitre_domains?.includes("enterprise-attack")).map(o=>[o.id,external(o)?.external_id]));
const refs=new Map(objects.filter(o=>active(o)&&["x-mitre-detection-strategy","course-of-action"].includes(o.type)).map(o=>[o.id,o]));
const links={};
const types=new Set();
for(const r of objects){
 if(r.type!=="relationship"||!active(r)||!["detects","mitigates"].includes(r.relationship_type))continue;
 const ref=refs.get(r.source_ref),id=techniques.get(r.target_ref);
 if(!ref||!id)continue;
 if((r.relationship_type==="detects"&&ref.type!=="x-mitre-detection-strategy")||(r.relationship_type==="mitigates"&&ref.type!=="course-of-action"))continue;
 const x=external(ref);
 if(!x||!/^https:\/\/attack\.mitre\.org\/(detectionstrategies|mitigations)\/[A-Z0-9]+\/?$/.test(x.url??""))continue;
 types.add(r.relationship_type);
 (links[id]??=[]).push([x.external_id,ref.name,x.url,r.relationship_type]);
}
if(!types.has("detects")||!types.has("mitigates"))throw Error("Verified dataset lacks expected defensive relations");
const result={release:enterpriseRelease.version,datasetSha256:enterpriseRelease.datasetSha256,links:Object.fromEntries(Object.entries(links).sort(([a],[b])=>a.localeCompare(b)).map(([id,rows])=>[id,[...new Map(rows.map(r=>[r[0],r])).values()].sort((a,b)=>a[0].localeCompare(b[0]))]))};
process.stdout.write(JSON.stringify(result)+"\n");
