import {z} from "zod";
import {methodCodes,type AnalyticalMethod} from "../../registry";
export const appearances=["LIGHT","FOREST","NIGHT"] as const;
export type Appearance=typeof appearances[number];
export const legacyOutputLayouts=["CARDS","BARS","MATRIX","RELATIONSHIPS","TIMELINE"] as const;
export const outputLayouts=[...legacyOutputLayouts,"DIAMOND","CHAIN","PYRAMID"] as const;
export const rendererForLayout=(layout:OutputLayout):1|2=>legacyOutputLayouts.some(x=>x===layout)?1:2;
export type OutputLayout=typeof outputLayouts[number];
export type OutputField={label:string;value:string};
export type OutputRow={key:string;title:string;group:string;review:string;fields:OutputField[];dependencies:OutputField[];count?:number;matrix?:{label:string;state:string}[];relation?:{from:string;role:string;to:string};interval?:{from:string;through:string;eventOnly:boolean}};
export type Candidate={id:string;title:string;layout:OutputLayout;legend:string[];rows:OutputRow[];limitations:string[];filters:OutputField[]};
export type OutputSource={method:AnalyticalMethod|"JUDGMENT";title:string;question:string;scope:string;revision:number;updatedAt:string;limitations:string[];warnings:string[];candidates:Candidate[]};
export const exportField=z.strictObject({label:z.string().min(1).max(200),value:z.string().max(8000)});
const exportRow=z.strictObject({ref:z.string().regex(/^R[0-9]{4}$/),title:z.string().min(1).max(4000),group:z.string().max(300),review:z.string().max(120),fields:z.array(exportField).max(40),dependencies:z.array(exportField).max(600),count:z.number().nonnegative().finite().optional(),matrix:z.array(z.strictObject({label:z.string().max(4000),state:z.string().max(300)})).max(8).optional(),relation:z.strictObject({from:z.string().max(4000),role:z.string().max(300),to:z.string().max(4000)}).optional(),interval:z.strictObject({from:z.iso.date(),through:z.iso.date(),eventOnly:z.boolean()}).optional()});
export const analyticalOutputSchema=z.strictObject({
 captureMode:z.enum(["LIVE","FROZEN"]).optional(),rendererVersion:z.literal(2).optional(),schemaVersion:z.literal(1),contract:z.literal("citem.analytical-output.v1"),outputId:z.uuid(),createdAt:z.iso.datetime(),
 type:z.string().min(1).max(160),layout:z.enum(outputLayouts),appearance:z.enum(appearances),title:z.string().min(1).max(160),
 source:z.strictObject({method:z.enum([...methodCodes,"JUDGMENT"] as const),title:z.string().max(4000),revision:z.number().int().positive(),updatedAt:z.string().max(100)}),
 question:z.string().max(4000),scope:z.string().max(6000),caption:z.string().max(1500),
 filters:z.array(exportField).max(20),legend:z.array(z.string().max(2000)).max(20),limitations:z.array(z.string().max(4000)).max(50),warnings:z.array(z.string().max(4000)).max(50),
 population:z.number().int().nonnegative().max(2000),section:z.strictObject({number:z.number().int().positive(),total:z.number().int().positive()}),
 excluded:z.array(z.strictObject({ref:z.string().regex(/^R[0-9]{4}$/),reason:z.enum(["FILTER","ANALYST","OTHER_SECTION"])})).max(2000),
 rows:z.array(exportRow).max(4),
 accessibleSummary:z.string().max(8000),
}).superRefine((o,ctx)=>{
 if((o.layout==="DIAMOND"&&o.source.method!=="DM")||(o.layout==="CHAIN"&&o.source.method!=="CKC")||(o.layout==="PYRAMID"&&o.source.method!=="POP"))ctx.addIssue({code:"custom",message:"Model renderer method mismatch."});
 if((o.rendererVersion??1)!==rendererForLayout(o.layout))ctx.addIssue({code:"custom",message:"Unsupported renderer/layout combination."});
 const slots=o.layout==="DIAMOND"?["ADVERSARY","INFRASTRUCTURE","CAPABILITY","VICTIM"]:o.layout==="CHAIN"?["RECONNAISSANCE","WEAPONIZATION","DELIVERY","EXPLOITATION","INSTALLATION","COMMAND_AND_CONTROL","ACTIONS_ON_OBJECTIVES"]:o.layout==="PYRAMID"?["TTP","TOOLS","ARTIFACTS","DOMAIN","IP","HASH"]:null;
 if(slots&&o.rows.some(r=>r.matrix?.length!==slots.length||slots.some((slot,i)=>r.matrix?.[i]?.label!==slot)))ctx.addIssue({code:"custom",message:"Invalid model diagram slots."});
 const refs=[...o.rows.map(r=>r.ref),...o.excluded.map(r=>r.ref)];
 if(new Set(refs).size!==refs.length||refs.length!==o.population||o.section.number>o.section.total)ctx.addIssue({code:"custom",message:"Output population does not reconcile."});
 if(new TextEncoder().encode(JSON.stringify(o)).byteLength>512*1024)ctx.addIssue({code:"custom",message:"Output exceeds bounded payload size."});
});
export type AnalyticalOutput=z.infer<typeof analyticalOutputSchema>;
export type OutputSettings={title:string;appearance:Appearance;caption:string;query:string;group:string;reviewOnly:boolean;excluded:ReadonlySet<string>;exclusionRationale:string;section:number;sectionSize?:1|2|4};
export const sectionSize=4;
export const rowRef=(index:number)=>"R"+String(index+1).padStart(4,"0");
export function selectOutputRows(c:Candidate,s:OutputSettings){
 const q=s.query.trim().toLowerCase();
 const all=c.rows.map((r,i)=>({row:r,ref:rowRef(i)}));
 const match=all.filter(({row:r})=>(!s.group||r.group===s.group)&&(!s.reviewOnly||r.review==="REQUIRED")&&(!q||[r.title,r.group,...r.fields.map(f=>f.value)].some(v=>v.toLowerCase().includes(q))));
 const size=s.sectionSize??sectionSize;
 const eligible=match.filter(({row:r})=>!s.excluded.has(r.key)),sections=Math.max(1,Math.ceil(eligible.length/size)),page=Math.min(Math.max(1,s.section),sections),included=eligible.slice((page-1)*size,page*size);
 const shown=new Set(included.map(r=>r.ref)),matching=new Set(match.map(r=>r.ref));
 const excluded=all.filter(r=>!shown.has(r.ref)).map(r=>({ref:r.ref,reason:!matching.has(r.ref)?"FILTER" as const:s.excluded.has(r.row.key)?"ANALYST" as const:"OTHER_SECTION" as const}));
 return {match,eligible,included,excluded,sections,page};
}
// Only the explicitly selected analyst-facing projection fields enter the export. Local
// reference aliases preserve within-output identity without publishing internal UUIDs.
export function makeSanitizer(){
 const aliases=new Map<string,string>();let redacted=false;
 const clean=(value:string)=>{
  let s=value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,()=>{redacted=true;return " ";});
  s=s.replace(/\b(?:https?|s3|gs|file):\/\/[^\s<>"']+/gi,()=>{redacted=true;return "[URL withheld]";});
  s=s.replace(/(?:\/storage\/v1\/|\/mnt\/data\/|\/private\/|\/home\/|\/root\/|\/var\/lib\/|[A-Za-z]:\\(?:Users|Documents|Temp)\\|\\\\)[^\s<>"']+/gi,()=>{redacted=true;return "[path withheld]";});
  s=s.replace(/\b(?:javascript|vbscript|data|blob):[^\s<>"']+/gi,()=>{redacted=true;return "[URL withheld]";});
  s=s.replace(/\b(?:sb_secret_[A-Za-z0-9_-]+|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16})\b/g,()=>{redacted=true;return "[credential withheld]";});
  s=s.replace(/\b(?:Bearer\s+[A-Za-z0-9._~+\/=-]+|(?:api[_ -]?key|password|secret|access[_ -]?token)\s*[:=]\s*[^\s,;]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/gi,()=>{redacted=true;return "[credential withheld]";});
  return s.replace(/\b(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{64})\b/gi,v=>{redacted=true;const k=v.toLowerCase();if(!aliases.has(k))aliases.set(k,"V"+String(aliases.size+1).padStart(3,"0"));return "["+aliases.get(k)+"]";});
 };
 return {clean,redacted:()=>redacted};
}
export function buildOutput(source:OutputSource,candidate:Candidate,settings:OutputSettings,createdAt:string,outputId:string,captureMode:"LIVE"|"FROZEN"="LIVE"):AnalyticalOutput{
 if(!source.candidates.includes(candidate)||candidate.rows.length>2000||new Set(candidate.rows.map(r=>r.key)).size!==candidate.rows.length)throw Error("Invalid output projection.");
 const {included,excluded,sections,page}=selectOutputRows(candidate,settings);
 if(!included.length)throw Error("No records selected for this output.");
 if(excluded.some(x=>x.reason==="ANALYST")&&settings.exclusionRationale.trim().length<5)throw Error("Explain manually excluded records.");
 const {clean,redacted}=makeSanitizer(),field=(f:OutputField)=>({label:clean(f.label),value:clean(f.value)}),strings=(v:string[])=>v.map(clean);
 const rows=included.map(({row:r,ref})=>({ref,title:clean(r.title),group:clean(r.group),review:clean(r.review),fields:r.fields.map(field),dependencies:r.dependencies.map(field),...(r.count!==undefined?{count:r.count}:{}),...(r.matrix?{matrix:r.matrix.map(x=>({label:clean(x.label),state:clean(x.state)}))}:{}),...(r.relation?{relation:{from:clean(r.relation.from),role:clean(r.relation.role),to:clean(r.relation.to)}}:{}),...(r.interval?{interval:r.interval}:{})}));
 const filters=[...candidate.filters,{label:"Search",value:settings.query||"None"},{label:"Group",value:settings.group||"All"},{label:"Review required only",value:settings.reviewOnly?"Yes":"No"},{label:"Manual exclusion rationale",value:settings.exclusionRationale||"None"},{label:"Output section",value:page+" of "+sections}].map(field);
 const type=clean(candidate.title),title=clean(settings.title.trim()||candidate.title),question=clean(source.question),scope=clean(source.scope||"Not recorded"),caption=clean(settings.caption),sourceTitle=clean(source.title);
 const limitations=strings([...source.limitations,...candidate.limitations,captureMode==="FROZEN"?"Frozen saved-revision section. External historical context is included only where captured; local reference aliases are not canonical IDs.":"Portable live-projection section; not a persistent frozen historical output. Reference aliases are local to this output; exact canonical IDs remain in the authorized source workspace."]);
 const legend=strings(candidate.legend);
 const warnings=strings([...source.warnings,...(excluded.length?["Filtered/sectioned output: "+included.length+" of "+candidate.rows.length+" projected records included. Excluded references and reasons are listed."]:[]),...(rows.some(r=>r.review==="REQUIRED")?["Selected records require review; assessment may be stale."]:[]),...(rows.some(r=>r.review==="UNKNOWN")?["Some selected dependency or review states are unavailable."]:[]),"Potentially sensitive analyst-authored information: inspect and distribute only to authorized recipients."]);
 if(redacted())warnings.push("Internal reference identifiers were replaced by local aliases and detected private URLs/paths/credential-like text withheld. Review remaining analyst text for sensitive content.");
 return analyticalOutputSchema.parse({...(captureMode==="FROZEN"?{captureMode}:{}),...(rendererForLayout(candidate.layout)===2?{rendererVersion:2}:{}),schemaVersion:1,contract:"citem.analytical-output.v1",outputId,createdAt,type,layout:candidate.layout,appearance:settings.appearance,title,source:{method:source.method,title:sourceTitle,revision:source.revision,updatedAt:clean(source.updatedAt)},question,scope,caption,filters,legend,limitations,warnings,population:candidate.rows.length,section:{number:page,total:sections},excluded,rows,accessibleSummary:title+" — "+source.method+" revision "+source.revision+"; "+included.length+" of "+candidate.rows.length+" records. "+rows.map(r=>r.ref+" "+r.title.slice(0,200)).join("; ")});
}
