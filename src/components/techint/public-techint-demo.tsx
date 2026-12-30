const lanes=[
  {name:"Vulnerability & Exploitation",metric:"Illustrative advisory publications",values:[3,5,2,6,4,7],coverage:"COMPLETE"},
  {name:"Malware & IOC",metric:"Illustrative IOC reports",values:[8,4,null,6,9,5],coverage:"PARTIAL"},
  {name:"Internet Infrastructure",metric:"Illustrative routing update messages",values:[12,9,15,11,8,13],coverage:"COMPLETE"},
] as const;
export function PublicTechintDemo(){
  return <section aria-label="Synthetic TechINT preview" className="min-w-0 space-y-4">
    <header><p className="citem-eyebrow">CİTEM / TechINT</p><h2 className="citem-section-title">Global TechINT preview</h2><p className="text-sm text-amber-200">Synthetic demonstration only — fictional observations, not live intelligence.</p><p className="text-xs text-stone-400">Six illustrative UTC hourly buckets. Separate measurement units; no combined threat total.</p></header>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{lanes.map(lane=><article key={lane.name} className="card panel-corners min-w-0 space-y-3">
      <h3 className="text-base font-semibold">{lane.name}</h3><p className="text-xs text-stone-400">{lane.metric}</p>
      <p className="text-xs text-stone-300">Example coverage: {lane.coverage}</p>
      <div aria-hidden="true" className="flex h-24 items-end gap-1 sm:gap-2">{lane.values.map((value,i)=><div key={i} className="flex h-full flex-1 items-end">{value===null?<div className="h-full w-full rounded border border-dashed border-stone-500"/>:<div className="w-full rounded-t bg-amber-500/70" style={{height:(value/Math.max(...lane.values.map(v=>v??0))*100)+"%"}}/>}</div>)}</div>
      <table className="w-full table-fixed text-xs"><caption className="text-left text-stone-400">Illustrative bucket values</caption><thead><tr><th scope="col" className="text-left">UTC hour</th><th scope="col" className="text-right">Value</th></tr></thead><tbody>{lane.values.map((value,i)=><tr key={i}><th scope="row" className="text-left font-normal">{String(i).padStart(2,"0")}:00</th><td className="text-right tabular-nums">{value??"UNKNOWN"}</td></tr>)}</tbody></table>
    </article>)}</div>
    <p className="text-xs text-stone-400">Missing buckets are unknown, not zero. Each chart uses its own scale. Example coverage does not measure source credibility. Authenticated TechINT provides actual Node observations when available.</p>
  </section>;
}
