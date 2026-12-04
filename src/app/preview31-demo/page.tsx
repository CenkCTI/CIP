import {notFound} from "next/navigation";
import {JudgmentPreviewDemo} from "@/components/analysis/structured/visual/judgment-preview-demo";
import {IscPreviewDemo} from "@/components/analysis/structured/visual/isc-preview-demo";
import {AchPreviewDemo} from "@/components/analysis/structured/visual/ach-preview-demo";
import {QicPreviewDemo} from "@/components/analysis/structured/visual/qic-preview-demo";
import {KacPreviewDemo} from "@/components/analysis/structured/visual/kac-preview-demo";
import {PreviewDemo} from "@/components/analysis/structured/visual/preview-demo";
import type {WorkspaceMode} from "@/components/analysis/structured/visual/visual-workspace";

// No production demo route, no production data, no build-time prerender of preview content.
export const dynamic="force-dynamic";
export default async function DemoPage({searchParams}:{searchParams:Promise<{workspace?:string;generic?:string;method?:string}>}){
 if(process.env.VERCEL_ENV!=="preview"&&process.env.NODE_ENV!=="development")notFound();
 const q=await searchParams;
 const mode:WorkspaceMode=q.workspace==="records"||q.workspace==="history"||q.workspace==="output"?q.workspace:"visual";
 if(q.method==="judgment")return <JudgmentPreviewDemo mode={mode}/>;
 if(q.method==="isc")return <IscPreviewDemo mode={mode}/>;
 if(q.method==="ach")return <AchPreviewDemo mode={mode}/>;
 if(q.method==="qic")return <QicPreviewDemo mode={mode}/>;
 if(q.method==="kac")return <KacPreviewDemo mode={mode}/>;
 return <PreviewDemo mode={mode} generic={q.generic==="1"}/>;
}
