import Link from "next/link";
import {notFound} from "next/navigation";
import {PyramidBoard} from "@/components/analysis/structured/visual/pyramid-board";
import {pyramidFixture} from "@/lib/analysis/structured/visual/pyramid-demo";
import {KillChainBoard} from "@/components/analysis/structured/visual/kill-chain-board";
import {killChainFixture} from "@/lib/analysis/structured/visual/kill-chain-demo";
import {DiamondNetworkBoard} from "@/components/analysis/structured/visual/diamond-network-board";
import {networkFixture} from "@/lib/analysis/structured/visual/diamond-network-demo";
import {DiamondBoard} from "@/components/analysis/structured/visual/diamond-board";
import {fixture as diamondFixture} from "@/lib/analysis/structured/visual/diamond-demo";
import {HistoryPreviewDemo} from "@/components/analysis/structured/visual/history-preview-demo";
import {OverviewPreviewDemo} from "@/components/analysis/structured/visual/overview-preview-demo";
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
 const demos=[["A · Shared workbench","?generic=1"],["B · Brainstorming",""],["C · KAC","?method=kac"],["D · QIC","?method=qic"],["E · ACH","?method=ach"],["F · ISC","?method=isc"],["G · Judgment map","?method=judgment"],["H · Investigation overview","?method=overview"],["I · Output Studio","?method=studio"],["J · History & Frozen outputs","?method=history"],["3.3B · Diamond","?method=diamond"],["3.3C · Diamond Network","?method=diamond-network"],["3.3D · Kill Chain","?method=kill-chain"],["3.3E · Pyramid of Pain","?method=pyramid"]];
 return <><nav aria-label="Preview demo index" className="mx-auto max-w-[1550px] px-3 pt-3 sm:px-5"><div className="card flex flex-wrap items-center gap-2"><strong className="text-xs text-stone-400">PREVIEW-3.1 demos</strong>{demos.map(([name,query])=><Link className="citem-button-ghost" href={"/preview31-demo"+query} key={name}>{name}</Link>)}</div></nav>
 {q.method==="pyramid"?<main className="mx-auto max-w-[1050px] min-w-0 p-3 sm:p-5 space-y-3"><header className="card"><h1 className="text-xl font-semibold">OPERATION NIGHT OWL · Pyramid of Pain</h1><p className="text-sm text-stone-400">Synthetic, read-only demonstration. All records are invented and no database writes occur.</p></header><PyramidBoard data={pyramidFixture().data} links={{}}/></main>:q.method==="kill-chain"?<main className="mx-auto max-w-[1050px] min-w-0 p-3 sm:p-5 space-y-3"><header className="card"><h1 className="text-xl font-semibold">OPERATION NIGHT OWL · Cyber Kill Chain</h1><p className="text-sm text-stone-400">Synthetic, read-only demonstration. All records are invented and no database writes occur.</p></header><KillChainBoard data={killChainFixture().data} links={{}} comparison={killChainFixture().comparison}/></main>:q.method==="diamond-network"?<main className="mx-auto max-w-[1050px] min-w-0 p-3 sm:p-5 space-y-3"><header className="card"><h1 className="text-xl font-semibold">OPERATION NIGHT OWL · Diamond Network</h1><p className="text-sm text-stone-400">Synthetic, read-only demonstration. All records are invented and no database writes occur.</p></header><DiamondNetworkBoard data={networkFixture().data} links={{}}/></main>:q.method==="diamond"?<main className="mx-auto max-w-[1050px] min-w-0 p-3 sm:p-5 space-y-3"><header className="card"><h1 className="text-xl font-semibold">OPERATION NIGHT OWL · Diamond Model</h1><p className="text-sm text-stone-400">Synthetic, read-only demonstration. All records are invented and no database writes occur.</p></header><DiamondBoard data={diamondFixture().data} links={{}}/></main>:q.method==="history"?<HistoryPreviewDemo/>:q.method==="studio"?<section className="mx-auto max-w-[1000px] p-4"><div className="card space-y-3"><h1 className="font-semibold text-2xl">Visual Output Studio · Synthetic demos</h1><p className="text-sm">Select a method to create and download real SVG, PNG, JSON and accessible HTML from its synthetic projection.</p><div className="grid gap-2 sm:grid-cols-2">{([["Brainstorming",""],["Key Assumptions","method=kac&"],["Information Quality","method=qic&"],["Competing Hypotheses","method=ach&"],["Indicators & Signposts","method=isc&"],["Analytical Judgments","method=judgment&"]] as const).map(([name,query])=><Link className="citem-button-ghost" key={name} href={"/preview31-demo?"+query+"workspace=output"}>{name} · Create output</Link>)}</div></div></section>:q.method==="overview"?<OverviewPreviewDemo/>:q.method==="judgment"?<JudgmentPreviewDemo mode={mode}/>:q.method==="isc"?<IscPreviewDemo mode={mode}/>:q.method==="ach"?<AchPreviewDemo mode={mode}/>:q.method==="qic"?<QicPreviewDemo mode={mode}/>:q.method==="kac"?<KacPreviewDemo mode={mode}/>:<PreviewDemo mode={mode} generic={q.generic==="1"}/>}</>;
}
