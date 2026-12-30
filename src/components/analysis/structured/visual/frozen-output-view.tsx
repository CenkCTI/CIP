"use client";
import {useState,useRef} from "react";
import {analyticalOutputSchema,type AnalyticalOutput} from "@/lib/analysis/structured/visual/output-model";
import {renderSvg,renderJson,renderHtml,svgToPng} from "@/lib/analysis/structured/visual/output-render";
export type Freshness={latestRevision:number|null;historical:boolean;reviewRequired:boolean;changedDependencies:number;unavailableDependencies:number;scope:string};
export function FrozenFreshness({freshness}:{freshness:Freshness|null}){
 if(!freshness)return <p role="status" className="text-xs text-amber-300">Current freshness unavailable. Stored output content is unchanged.</p>;
 const f=freshness;
 return <section className="rounded border border-stone-700 p-3 space-y-1" aria-label="Frozen output freshness"><h3 className="font-semibold text-sm">Current freshness (not part of frozen content)</h3><p className="text-xs">{f.latestRevision===null?"Original source unavailable":f.historical?"Historical · Newer relevant revision available: "+f.latestRevision:"Current source revision"}</p>{f.reviewRequired&&<p className="text-xs text-amber-300">Review Required</p>}{f.unavailableDependencies>0&&<p className="text-xs text-amber-300">Original dependency unavailable: {f.unavailableDependencies}</p>}<p className="text-xs">{f.changedDependencies} changed dependency references · {f.unavailableDependencies} unavailable</p><p className="text-xs text-stone-400">{f.scope} Historical does not mean invalid.</p></section>;
}
export function FrozenOutputView({output,fingerprint,stored=true}:{output:AnalyticalOutput;fingerprint?:string;stored?:boolean}){
 const parsed=analyticalOutputSchema.safeParse(output);
 if(!parsed.success||parsed.data.captureMode!=="FROZEN")return <p role="alert" className="text-amber-300">Frozen output schema unavailable. No live substitution.</p>;
 let graphic:ReturnType<typeof renderSvg>;try{graphic=renderSvg(parsed.data);}catch{return <p role="alert" className="text-amber-300">Stored output cannot be rendered by its declared renderer. No live substitution.</p>;}
 return <Viewer key={output.outputId} output={parsed.data} graphic={graphic} fingerprint={fingerprint} stored={stored}/>;
}
function Viewer({output,graphic,fingerprint,stored}:{output:AnalyticalOutput;graphic:ReturnType<typeof renderSvg>;fingerprint?:string;stored:boolean}){
 const [consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");const lock=useRef(false);
 const save=async(ext:"svg"|"png"|"json"|"html")=>{
  if(!consent||lock.current)return;lock.current=true;setBusy(true);setMessage("");
  try{const b=ext==="png"?await svgToPng(graphic.svg,graphic.width,graphic.height):new Blob([ext==="svg"?graphic.svg:ext==="json"?renderJson(output):renderHtml(output)],{type:ext==="svg"?"image/svg+xml":ext==="json"?"application/json":"text/html"});
   const url=URL.createObjectURL(b),a=document.createElement("a");a.href=url;a.download="citem-frozen-"+output.source.method.toLowerCase()+"-r"+output.source.revision+"-"+output.outputId.slice(0,8)+"."+ext;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage(ext.toUpperCase()+" file generated.");
  }catch{setMessage("Frozen file could not be generated.");}finally{lock.current=false;setBusy(false);}
 };
 return <section className="card min-w-0 space-y-3" aria-label={stored?"Frozen output content":"Frozen output preview"}><h2 className="font-semibold">{stored?"Frozen analytical output":"Inspect frozen output before saving"}</h2><p className="text-xs break-words">Source revision {output.source.revision} · {output.source.method} · Created {output.createdAt} · Renderer v{output.rendererVersion??1} · Schema v1</p>{fingerprint&&<p className="text-xs break-all">Content fingerprint: {fingerprint}</p>}
 <p className="text-xs text-stone-400">{stored?"Rendered only from stored packet.":"This is a preview; it is not saved until confirmed."} Semantic content is preserved; byte-identical raster output across browser/renderer versions is not promised.</p>
 {/* eslint-disable-next-line @next/next/no-img-element -- bounded controlled local SVG */}
 <img className="w-full max-w-full border border-stone-700" src={"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(graphic.svg)} alt={output.accessibleSummary}/>
 <details><summary className="cursor-pointer text-sm">Inspect frozen JSON and provenance</summary><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-xs">{renderJson(output)}</pre></details>
 {stored&&<><label className="block text-xs"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I inspected this output and am authorized to distribute its contents.</label><div className="flex flex-wrap gap-2">{(["svg","png","json","html"] as const).map(ext=><button key={ext} className="citem-button" disabled={!consent||busy} onClick={()=>void save(ext)}>Download {ext.toUpperCase()}</button>)}</div>{message&&<p role="status" className="text-xs">{message}</p>}</>}
 </section>;
}
