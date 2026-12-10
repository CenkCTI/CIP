import Link from "next/link";
import {z} from "zod";
import {materialTypes} from "@/lib/analysis/structured/schema";
export const sendActions=[["DIAMOND","DM","Link to Diamond Event"],["CHAIN","CKC","Assign to Kill Chain Phase"],["DETECTION","POP","Create Detection Assessment"],["ACH","ACH","Add to ACH Evidence"],["COLLECTION","","Create Collection Requirement"],["JUDGMENT","","Link to Analytical Judgment"]] as const;
export function SendToAnalysis({projectId,type,recordId}:{projectId:string;type:string;recordId:string}){
 if(!z.uuid().safeParse(projectId).success||!z.uuid().safeParse(recordId).success||!materialTypes.some(t=>t===type))return null;
 const root="/projects/"+projectId+"/analysis";
 return <details className="rounded border border-stone-700 p-2 text-xs"><summary className="cursor-pointer text-amber-300">Send to Analysis</summary><p className="my-1 text-stone-400">Choose a session, confirm the existing material link, then author the assessment.</p><div className="flex flex-wrap gap-2">{sendActions.map(([intent,method,label])=><Link className="text-amber-300 underline" key={intent} href={root+"?"+new URLSearchParams({materialType:type,materialId:recordId,intent,...(method?{method,createMethod:method}:{})}).toString()}>{label}</Link>)}</div></details>;
}
