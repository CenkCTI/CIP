"use client";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import Link from "next/link";
import { useState } from "react";
import { formatMeasurement, formatUtc } from "./visual-format";
import { MeasurementKpi } from "./measurement-visuals";
import { MeasurementDataTable } from "./measurement-data-table";

export function NodeSeriesChart({ series }: { series: NodeMeasurementSeries }) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const points = series.points;
  const index = Math.min(selected, Math.max(0, points.length - 1));
  const active = points[index];
  const maximum = Math.max(0, ...points.map(p => p.value ?? 0)) || 1;
  const step = 720 / Math.max(1, points.length);
  return (
    <div className="min-w-0 space-y-2">
      <MeasurementKpi series={series}/>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-stone-300">{series.measurement.represents}</span>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)} className="text-xs text-amber-300">{expanded ? "Collapse chart" : "Expand chart"}</button>
      </div>
      {points.length === 0 ? <p className="text-sm text-stone-400">No buckets returned.</p> : <>
        <svg className={expanded ? "h-80 w-full" : "h-44 w-full"} viewBox="0 0 820 200" role="img" aria-label={series.measurement.measurementKey}>
          {[0, 0.5, 1].map(f => <g key={f}><line x1="96" x2="816" y1={180-f*160} y2={180-f*160} className="stroke-stone-800"/><text x="92" y={184-f*160} textAnchor="end" className="fill-stone-400 text-[10px]">{formatMeasurement(maximum*f)}</text></g>)}
          {points.map((point, i) => {
            const x = 96 + i * step + step * 0.15;
            const w = step * 0.7;
            const h = point.value === null ? 160 : Math.max(0, point.value / maximum * 160);
            const incomplete = point.coverage.status !== "COMPLETE";
            return <g key={point.bucketStart} onPointerEnter={() => setSelected(i)} onClick={() => setSelected(i)}>
              <rect x={96+i*step} y="20" width={step} height="162" fill="transparent"/>
              {point.value === 0 ? <line x1={x} x2={x+w} y1="180" y2="180" className="stroke-amber-400" strokeWidth="2"/> :
                <rect x={x} y={point.value === null ? 20 : 180-h} width={w} height={h} className={point.value === null ? "fill-none stroke-stone-500" : incomplete ? "fill-amber-500/25 stroke-amber-500" : "fill-amber-500/55"} strokeDasharray={incomplete || point.value === null ? "3 4" : undefined}/>}
              {i === index && <line x1={x+w/2} x2={x+w/2} y1="16" y2="184" className="stroke-stone-400" pointerEvents="none"/>}
              {point.value !== null && <title>{formatUtc(point.bucketStart)} · {formatMeasurement(point.value)} · {point.coverage.status}</title>}
            </g>;
          })}
        </svg>
        <div className="flex flex-wrap justify-between gap-2 text-[10px] text-stone-400"><span>{formatUtc(points[0].bucketStart)}</span><span>{formatUtc(points[points.length-1].bucketEnd)}</span></div>
        <label className="block text-xs text-stone-400">Explore bucket (arrow keys)
          <input type="range" min={0} max={Math.max(0, points.length-1)} value={index} onChange={e => setSelected(Number(e.target.value))} className="block w-full accent-amber-500" aria-valuetext={active ? formatUtc(active.bucketStart) : undefined}/>
        </label>
        {active && <div className="break-words rounded border border-stone-800 p-2 text-xs text-stone-300" aria-live="polite">{formatUtc(active.bucketStart)} – {formatUtc(active.bucketEnd)} · {formatMeasurement(active.value)} {series.measurement.unit} · {active.coverage.status} · {active.coverage.dataAvailability}</div>}
      </>}
      <div className="flex flex-wrap gap-3 text-[11px] text-stone-500">
        <span>Resolution: {series.resolution}</span><span>Unit: {series.measurement.unit}</span><span>Time axis: {series.measurement.timeAxis}</span>
        <span>Dashed buckets: unavailable / unproven data, not zero.</span><span>Outlined amber: incomplete coverage.</span>
        <span>Does not represent: {series.measurement.doesNotRepresent}</span>
      </div>
      <MeasurementDataTable series={series}/>
      <div className="flex flex-wrap gap-2 text-[11px]">{series.points.filter(point=>point.revisionId).slice(-8).map(point=><Link className="text-amber-300 hover:text-amber-200" key={point.revisionId} href={`/techint/global/provenance/${point.revisionId}?measurementKey=${encodeURIComponent(series.measurement.measurementKey)}&bucketStart=${encodeURIComponent(point.bucketStart)}&bucketEnd=${encodeURIComponent(point.bucketEnd)}&value=${point.value??''}&coverage=${encodeURIComponent(point.coverage.status)}&availability=${encodeURIComponent(point.coverage.dataAvailability)}`}>{formatUtc(point.bucketStart)} provenance</Link>)}</div>
    </div>
  );
}
