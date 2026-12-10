"use client";
import {useState} from "react";
import {intrusionHistoryFixtures} from "@/lib/analysis/structured/visual/intrusion-history-demo";
import {historicalSource,freezePacket,defaultFreezeConfig} from "@/lib/analysis/structured/visual/history-model";
import {FrozenOutputView} from "./frozen-output-view";
export function IntrusionOutputDemo(){
 const [model,setModel]=useState(0),b=intrusionHistoryFixtures()[model],source=historicalSource(b);
 return <main className="mx-auto max-w-[1050px] min-w-0 p-3 sm:p-5 space-y-3"><header className="card"><h1 className="text-xl font-semibold">OPERATION NIGHT OWL · Intrusion Outputs</h1><p className="text-sm">Synthetic saved-revision preview. No database or live intelligence access.</p></header><label className="card block text-xs">Output model<select className="field" value={model} onChange={e=>setModel(Number(e.target.value))}><option value={0}>Diamond</option><option value={1}>Kill Chain</option><option value={2}>Pyramid of Pain</option></select></label>{source?<FrozenOutputView output={freezePacket(b,defaultFreezeConfig(source),"2026-12-10T00:00:00.000Z","36000000-0000-4000-8000-000000009999")} stored={false}/>:<p role="alert">Saved fixture unavailable</p>}</main>;
}
