"use client";
import {useActionState} from "react";
import {saveDetectionOpportunity} from "@/app/projects/[id]/detection-actions";
export function DetectionOpportunityForm({projectId,techniqueId,note,evidence}:{projectId:string;techniqueId:string;note:Record<string,unknown>|null;evidence:{id:string;title:string}[]}){
 const [state,action,pending]=useActionState(saveDetectionOpportunity.bind(null,projectId,techniqueId),{message:""});
 return <form action={action} className="space-y-2"><input type="hidden" name="revision" value={String(note?.revision??0)}/>
 {([["telemetry","Required telemetry","required_telemetry"],["idea","Detection idea","detection_idea"],["falsePositives","Potential false positives","false_positives"],["limitations","Collection limitations","collection_limitations"],["notes","Analyst notes","analyst_notes"]] as const).map(([name,label,key])=><label key={name} className="block text-sm">{label}<textarea name={name} defaultValue={String(note?.[key]??"")} className="field min-h-20" maxLength={4000} required={name==="idea"} minLength={name==="idea"?3:undefined}/></label>)}
 <label className="block text-sm">Related evidence<select className="field" name="evidence" defaultValue={String(note?.evidence_id??"")}><option value="">None selected</option>{typeof note?.evidence_id==="string"&&!evidence.some(e=>e.id===note?.evidence_id)&&<option value={String(note?.evidence_id)}>Previously selected evidence</option>}{evidence.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
 <button className="citem-button" disabled={pending}>{pending?"Saving…":"Save opportunity note"}</button>{state.message&&<p role={state.error?"alert":"status"}>{state.message}</p>}</form>;
}
