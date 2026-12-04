"use client";
import {useState,useRef} from "react";
import {buildOutput,selectOutputRows,appearances,type Appearance,type OutputSource,type OutputSettings,type AnalyticalOutput} from "@/lib/analysis/structured/visual/output-model";
import {renderSvg,renderJson,renderHtml,svgToPng} from "@/lib/analysis/structured/visual/output-render";
type Preview={output:AnalyticalOutput;svg:string;width:number;height:number;signature:string};
const themeLabels:Record<Appearance,string>={LIGHT:"Light / Original",FOREST:"Forest",NIGHT:"Night"};
const initial=():OutputSettings=>({title:"",appearance:"LIGHT",caption:"",query:"",group:"",reviewOnly:false,excluded:new Set<string>(),exclusionRationale:"",section:1});
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function OutputStudio({source}:{source:OutputSource|null}){
 if(!source)return <section className="card text-sm text-amber-300" role="alert">Create Analytical Output is unavailable: authorized visual projection is missing or inconsistent. No export generated.</section>;
 return <Studio key={source.method+":"+source.revision} source={source}/>;
}
function Studio({source}:{source:OutputSource}){
 const [id,setId]=useState(source.candidates[0]?.id??""),[settings,setSettings]=useState<OutputSettings>(()=>initial()),[preview,setPreview]=useState<Preview|null>(null),[consent,setConsent]=useState(false),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[listPage,setListPage]=useState(1);
 const lock=useRef(false);
 const candidate=source.candidates.find(c=>c.id===id)??source.candidates[0];
 if(!candidate)return <p className="card text-xs">No available output types.</p>;
 const selection=selectOutputRows(candidate,settings),groups=[...new Set(candidate.rows.map(r=>r.group))].sort();
 const signature=JSON.stringify({candidate,source:{...source,candidates:undefined},settings:{...settings,excluded:[...settings.excluded]}});
 const valid=preview?.signature===signature?preview:null;
 const change=(patch:Partial<OutputSettings>)=>{setSettings(old=>({...old,...patch}));setConsent(false);setMessage("");};
 const make=()=>{setPreview(null);setConsent(false);setMessage("");try{const output=buildOutput(source,candidate,settings,new Date().toISOString(),crypto.randomUUID());const graphic=renderSvg(output);setPreview({output,...graphic,signature});}catch(e){setMessage(e instanceof Error?e.message:"Unable to generate validated output.");}};
 const save=async(format:"svg"|"png"|"json"|"html")=>{
  if(!valid||!consent||lock.current)return;lock.current=true;setBusy(true);setMessage("");
  try{const o=valid.output,blob=format==="png"?await svgToPng(valid.svg,valid.width,valid.height):new Blob([format==="svg"?valid.svg:format==="json"?renderJson(o):renderHtml(o)],{type:format==="svg"?"image/svg+xml;charset=utf-8":format==="json"?"application/json;charset=utf-8":"text/html;charset=utf-8"});
   download(blob,"citem-"+o.source.method.toLowerCase()+"-r"+o.source.revision+"-section-"+o.section.number+"-"+o.outputId.slice(0,8)+"."+format);setMessage(format.toUpperCase()+" file generated.");
  }catch(e){setMessage(e instanceof Error?e.message:"Export failed.");}finally{lock.current=false;setBusy(false);}
 };
 const lp=Math.min(listPage,Math.max(1,Math.ceil(selection.match.length/20)));
 return <section className="card min-w-0 space-y-3" aria-label="Create Analytical Output">
 <h2 className="font-semibold text-lg">Create Analytical Output</h2><p className="text-xs text-stone-400">Portable files from the authorized saved revision. Configure a separate output selection here; interactive view filters are not automatically imported. Generated files are not stored or frozen in CİTEM.</p>
 <p className="text-xs break-words">Source: {source.title} · {source.method} · Revision {source.revision} · {source.updatedAt}</p><p className="text-xs whitespace-pre-wrap break-words">Question: {source.question} · Scope: {source.scope||"Not recorded"}</p>
 {source.warnings.map((w,i)=><p key={i} className="text-xs text-amber-300 break-words">{w}</p>)}
 <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Visualization<select className="field mt-1" value={candidate.id} onChange={e=>{setId(e.target.value);setSettings(initial());setConsent(false);setPreview(null);setListPage(1);setMessage("");}}>{source.candidates.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="text-xs">Appearance<select className="field mt-1" value={settings.appearance} onChange={e=>change({appearance:e.target.value as Appearance})}>{appearances.map(t=><option key={t} value={t}>{themeLabels[t]}</option>)}</select></label><label className="text-xs">Output title<input className="field mt-1" maxLength={160} placeholder={candidate.title} value={settings.title} onChange={e=>change({title:e.target.value})}/></label><label className="text-xs">Filter output records<input className="field mt-1" maxLength={100} value={settings.query} onChange={e=>{change({query:e.target.value,section:1});setListPage(1);}}/></label><label className="text-xs">Output group<select className="field mt-1" value={settings.group} onChange={e=>{change({group:e.target.value,section:1});setListPage(1);}}><option value="">All groups</option>{groups.map(g=><option key={g} value={g}>{g}</option>)}</select></label><label className="text-xs self-end"><input type="checkbox" checked={settings.reviewOnly} onChange={e=>{change({reviewOnly:e.target.checked,section:1});setListPage(1);}}/> Review Required records only</label></div>
 <label className="block text-xs">Analyst caption (optional)<textarea className="field mt-1" maxLength={1500} value={settings.caption} onChange={e=>change({caption:e.target.value})}/></label>
 <details className="rounded border border-stone-700 p-3"><summary className="cursor-pointer text-sm font-semibold">Included records and manual exclusions · {selection.eligible.length} eligible of {candidate.rows.length}</summary><p className="text-xs my-2">Select records for export. The visual output is sectioned into up to four records per file; other sections remain explicitly listed as excluded from this file. Aggregate counts describe their original population, not a recalculation after selecting bars.</p>
 {selection.match.slice((lp-1)*20,lp*20).map(({row:r,ref})=><label key={r.key} className="block text-xs break-words my-1"><input type="checkbox" checked={!settings.excluded.has(r.key)} onChange={e=>{const next=new Set(settings.excluded);if(e.target.checked)next.delete(r.key);else next.add(r.key);change({excluded:next,section:1});}}/> {ref} · {r.title}</label>)}
 <div className="flex flex-wrap gap-2"><button className="citem-button-ghost" disabled={lp===1} onClick={()=>setListPage(lp-1)}>Previous selection records</button><button className="citem-button-ghost" disabled={lp*20>=selection.match.length} onClick={()=>setListPage(lp+1)}>Next selection records</button><button className="citem-button-ghost" onClick={()=>change({excluded:new Set(),exclusionRationale:"",section:1})}>Clear manual exclusions</button></div>
 <label className="block text-xs mt-2">Manual exclusion rationale<textarea className="field mt-1" maxLength={1000} value={settings.exclusionRationale} onChange={e=>change({exclusionRationale:e.target.value})}/></label></details>
 <div className="rounded border border-stone-700 p-2 text-xs"><h3 className="font-semibold">Legend and limitations</h3>{[...candidate.legend,...candidate.limitations,...source.limitations].map((s,i)=><p className="break-words whitespace-pre-wrap" key={i}>{s}</p>)}</div>
 <div className="flex flex-wrap items-center gap-2"><button className="citem-button-ghost" disabled={selection.page===1} onClick={()=>change({section:selection.page-1})}>Previous output section</button><span className="text-xs">Section {selection.page} / {selection.sections} · {selection.included.length} included · {selection.excluded.length} excluded from this file</span><button className="citem-button-ghost" disabled={selection.page===selection.sections} onClick={()=>change({section:selection.page+1})}>Next output section</button><button className="citem-button" onClick={make} disabled={!selection.included.length||busy}>Generate output preview</button></div>
 {!selection.included.length&&<p role="status" className="text-xs">No matching records; choose another visualization or adjust the output filters.</p>}
 {message&&<p role="status" className="text-xs break-words">{message}</p>}
 {valid?<section className="space-y-3 rounded border border-stone-700 p-3" aria-label="Generated output preview"><p className="text-xs text-amber-300">Inspect all content before downloading. Internal IDs are replaced with local references; obvious private URLs, paths and credential-like strings are withheld, but analyst text can still contain sensitive information.</p><p className="text-xs">Validated output · {valid.width} × {valid.height} pixels · {valid.output.createdAt} · {valid.output.rows.map(r=>r.ref).join(", ")}</p>
 {/* eslint-disable-next-line @next/next/no-img-element -- local controlled SVG, no remote resource */}
 <img className="block w-full max-w-full border border-stone-700" src={"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(valid.svg)} alt={valid.output.accessibleSummary} />
 <details><summary className="cursor-pointer text-sm">Inspect exact structured JSON and provenance</summary><pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words text-xs">{renderJson(valid.output)}</pre></details>
 <label className="text-xs block"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I inspected this output and am authorized to distribute its contents.</label>
 <div className="flex flex-wrap gap-2">{(["svg","png","json","html"] as const).map(f=><button type="button" className="citem-button" key={f} disabled={!consent||busy} onClick={()=>void save(f)}>Download {f.toUpperCase()}</button>)}</div>
 </section>:preview&&<p className="text-xs text-amber-300">Settings or source changed; regenerate the preview before downloading.</p>}
 </section>;
}
