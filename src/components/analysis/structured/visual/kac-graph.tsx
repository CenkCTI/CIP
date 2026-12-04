"use client";
import {Background,Controls,MarkerType,ReactFlow,type Edge,type Node} from "@xyflow/react";
import type {DependencyNode,DependencyEdge} from "@/lib/analysis/structured/visual/kac-projection";
export default function KacGraph({nodes,links,onSelect}:{nodes:DependencyNode[];links:DependencyEdge[];onSelect:(id:string)=>void}){
 const flow:Node[]=nodes.map((n,i)=>({id:n.id,position:{x:i%3*300,y:Math.floor(i/3)*120},data:{label:n.kind.replaceAll("_"," ")+" · "+n.title.slice(0,110)+(n.review==="REQUIRED"?" · Review Required":"")},style:{width:260,minHeight:65,whiteSpace:"normal",overflowWrap:"anywhere",background:n.kind==="ASSUMPTION"?"#55441f":"#263124",color:"#f2f1e8",border:n.review==="REQUIRED"?"2px solid #e6b45e":"1px solid #879275",fontSize:12}}));
 const edges:Edge[]=links.map((e,i)=>({id:String(i),source:e.from,target:e.to,label:e.role.replaceAll("_"," "),markerEnd:{type:MarkerType.ArrowClosed},labelStyle:{fontSize:10,fill:"#f2f1e8"},labelBgStyle:{fill:"#20251f"},style:{stroke:e.role==="CONTRADICTING"?"#d39b8d":e.role==="SUPPORTING"?"#9cc8a2":"#b9b9a2",strokeDasharray:e.role==="SESSION_CONTAINS"?"5 5":undefined}}));
 return <div className="h-[460px] min-w-0 overflow-hidden rounded border border-stone-700" aria-label="Assumption dependency graph"><ReactFlow nodes={flow} edges={edges} fitView fitViewOptions={{padding:.2,maxZoom:1}} minZoom={.12} maxZoom={2} colorMode="dark" nodesDraggable={false} nodesConnectable={false} deleteKeyCode={null} onNodeClick={(_,n)=>onSelect(n.id)}><Background/><Controls showInteractive={false}/></ReactFlow></div>;
}
