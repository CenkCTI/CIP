"use client";

import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from "@xyflow/react";
import type { VisualEdge, VisualRecord } from "@/lib/analysis/structured/visual/projection";

export default function RelationshipGraph({records,links,selected,onSelect}:{records:VisualRecord[];links:VisualEdge[];selected:string|null;onSelect:(id:string)=>void}) {
  const nodes:Node[]=records.map((record,index)=>({
    id:record.id,
    position:{x:(index%3)*270,y:Math.floor(index/3)*130},
    data:{label:record.kind.replaceAll("_"," ")+" · "+record.title.slice(0,80)},
    selected:record.id===selected,
    style:{width:230,minHeight:65,whiteSpace:"normal",overflowWrap:"anywhere",background:record.id===selected?"#55441f":"#263124",color:"#f2f1e8",border:record.id===selected?"2px solid #e6b45e":"1px solid #697963",fontSize:12},
  }));
  const edges:Edge[]=links.map((link,index)=>({
    id:String(index),source:link.from,target:link.to,label:link.role.replaceAll("_"," "),
    labelStyle:{fontSize:10,fill:"#f2f1e8"},labelBgStyle:{fill:"#20251f"},labelBgPadding:[4,3],
    markerEnd:{type:MarkerType.ArrowClosed,color:"#a6aa98"},style:{stroke:"#a6aa98"},
  }));
  if(!nodes.length)return <p className="text-sm text-stone-400">No records in this graph scope.</p>;
  return <div className="h-[440px] min-w-0 overflow-hidden rounded border border-stone-700" aria-label="Explicit relationship graph">
    <ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{padding:.2,maxZoom:1}} colorMode="dark"
      minZoom={.12} maxZoom={2} nodesDraggable={false} nodesConnectable={false} edgesFocusable={false}
      deleteKeyCode={null} onNodeClick={(_,node)=>onSelect(node.id)}
      onNodeDoubleClick={(_,node)=>onSelect(node.id)} onSelectionChange={({nodes:chosen})=>{if(chosen.length===1&&chosen[0].id!==selected)onSelect(chosen[0].id);}}>
      <Background/><Controls showInteractive={false}/>
    </ReactFlow>
  </div>;
}
