import { z } from "zod";
export type MatrixTactic={attackId:string;name:string;position:number};
export type MatrixTechnique={attackId:string;name:string;tacticIds:string[];platforms:string[];parentAttackId:string|null;revoked:boolean;deprecated:boolean;officialUrl:string};
export type MatrixCatalog={version:string;tactics:MatrixTactic[];techniques:MatrixTechnique[];existingIds:string[]};
export type TechniqueReference={attackId:string;name:string;tactics:string[];kind:"Technique"|"Sub-technique";officialUrl:string;release:string};
export const matrixSelectionSchema=z.object({ids:z.array(z.string().regex(/^T\d{4}(?:\.\d{3})?$/)).min(1).max(900)}).strict();
export function selectedReferences(catalog:MatrixCatalog,ids:readonly string[]):TechniqueReference[]{
 const names=new Map(catalog.tactics.map(t=>[t.attackId,t.name]));
 const byId=new Map(catalog.techniques.map(t=>[t.attackId,t]));
 return [...new Set(ids)].map(id=>{
  const t=byId.get(id);
  if(!t||t.revoked||t.deprecated)throw new Error("Unknown or historical technique");
  return {attackId:t.attackId,name:t.name,tactics:t.tacticIds.map(k=>names.get(k)??k),kind:t.parentAttackId||t.attackId.includes(".")?"Sub-technique":"Technique",officialUrl:t.officialUrl,release:catalog.version};
 });
}
export function matrixColumns(catalog:MatrixCatalog,query:string,platform:string,includeHistorical:boolean,expanded:ReadonlySet<string>,expandAll:boolean){
 const q=query.trim().toLowerCase();
 const byId=new Map(catalog.techniques.map(t=>[t.attackId,t]));
 const matches=catalog.techniques.filter(t=>(includeHistorical||!t.revoked&&!t.deprecated)&&(!platform||t.platforms.includes(platform))&&(!q||[t.attackId,t.name,t.parentAttackId??"",byId.get(t.parentAttackId??"")?.name??""].some(s=>s.toLowerCase().includes(q))));
 return [...catalog.tactics].sort((a,b)=>a.position-b.position).map(tactic=>{
  const members=matches.filter(t=>t.tacticIds.includes(tactic.attackId));
  const parents=members.filter(t=>!t.parentAttackId||!members.some(p=>p.attackId===t.parentAttackId));
  return {tactic,groups:parents.map(parent=>{
    const children=members.filter(t=>t.parentAttackId===parent.attackId);
    return {parent,children,showChildren:Boolean(q)||expandAll||expanded.has(parent.attackId)};
  })};
 });
}
export function referenceTable(rows:TechniqueReference[]){
 const cell=(value:string,header=false)=>({type:header?"tableHeader":"tableCell",attrs:{colspan:1,rowspan:1,colwidth:null},content:[{type:"paragraph",content:value?[{type:"text",text:value}]:[]}]});
 const row=(values:string[],header=false)=>({type:"tableRow",content:values.map(value=>cell(value,header))});
 return [{type:"paragraph",content:[{type:"text",text:"ATT&CK Enterprise v"+(rows[0]?.release??"")+" — selected taxonomy references (not an assessment of observed behavior)."}]},{type:"table",content:[row(["ATT&CK ID","Technique / Sub-technique","Tactic(s)"],true),...rows.map(r=>row([r.attackId,r.name+" ("+r.kind+")",r.tactics.join(", ")]))]},{type:"paragraph"}];
}
