export type FusionDocumentReference={id:string;type:string;title:string;summary:string};
export function fusionReferenceTable(rows:FusionDocumentReference[],includeSummary:boolean){
 const cell=(value:string,header=false)=>({type:header?"tableHeader":"tableCell",attrs:{colspan:1,rowspan:1,colwidth:null},content:[{type:"paragraph",content:value?[{type:"text",text:value}]:[]}]});
 const row=(values:string[],header=false)=>({type:"tableRow",content:values.map(value=>cell(value,header))});
 const unique=[...new Map(rows.map(r=>[r.type+":"+r.id,r])).values()];
 return [{type:"paragraph",content:[{type:"text",text:"Fusion Inventory references — analyst-selected snapshots, not independently verified conclusions."}]},{type:"table",content:[row(["Record type","Title","Record ID",...(includeSummary?["Summary"]:[])],true),...unique.map(r=>row([r.type.replaceAll("_"," "),r.title,r.id,...(includeSummary?[r.summary]:[])]))]},{type:"paragraph"}];
}
