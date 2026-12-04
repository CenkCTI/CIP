"use client";
import {Background,Controls,MarkerType,ReactFlow,type Node,type Edge} from "@xyflow/react";
import type {QualityRow} from "@/lib/analysis/structured/visual/qic-projection";
export default function QicLineageGraph({rows,onSelect}:{rows:QualityRow[];onSelect:(id:string)=>void}){
 const unique=new Map<string,string>();
 for(const r of rows){const d=r.detail;if(d.fromAssertionId&&d.toAssertionId){unique.set(d.fromAssertionId,(d.fromSourceTitle??"Unknown source")+" · Assertion "+d.fromAssertionId.slice(0,8));unique.set(d.toAssertionId,(d.toSourceTitle??"Unknown source")+" · Assertion "+d.toAssertionId.slice(0,8));}}
 const nodes:Node[]=[...unique].map(([id,label],i)=>({id,position:{x:i%3*290,y:Math.floor(i/3)*130},data:{label},style:{width:245,minHeight:65,whiteSpace:"normal",overflowWrap:"anywhere",background:"#263124",color:"#f2f1e8",border:"1px solid #879275",fontSize:12}}));
 const edges:Edge[]=rows.filter(r=>r.detail.fromAssertionId&&r.detail.toAssertionId).map(r=>({id:r.id,source:r.detail.fromAssertionId!,target:r.detail.toAssertionId!,label:r.grade.replaceAll("_"," ")+(r.detail.reviewState==="CONTEXT_CHANGED"?" · Review context changed":""),markerEnd:{type:MarkerType.ArrowClosed},labelStyle:{fontSize:10,fill:"#f2f1e8"},labelBgStyle:{fill:"#20251f"},style:{stroke:r.detail.reviewState==="CONTEXT_CHANGED"?"#d39b8d":"#b9b9a2"}}));
 return <div className="h-[420px] min-w-0 overflow-hidden rounded border border-stone-700" aria-label="Recorded assertion lineage map"><ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{padding:.2,maxZoom:1}} minZoom={.12} maxZoom={2} colorMode="dark" nodesDraggable={false} nodesConnectable={false} deleteKeyCode={null} onEdgeClick={(_,e)=>onSelect(e.id)}><Background/><Controls showInteractive={false}/></ReactFlow></div>;
}
