export const navigatorColors={ASSESSED_OBSERVED:"#517d9a",SUSPECTED:"#b89854",INCONCLUSIVE:"#a8879c",ASSESSED_NOT_OBSERVED:"#8a9eae",REVIEW_REQUIRED:"#b67950",MAPPED:"#8c9a70",REFERENCE_ONLY:"#b5b5b5"} as const;
type Category=keyof typeof navigatorColors;
export type ExportRecord={attackId:string;assessment:string|null;reviewRequired:boolean;mapped:boolean};
export function buildNavigatorLayer(name:string,records:ExportRecord[],activeIds:ReadonlySet<string>,attackVersion:string){
 const unique=new Map<string,ExportRecord>();
 for(const record of records)if(activeIds.has(record.attackId)&&!unique.has(record.attackId))unique.set(record.attackId,record);
 const techniques=[...unique.values()].sort((a,b)=>a.attackId.localeCompare(b.attackId)).map(r=>{
  const category:Category=r.reviewRequired?"REVIEW_REQUIRED":r.assessment&&Object.prototype.hasOwnProperty.call(navigatorColors,r.assessment)?r.assessment as Category:r.mapped?"MAPPED":"REFERENCE_ONLY";
  return {techniqueID:r.attackId,color:navigatorColors[category],enabled:true,metadata:[{name:"CITEM display category",value:category}]};
 });
 return {name:name.slice(0,200),domain:"enterprise-attack",versions:{attack:attackVersion,navigator:"5.3.2",layer:"4.5"},description:"Selected Investigation techniques. Colors encode categories only, not confidence, probability, detection coverage or attribution. Unknown, revoked and deprecated IDs are omitted.",techniques,legendItems:Object.entries(navigatorColors).map(([label,color])=>({label,color})),layout:{layout:"side",showID:true,showName:true,showAggregateScores:false,expandedSubtechniques:"annotated"},selectSubtechniquesWithParent:false};
}
