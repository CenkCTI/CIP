import {analyticalOutputSchema,type AnalyticalOutput,type Appearance} from "./output-model";
export const outputThemes:Record<Appearance,{background:string;panel:string;text:string;muted:string;border:string;accent:string;accentText:string;warning:string;positive:string;negative:string;unknown:string}>={
 LIGHT:{background:"#ffffff",panel:"#f3f5ef",text:"#17211b",muted:"#3c493f",border:"#a3aea2",accent:"#455c36",accentText:"#ffffff",warning:"#855214",positive:"#35613b",negative:"#963b30",unknown:"#566168"},
 FOREST:{background:"#1f2a1b",panel:"#2c3926",text:"#f4f4e8",muted:"#c6d0bb",border:"#819076",accent:"#c6d59e",accentText:"#202a18",warning:"#f4c578",positive:"#a6d6a5",negative:"#f2aaa0",unknown:"#d0d5cf"},
 NIGHT:{background:"#151917",panel:"#242b27",text:"#f5f5ec",muted:"#c6ceca",border:"#87938c",accent:"#e2c481",accentText:"#191d1a",warning:"#f3ca89",positive:"#a3d8b5",negative:"#f3aba3",unknown:"#c6ceca"},
};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const safe=(input:AnalyticalOutput)=>analyticalOutputSchema.parse(input);
const human=(s:string)=>s.replaceAll("_"," ");
const groups=(o:AnalyticalOutput)=>["FILTER","ANALYST","OTHER_SECTION"].map(reason=>({reason,refs:o.excluded.filter(x=>x.reason===reason).map(x=>x.ref)})).filter(g=>g.refs.length);
const metadata=(o:AnalyticalOutput)=>[
 ["Output identity",o.outputId],["Capture mode",o.captureMode??"LIVE"],["Type / method",o.type+" · "+o.source.method],["Source analysis",o.source.title],["Source revision",String(o.source.revision)],["Source saved/updated",o.source.updatedAt],["Created at",o.createdAt],["Schema",o.contract+" · schema "+o.schemaVersion],...(o.rendererVersion?[["Renderer version",String(o.rendererVersion)]]:[]),["Appearance",o.appearance],["Analytical question",o.question],["Scope",o.scope],["Caption",o.caption||"Not recorded"],["Population",o.rows.length+" included of "+o.population+" · section "+o.section.number+" of "+o.section.total],...o.filters.map(f=>["Filter / "+f.label,f.value]),
];
const dateNum=(s:string)=>Date.parse(s+"T00:00:00Z");
export const MAX_EXPORT_WIDTH=1440,MAX_EXPORT_HEIGHT=8192;
// Deterministic conservative text wrapping, including long unbroken tokens. No hidden overflow.
export function wrapText(s:string,max:number):string[]{
 const out:string[]=[];for(const line of s.split(/\r?\n/)){
  let current="";for(const word of line.split(/\s+/)){
   const pieces=Array.from(word);while(pieces.length>max){if(current){out.push(current);current="";}out.push(pieces.splice(0,max).join(""));}
   const rest=pieces.join("");if(!rest)continue;
   if(current&&Array.from(current+" "+rest).length>max){out.push(current);current=rest;}else current=current?current+" "+rest:rest;
  }out.push(current);
 }return out.length?out:[""];
}
export function renderSvg(input:AnalyticalOutput){
 const o=safe(input),t=outputThemes[o.appearance],width=MAX_EXPORT_WIDTH,pad=34,inner=width-2*pad,parts:string[]=[];
 let y=pad;
 const rect=(x:number,top:number,w:number,h:number,fill:string,stroke?:string)=>parts.push('<rect x="'+x+'" y="'+top+'" width="'+w+'" height="'+h+'" rx="5" fill="'+fill+'"'+(stroke?' stroke="'+stroke+'"':'')+'/>');
 const text=(x:number,top:number,s:string,size:number,color:string,bold=false)=>parts.push('<text x="'+x+'" y="'+top+'" fill="'+color+'" font-family="monospace" font-size="'+size+'"'+(bold?' font-weight="bold"':'')+'>'+escape(s)+'</text>');
 const block=(s:string,size=16,color=t.text,bold=false,x=pad,w=inner)=>{
  const lines=wrapText(s,Math.max(4,Math.floor(w/(size*.9))));
  for(const line of lines){y+=size+5;if(y>MAX_EXPORT_HEIGHT-100)throw Error("Selected section exceeds the safe visual size. Choose fewer records or a different visualization; no content was cropped.");text(x,y,line,size,color,bold);}
  y+=4;
 };
 const rule=()=>{y+=8;parts.push('<line x1="'+pad+'" y1="'+y+'" x2="'+(width-pad)+'" y2="'+y+'" stroke="'+t.border+'"/>');y+=10;};
 block("CITEM / ANALYTICAL OUTPUT",15,t.accent,true);block(o.title,28,t.text,true);
 block(o.source.method+" · "+o.type+" · Revision "+o.source.revision+" · Section "+o.section.number+"/"+o.section.total,18,t.muted,true);rule();
 for(const [label,value] of metadata(o))block(label+": "+value,15);
 rule();block("Legend",18,t.accent,true);for(const l of o.legend)block("• "+l,15);
 block("Warnings and limitations",18,t.warning,true);for(const l of [...o.warnings,...o.limitations])block("• "+l,15);
 rule();block("Selected analytical records",20,t.accent,true);
 const barMax=Math.max(1,...o.rows.map(r=>r.count??0));
 const intervals=o.rows.flatMap(r=>r.interval?[r.interval]:[]),start=intervals.length?Math.min(...intervals.map(i=>dateNum(i.from))):0,end=intervals.length?Math.max(...intervals.map(i=>dateNum(i.through)))+86400000:1;
 if(intervals.length)block("Displayed interval axis: "+new Date(start).toISOString().slice(0,10)+" → "+new Date(end-86400000).toISOString().slice(0,10)+" (section-local date axis)",15,t.muted);
 if(o.layout==="BARS")block("Bar scale: 0–"+barMax+" in this section; exact values are printed.",15,t.muted);
 for(const r of o.rows){
  rule();block(r.ref+" · "+r.title,20,t.text,true);
  block(r.group+" · "+human(r.review),15,r.review==="REQUIRED"?t.warning:t.muted,true);
  // Version 2 only: model-specific static graphics. V1 paths and metadata stay unchanged.
  if(o.rendererVersion===2&&r.matrix){
   const slotLabel=(s:string)=>s.replaceAll("_"," ");
   const safeBlock=(x:number,top:number,w:number,h:number,m:{label:string;state:string})=>{
    const n=Math.max(6,Math.floor((w-24)/14)),ls=[...wrapText(slotLabel(m.label),n),...wrapText(m.state,n)];
    if(ls.length*21+18>h)throw Error("Model diagram text exceeds bounded slot. Choose fewer or shorter assessments.");
    rect(x,top,w,h,t.panel,t.border);ls.forEach((v,i)=>text(x+12,top+24+i*21,v,i===0?15:16,i===0?t.accent:t.text,i===0));
   };
   if(o.layout==="DIAMOND"){
    const h=136,w=Math.floor(inner*.29),center=pad+inner/2,top=y,mid=top+h+35,bottom=mid+h+35;
    const positions=[[center-w/2,top],[pad,mid],[pad+inner-w,mid],[center-w/2,bottom]];
    for(const [x,yy] of positions)parts.push('<path d="M '+center+' '+(mid+h/2)+' L '+(x+w/2)+' '+(yy+h/2)+'" stroke="'+t.border+'" stroke-width="2" fill="none"/>');
    r.matrix.forEach((m,i)=>safeBlock(positions[i][0],positions[i][1],w,h,m));y=bottom+h+10;
   }else if(o.layout==="CHAIN"){
    const h=164,w=Math.floor(inner/7)-6;
    r.matrix.forEach((m,i)=>safeBlock(pad+i*(w+6),y,w,h,m));y+=h+10;
   }else if(o.layout==="PYRAMID"){
    const center=pad+inner/2,h=76;
    r.matrix.forEach((m,i)=>{const w=Math.round(inner*(.40+i*.12));safeBlock(center-w/2,y,w,h,m);y+=h+4;});y+=6;
   }
  }
  if(r.count!==undefined&&o.layout==="BARS"){rect(pad,y,inner,24,t.panel,t.border);if(r.count>0)rect(pad,y,inner*r.count/barMax,24,t.accent);y+=29;block("Count: "+r.count,16,t.text,true);}
  if(r.matrix&&o.layout==="MATRIX"){
   const n=r.matrix.length,cellWidth=inner/Math.max(1,n),top=y;
   const cellLines=r.matrix.map(m=>({head:wrapText(m.label,Math.max(4,Math.floor((cellWidth-16)/13))),body:wrapText(m.state,Math.max(4,Math.floor((cellWidth-16)/13)))}));
   const h=Math.max(48,...cellLines.map(c=>(c.head.length+c.body.length)*20+22));
   r.matrix.forEach((m,i)=>{const x=pad+i*cellWidth;rect(x,top,cellWidth-4,h,t.panel,t.border);let yy=top+20;for(const l of cellLines[i].head){text(x+8,yy,l,14,t.muted);yy+=20;}const color=m.state.startsWith("I")?t.negative:m.state.startsWith("C")?t.positive:m.state.startsWith("?")?t.unknown:t.text;for(const l of cellLines[i].body){text(x+8,yy,l,16,color,true);yy+=20;}});y+=h+6;
  }
  if(r.relation&&o.layout==="RELATIONSHIPS"){
   const top=y,w=(inner-230)/2,from=wrapText(r.relation.from,Math.floor((w-24)/14)),to=wrapText(r.relation.to,Math.floor((w-24)/14)),role=wrapText(human(r.relation.role),14),h=Math.max(72,(Math.max(from.length,to.length,role.length)+1)*22);
   rect(pad,top,w,h,t.panel,t.border);rect(pad+w+230,top,w,h,t.panel,t.border);
   from.forEach((l,i)=>text(pad+12,top+24+i*22,l,16,t.text));to.forEach((l,i)=>text(pad+w+242,top+24+i*22,l,16,t.text));
   const a=pad+w+8,b=pad+w+222,mid=top+h-16;parts.push('<path d="M '+a+' '+mid+' L '+b+' '+mid+' L '+(b-10)+' '+(mid-7)+' M '+b+' '+mid+' L '+(b-10)+' '+(mid+7)+'" stroke="'+t.accent+'" stroke-width="2" fill="none"/>');role.forEach((l,i)=>text(a+8,top+18+i*19,l,13,t.muted,true));y+=h+6;
  }
  if(r.interval&&o.layout==="TIMELINE"){
   const left=inner*(dateNum(r.interval.from)-start)/(end-start),right=inner*(dateNum(r.interval.through)+86400000-start)/(end-start);
   rect(pad,y,inner,24,t.panel,t.border);
   if(r.interval.eventOnly){parts.push('<circle cx="'+(pad+(left+right)/2)+'" cy="'+(y+12)+'" r="7" fill="'+t.accent+'"/>');}
   else rect(pad+left,y,Math.max(2,right-left),24,t.accent);
   y+=29;block(r.interval.from+" → "+r.interval.through+(r.interval.eventOnly?" · event only":" · documented window"),15,t.muted);
  }
  for(const f of r.fields)block(f.label+": "+f.value,15);
  if(r.dependencies.length){block("Pinned / current dependency references",15,t.accent,true);for(const f of r.dependencies)block(f.label+": "+f.value,14,t.muted);}
  if(y>MAX_EXPORT_HEIGHT-200)throw Error("Selected section exceeds the safe visual size. Exclude other records or choose a smaller section; no records were cropped.");
 }
 rule();block("Excluded references and reasons",18,t.accent,true);
 if(!o.excluded.length)block("None",15);else for(const g of groups(o))block(human(g.reason)+" ("+g.refs.length+"): "+g.refs.join(", "),14,t.muted);
 block("End of section · "+o.outputId,13,t.muted);
 const height=Math.ceil(y+pad);
 if(height>MAX_EXPORT_HEIGHT)throw Error("Output metadata exceeds the safe visual size. Reduce the selected scope; no content was cropped.");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-labelledby="out-title out-desc"><title id="out-title">'+escape(o.title)+'</title><desc id="out-desc">'+escape(o.accessibleSummary)+'</desc><rect width="'+width+'" height="'+height+'" fill="'+t.background+'"/>'+parts.join("")+'</svg>';
 return {svg,width,height};
}
export function renderJson(input:AnalyticalOutput){return JSON.stringify(safe(input),null,2)+"\n";}
export function renderHtml(input:AnalyticalOutput){
 const o=safe(input),t=outputThemes[o.appearance],e=escape;
 const dl=(fs:readonly (readonly string[])[])=>"<dl>"+fs.map(([k,v])=>"<dt>"+e(k)+"</dt><dd>"+e(v)+"</dd>").join("")+"</dl>";
 const list=(items:string[])=>"<ul>"+items.map(s=>"<li>"+e(s)+"</li>").join("")+"</ul>";
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+e(o.title)+'</title><style>body{background:'+t.background+';color:'+t.text+';font:16px/1.5 system-ui,sans-serif;max-width:76rem;margin:auto;padding:1.5rem;overflow-wrap:anywhere}dt{font-weight:bold;color:'+t.accent+'}dd{margin:0 0 .65rem;white-space:pre-wrap}article,section{border-bottom:1px solid '+t.border+';padding:1rem 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid '+t.border+';padding:.5rem;text-align:left}caption{text-align:left;font-weight:bold}h1,h2,h3{line-height:1.2}</style></head><body><main><h1>'+e(o.title)+'</h1><p>'+e(o.accessibleSummary)+'</p><section><h2>Output metadata</h2>'+dl(metadata(o))+'</section><section><h2>Legend</h2>'+list(o.legend)+'<h2>Warnings and limitations</h2>'+list([...o.warnings,...o.limitations])+'</section><section><h2>Selected analytical records</h2>'+o.rows.map(r=>'<article><h3>'+e(r.ref+" · "+r.title)+'</h3><p>'+e(r.group+" · "+human(r.review))+'</p>'+(r.count!==undefined?'<p>Count: '+r.count+'</p>':'')+(r.matrix?'<table><caption>Matrix assessment</caption><thead><tr><th scope="col">Column</th><th scope="col">State</th></tr></thead><tbody>'+r.matrix.map(c=>'<tr><th scope="row">'+e(c.label)+'</th><td>'+e(c.state)+'</td></tr>').join("")+'</tbody></table>':'')+(r.relation?'<p>'+e(r.relation.from+" → "+r.relation.role+" → "+r.relation.to)+'</p>':'')+(r.interval?'<p>'+e(r.interval.from+" → "+r.interval.through+(r.interval.eventOnly?" · event only":" · documented window"))+'</p>':'')+dl(r.fields.map(f=>[f.label,f.value]))+'<h4>Dependency references</h4>'+dl(r.dependencies.map(f=>[f.label,f.value]))+'</article>').join("")+'</section><section><h2>Excluded references and reasons</h2>'+(o.excluded.length?list(groups(o).map(g=>human(g.reason)+" ("+g.refs.length+"): "+g.refs.join(", "))):'<p>None</p>')+'</section></main></body></html>';
}
export async function svgToPng(svg:string,width:number,height:number):Promise<Blob>{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||width>MAX_EXPORT_WIDTH||height<1||height>MAX_EXPORT_HEIGHT)throw Error("Unsafe image dimensions.");
 const url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
 try{
  const image=new Image();image.src=url;await image.decode();
  if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error("SVG dimensions did not reconcile.");
  const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("PNG rendering is unavailable in this browser.");
  try{ctx.drawImage(image,0,0,width,height);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("PNG encoding failed.")),"image/png"));const header=new Uint8Array(await blob.slice(0,8).arrayBuffer());if(header.join(",")!=="137,80,78,71,13,10,26,10"||blob.size<=8)throw Error("Invalid PNG output.");return blob;}finally{canvas.width=0;canvas.height=0;}
 }finally{URL.revokeObjectURL(url);}
}
