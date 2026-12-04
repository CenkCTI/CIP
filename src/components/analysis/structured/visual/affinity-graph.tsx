"use client";
import {ReactFlow,Background,Controls,MarkerType,type Node,type Edge} from "@xyflow/react";
import type {MapNode,MapLink} from "@/lib/analysis/structured/visual/brainstorm-projection";

export default function AffinityGraph({nodes,links,onNode}:{nodes:MapNode[];links:MapLink[];onNode:(n:MapNode)=>void}){
 const layers=["question","group","idea","conversion"];
 const flowNodes:Node[]=nodes.map(n=>{
  const layer=layers.indexOf(n.kind),index=nodes.filter(x=>x.kind===n.kind).findIndex(x=>x.id===n.id);
  return {id:n.id,position:{x:layer*300,y:index*105},data:{label:n.label.slice(0,145)},style:{width:245,minHeight:65,overflowWrap:"anywhere",whiteSpace:"normal",background:n.kind==="question"?"#55441f":"#263124",color:"#f2f1e8",border:"1px solid #879275",fontSize:12}};
 });
 const edges:Edge[]=links.map((e,i)=>({id:String(i),source:e.from,target:e.to,label:e.role.replaceAll("_"," "),markerEnd:{type:MarkerType.ArrowClosed},labelStyle:{fontSize:10,fill:"#f2f1e8"},labelBgStyle:{fill:"#20251f"},style:{stroke:e.role==="CONTAINS"?"#a0a795":e.role==="RELATED_IDEA"?"#d1ae65":"#9cc8a2",strokeDasharray:e.role==="CONTAINS"?"5 5":undefined}}));
 return <div className="h-[460px] min-w-0 overflow-hidden rounded border border-stone-700" aria-label="Interactive affinity map">
  <ReactFlow nodes={flowNodes} edges={edges} fitView fitViewOptions={{padding:.2,maxZoom:1}} minZoom={.12} maxZoom={2} colorMode="dark" nodesDraggable={false} nodesConnectable={false} deleteKeyCode={null} onNodeClick={(_,n)=>{const node=nodes.find(x=>x.id===n.id);if(node)onNode(node);}}><Background/><Controls showInteractive={false}/></ReactFlow>
 </div>;
}
