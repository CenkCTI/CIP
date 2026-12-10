"use client";
import { AttackMatrixPicker } from "@/components/attack/attack-matrix-picker";
import { AnnotationCredibilitySummary } from "@/components/analysis/annotation-credibility-panel";
import type { AnnotationQuality } from "@/lib/analysis/annotation-credibility/schema";
import { informationCredibilityGrades } from "@/lib/analysis/credibility/schema";
import Link from "next/link";
import { useState } from "react";
import { FusionInventoryPopup } from "./fusion-inventory-popup";
import type { FusionInventoryFilters,FusionInventoryItem,FusionGroupKind } from "@/lib/fusion/types";
import { groupInventory } from "@/lib/fusion/types";
import countries from "@/lib/fusion/countries.json";

type Labels={source:Record<string,string>;gap:Record<string,string>;requirement:Record<string,string>;country:Record<string,string>};
const TYPES=["SOURCE","SOURCE_ASSET","SOURCE_NOTE","ANNOTATION","SOURCE_CLAIM","ATTRIBUTION_CLAIM",
 "INDICATOR","CVE","MITRE","MALWARE","ACTOR","CAMPAIGN","TIMELINE_EVENT","RESEARCH_NOTE",
 "EVIDENCE","COUNTRY_NOTE","INFORMATION_GAP","COLLECTION_REQUIREMENT"];
const GROUPS:[FusionGroupKind,string][]=[
 ["source","By source"],["all","All records"],["gap","Information gap"],["requirement","Collection requirement"],
 ["type","Record type"],["country","Country"]
];
const Badge=({children}:{children:React.ReactNode})=><span className="rounded border border-stone-700/70 bg-[#181e22] px-2 py-0.5 text-[11px] text-stone-300">{children}</span>;
const recordKey=(item:FusionInventoryItem)=>`${item.record_type}:${item.record_id}`;
const readableText=(item:FusionInventoryItem)=>item.record_type==="ANNOTATION"
 ? (typeof item.metadata?.comment==="string"&&item.metadata.comment.trim()?item.metadata.comment:item.summary||"")
 : item.record_type==="SOURCE_CLAIM"?item.summary||item.preview_text||"":"";
const canExpand=(item:FusionInventoryItem)=>item.record_type==="ANNOTATION"||item.record_type==="SOURCE_CLAIM";
const fmt=(x:string)=>{const d=new Date(x);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString();};
export function FusionInventory({projectId,items,count,labels,filters,assignmentReady=true,focusedItem=null,annotationQuality,credibilityFilterUnavailable=false,attackFilterUnavailable=false}:{
 projectId:string;items:FusionInventoryItem[];count:number;labels:Labels;filters:FusionInventoryFilters;
 annotationQuality?:Record<string,AnnotationQuality>|null;credibilityFilterUnavailable?:boolean;
 attackFilterUnavailable?:boolean;
 assignmentReady?:boolean;focusedItem?:FusionInventoryItem|null
}){
 const [selected,setSelected]=useState<FusionInventoryItem|null>(focusedItem);
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
 const readableItems=items.filter(canExpand);
 const allExpanded=readableItems.length>0&&readableItems.every(item=>expanded.has(recordKey(item)));
 const toggleRecord=(item:FusionInventoryItem)=>setExpanded(previous=>{
  const next=new Set(previous);const key=recordKey(item);
  if(next.has(key))next.delete(key);else next.add(key);
  return next;
 });
 const toggleVisible=()=>setExpanded(previous=>{
  const next=new Set(previous);
  for(const item of readableItems){if(allExpanded)next.delete(recordKey(item));else next.add(recordKey(item));}
  return next;
 });
 const groups=groupInventory(items,filters.group,labels,filters.requirementScope??"direct");
 const totalPages=Math.max(1,Math.ceil(count/50));
 const pageUrl=(page:number)=>{
  const p=new URLSearchParams();
  p.set("view","inventory");
  for(const [k,v] of Object.entries(filters))if(k!=="page"&&v) p.set(k,String(v));
  p.set("page",String(page));
  return `/projects/${projectId}/fusion?${p.toString()}`;
 };
 return <div className="space-y-4">
  <header className="flex flex-wrap items-end justify-between gap-4">
   <div><p className="citem-label">Investigation / Fusion</p>
    <h1 className="mt-1 text-2xl font-semibold text-[#e8e1d6]">Evidence Inventory</h1>
    <p className="mt-1 text-xs text-stone-500">Canonical investigation records · Source reporting is not an analyst assessment</p></div>
   <div className="flex items-center gap-3"><AttackMatrixPicker projectId={projectId} label="Add TTPs from ATT&CK matrix"/><div className="text-right text-xs text-stone-400"><strong className="text-lg text-amber-300">{count.toLocaleString()}</strong><span className="block">unique matching records</span></div></div>
  </header>
  {!assignmentReady&&<p role="status" className="rounded border border-amber-900 bg-[#2b2119] p-3 text-sm text-amber-200">Existing Inventory remains readable. Inline assignments require Supabase migration 076 before editing.</p>}
  {credibilityFilterUnavailable && <p role="status" className="card text-amber-300">Annotation credibility filter unavailable. Showing records with the other active filters.</p>}
  {attackFilterUnavailable && <p role="status" className="card text-amber-300">ATT&amp;CK filter unavailable because PREVIEW-4C migration 095 is not installed. Results below are not filtered by technique.</p>}
  {filters.credibility && !credibilityFilterUnavailable && <p className="text-xs text-stone-400">Credibility filters search annotations only and override Record type.</p>}
  <form className="rounded border border-stone-800 bg-[#111518] p-3" action={`/projects/${projectId}/fusion`} method="get">
    <input type="hidden" name="view" value="inventory"/>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs text-stone-400">Search
       <input name="q" maxLength={120} placeholder="Title, excerpt, indicator, CVE..." defaultValue={filters.q}
        className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100"/></label>
      <label className="text-xs text-stone-400">Group by
       <select name="group" defaultValue={filters.group} className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100">
        {GROUPS.map(([value,label])=><option key={value} value={value}>{label}</option>)}
       </select></label>
      <label className="text-xs text-stone-400">Record type
       <select name="type" defaultValue={filters.type} className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100">
        <option value="">All types</option>{TYPES.map(v=><option key={v} value={v}>{v.replaceAll("_"," ")}</option>)}
       </select></label>
      <label className="text-xs text-stone-400">Annotation credibility
       <select name="credibility" defaultValue={filters.credibility ?? ""} className="field mt-1">
        <option value="">Any assessment · all record types</option>
        <option value="unevaluated">Not evaluated · annotations</option>
        {informationCredibilityGrades.map(grade=><option key={grade} value={grade}>Current grade {grade} · annotations</option>)}
        <option value="stale">Re-evaluation required · annotations</option>
       </select></label>
      <label className="text-xs text-stone-400">Processing
       <select name="state" defaultValue={filters.state} className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100">
        <option value="">Any state</option>{["UNPROCESSED","PROCESSED","IGNORED"].map(v=><option key={v}>{v}</option>)}
       </select></label>
      <label className="text-xs text-stone-400">ATT&amp;CK ID
       <input name="attack" maxLength={13} placeholder="T1059.001" defaultValue={filters.attack}
        className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 font-mono uppercase text-stone-100"/></label>
      <label className="text-xs text-stone-400">Source UUID (optional)
       <input name="source" defaultValue={filters.source} placeholder="Source identifier" className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100"/></label>
      <label className="text-xs text-stone-400">Gap UUID (optional)
       <input name="gap" defaultValue={filters.gap} placeholder="Gap identifier" className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100"/></label>
      <label className="text-xs text-stone-400">Collection requirement
       <select name="requirement" defaultValue={filters.requirement} className="field mt-1">
        <option value="">All requirements</option>
        {filters.requirement && !labels.requirement[filters.requirement] && <option value={filters.requirement}>Selected requirement (unavailable)</option>}
        {Object.entries(labels.requirement).map(([id,title])=><option key={id} value={id}>{title}</option>)}
       </select></label>
      <label className="text-xs text-stone-400">Requirement scope
       <select name="requirementScope" defaultValue={filters.requirementScope??"direct"} className="field mt-1">
        <option value="direct">Direct — passage or manual link</option>
        <option value="inherited">Inherited — source-only association</option>
        <option value="all">All — direct and inherited</option>
       </select></label>
      <label className="text-xs text-stone-400">Country
       <select name="country" defaultValue={filters.country} className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100">
        <option value="">All countries</option>{countries.map(c=><option key={c.iso2} value={c.iso2}>{c.name}</option>)}
       </select></label>
      <label className="text-xs text-stone-400">Sort
       <select name="sort" defaultValue={filters.sort} className="mt-1 w-full rounded border border-stone-700 bg-[#101417] px-2 py-2 text-stone-100">
         <option value="updated_at">Last updated</option><option value="created_at">Created</option><option value="title">Title</option>
       </select></label>
    </div>
    <p className="mt-2 text-xs text-stone-500">Requirement scope applies to the requirement filter and grouping. Direct includes passage-linked extractions and explicit assignments; inherited excludes direct matches for the same requirement. Source-level links do not establish claim-level evidence.</p>
    <div className="mt-3 flex gap-2"><button type="submit" className="citem-button">Apply filters</button>
      <Link href={`/projects/${projectId}/fusion?view=inventory`} className="citem-button-ghost">Reset</Link></div>
  </form>
  {readableItems.length>0&&<div className="flex flex-wrap items-center justify-between gap-2">
    <p className="text-xs text-stone-400">Quick reading · Expand notes inline without opening record details.</p>
    <button type="button" className="citem-button-ghost" onClick={toggleVisible}>{allExpanded?"Collapse all notes":"Expand all notes"} ({readableItems.length})</button>
  </div>}
  <div className="overflow-hidden rounded border border-stone-800 bg-[#111518]">
   {items.length===0?<p className="p-6 text-sm text-stone-500">No matching investigation records. Clear filters or create source material first.</p>:
     groups.map(group=><section key={group.key} className="border-b border-stone-800 last:border-b-0">
       {filters.group!=="all"&&<div className="flex items-center gap-2 bg-[#181e22] px-4 py-2">
         <h2 className="max-w-[75%] truncate text-sm font-medium text-amber-200" title={group.label}>{group.label}</h2>
         <Badge>{group.items.length} memberships on this page</Badge>
       </div>}
       <div className="divide-y divide-stone-800/60">{group.items.map(item=>{
        const isExpanded=expanded.has(recordKey(item));
        const note=readableText(item);
        return <div key={recordKey(item)}>
        <div className="flex items-center gap-1">
        <button type="button" onClick={()=>setSelected(item)}
         className="grid min-w-0 flex-1 grid-cols-[110px_minmax(0,1fr)_90px] items-center gap-3 px-4 py-3 text-left hover:bg-[#181e22] focus-visible:outline-2 focus-visible:outline-amber-400 sm:grid-cols-[130px_minmax(0,1fr)_150px_90px]">
        <span className="text-[11px] font-medium text-amber-300">{item.record_type.replaceAll("_"," ")}</span>
        <span className="min-w-0"><span className="block truncate text-sm text-stone-200">{item.title}</span>
         <span className="block truncate text-xs text-stone-500">{item.summary||item.preview_text||item.origin_kind}</span>
         {item.record_type==="ANNOTATION" && <span className="mt-1 block text-xs text-stone-300">
           <AnnotationCredibilitySummary assessment={annotationQuality?.[item.record_id]} />
           {annotationQuality?.[item.record_id] && <span className="block text-stone-400">
             Source reliability · {annotationQuality[item.record_id].source_reliability ?? "Not evaluated"}
             {annotationQuality[item.record_id].source_reliability_stale && " · Re-evaluation required"}
             {annotationQuality[item.record_id].reviewed_at && ` · Reviewed ${fmt(annotationQuality[item.record_id].reviewed_at!)}`}
           </span>}
         </span>}
         {Boolean(item.attack_ids?.length)&&<span className="mt-1 flex flex-wrap gap-1">{item.attack_ids?.map(id=><span key={id} className="rounded border border-stone-700 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">{id}</span>)}</span>}
        </span>
        <span className="hidden truncate text-xs text-stone-400 sm:block">{item.source_ids.length?
          (labels.source[item.source_ids[0]]||"Source")+(item.source_ids.length>1?` +${item.source_ids.length-1}`:""):
          "Independent"}</span>
        <span className="text-right text-[11px] text-stone-500">{fmt(item.updated_at)}</span>
       </button>
       {canExpand(item)&&<button type="button" onClick={()=>toggleRecord(item)} aria-expanded={isExpanded}
        aria-label={`${isExpanded?"Collapse":"Expand"} ${item.record_type==="ANNOTATION"?"analyst note":"claim"}: ${item.title}`}
        className="mr-2 shrink-0 rounded border border-stone-700 px-2 py-2 text-xs text-amber-300 hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-amber-400">
         <span aria-hidden="true">{isExpanded?"▴":"▾"}</span><span className="ml-1 hidden sm:inline">{isExpanded?"Hide":"Read"}</span>
       </button>}
       </div>
       {canExpand(item)&&isExpanded&&<div className="border-t border-stone-800/60 bg-[#181e22] px-4 py-4 sm:pl-[158px]">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-amber-300">{item.record_type==="ANNOTATION"?"Analyst note":"Source claim"}</p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-200">{note.trim()|| (item.record_type==="ANNOTATION"?"No analyst note recorded.":"No claim text recorded.")}</p>
       </div>}
       </div>;
       })}</div>
     </section>)}
  </div>
  <div className="flex items-center justify-between text-xs text-stone-400">
   <span>Page {filters.page} of {totalPages} · 50 records per page · unique canonical total {count}</span>
   <div className="flex gap-2">{filters.page>1&&<Link className="citem-button-ghost" href={pageUrl(filters.page-1)}>Previous</Link>}
    {filters.page<totalPages&&<Link className="citem-button-ghost" href={pageUrl(filters.page+1)}>Next</Link>}</div>
  </div>
  {selected&&<FusionInventoryPopup key={selected.record_type+selected.record_id} projectId={projectId} item={selected} assignmentReady={assignmentReady} close={()=>setSelected(null)}/>}
 </div>;
}
