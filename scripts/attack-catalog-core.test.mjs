// Synthetic fixture only; never used as production taxonomy.
// @vitest-environment node
import { test } from "vitest";
import { buildEnterpriseCatalog, lookupTechnique, searchTechniques } from "./attack-catalog-core.mjs";

function runCatalogChecks(buildEnterpriseCatalog, lookupTechnique, searchTechniques) {
  const assert = (v,m)=>{if(!v)throw new Error(m);};
  const domain=["enterprise-attack"];
  const sid=(type,n)=>`${type}--00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
  const obj=(type,n,extra)=>({type,id:sid(type,n),spec_version:"2.1",x_mitre_domains:domain,...extra});
  const reference=(id,kind)=>[{source_name:"mitre-attack",external_id:id,url:`https://attack.mitre.org/${kind}/${id.replace(".","/")}/`}];
  const tactic=(n,attackId,short)=>obj("x-mitre-tactic",n,{name:`Synthetic ${short}`,x_mitre_shortname:short,external_references:reference(attackId,"tactics")});
  const technique=(n,attackId,extra={})=>obj("attack-pattern",n,{name:`Synthetic ${attackId}`,external_references:reference(attackId,"techniques"),kill_chain_phases:[{kill_chain_name:"mitre-attack",phase_name:"fixture-a"},{kill_chain_name:"mitre-attack",phase_name:"fixture-b"}],x_mitre_platforms:["Linux","Windows"],x_mitre_is_subtechnique:attackId.includes("."),...extra});
  const fixture={type:"bundle",objects:[obj("x-mitre-matrix",1,{tactic_refs:[sid("x-mitre-tactic",2),sid("x-mitre-tactic",3)]}),tactic(2,"TA9998","fixture-a"),tactic(3,"TA9999","fixture-b"),technique(4,"T9998"),technique(5,"T9998.001"),technique(6,"T9997",{revoked:true}),technique(7,"T9996",{x_mitre_deprecated:true}),obj("relationship",8,{relationship_type:"subtechnique-of",source_ref:sid("attack-pattern",5),target_ref:sid("attack-pattern",4)})]};
  const tests=[];
  const check=(name,fn)=>{fn();tests.push(name);};
  const rejects=(fn)=>{let rejected=false;try{fn();}catch{rejected=true;}assert(rejected,"expected rejection");};
  const c=buildEnterpriseCatalog(fixture);
  check("multi-tactic membership",()=>assert(lookupTechnique(c," t9998 ").technique.tacticIds.length===2,"membership"));
  check("explicit parent relationship",()=>assert(lookupTechnique(c,"T9998.001").technique.parentAttackId==="T9998","parent"));
  check("unknown syntactically valid ID",()=>assert(lookupTechnique(c,"T9995").status==="UNKNOWN_ID","unknown"));
  check("invalid ID",()=>assert(lookupTechnique(c,"invalid").status==="INVALID_ID","invalid"));
  check("revoked and deprecated",()=>assert(lookupTechnique(c,"T9997").status==="REVOKED"&&lookupTechnique(c,"T9996").status==="DEPRECATED","historical"));
  check("catalog unavailable",()=>assert(lookupTechnique(null,"T9998").status==="CATALOG_UNAVAILABLE"&&searchTechniques(null).total===null,"unavailable"));
  check("deterministic order",()=>assert(JSON.stringify(c)===JSON.stringify(buildEnterpriseCatalog({...fixture,objects:[...fixture.objects].reverse()})),"order"));
  check("parent name and tactic filtering",()=>assert(searchTechniques(c,{query:"Synthetic T9998",tacticId:"TA9998",platform:"Linux"}).total===2,"search"));
  check("historical filter and paging",()=>assert(searchTechniques(c,{status:"historical",limit:1,offset:1}).total===2&&searchTechniques(c,{status:"historical",limit:1,offset:1}).items.length===1,"paging"));
  check("reject duplicate STIX IDs",()=>rejects(()=>buildEnterpriseCatalog({...fixture,objects:[...fixture.objects,fixture.objects[0]]})));
  check("reject missing active parent",()=>rejects(()=>buildEnterpriseCatalog({...fixture,objects:fixture.objects.filter(o=>o.type!=="relationship")})));
  check("reject unknown tactic",()=>rejects(()=>buildEnterpriseCatalog({...fixture,objects:fixture.objects.map(o=>o.id===sid("attack-pattern",4)?{...o,kill_chain_phases:[{kill_chain_name:"mitre-attack",phase_name:"unknown"}]}:o)})));
  check("reject oversized search limit",()=>rejects(()=>searchTechniques(c,{limit:101})));
  return tests;
}

test("Enterprise catalog fixture checks", () => { runCatalogChecks(buildEnterpriseCatalog, lookupTechnique, searchTechniques); });
