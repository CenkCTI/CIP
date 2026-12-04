"use client";
import {Background,Controls,MarkerType,ReactFlow,type Node,type Edge} from "@xyflow/react";
import {nodeKinds,type OverviewNode,type OverviewEdge} from "@/lib/analysis/structured/visual/overview-projection";
export default function OverviewGraph({nodes,edges,onSelect}:{nodes:OverviewNode[];edges:OverviewEdge[];onSelect:(id:string)=>void}){
 const flow:Node[]=nodes.map(n=>{const col=nodeKinds.indexOf(n.kind),row=nodes.filter(x=>x.kind===n.kind).findIndex(x=>x.id===n.id);return {id:n.id,position:{x:col*285,y:row*105},data:{label:n.kind+" · "+n.title.slice(0,120)+(n.review?" · Review Required":"")},style:{width:245,minHeight:65,whiteSpace:"normal",overflowWrap:"anywhere",background:n.kind==="SESSION"?"#3b492f":"#292e28",color:"#f2f1e8",border:n.review?"2px solid #e6b45e":"1px solid #879275",fontSize:12}};});
 const links:Edge[]=edges.map((e,i)=>({id:String(i),source:e.from,target:e.to,label:e.role.replaceAll("_"," "),markerEnd:{type:MarkerType.ArrowClosed},labelStyle:{fontSize:10,fill:"#f2f1e8"},labelBgStyle:{fill:"#20251f"},style:{stroke:e.context?"#a7a7a0":"#b3c89d",strokeDasharray:e.context?"5 5":undefined}}));
 return <div aria-label="Investigation analysis graph" className="h-[480px] min-w-0 overflow-hidden rounded border border-stone-700"><ReactFlow nodes={flow} edges={links} fitView fitViewOptions={{padding:.2,maxZoom:1}} minZoom={.05} maxZoom={2} colorMode="dark" nodesDraggable={false} nodesConnectable={false} deleteKeyCode={null} onNodeClick={(_,n)=>onSelect(n.id)}><Background/><Controls showInteractive={false}/></ReactFlow></div>;
}
