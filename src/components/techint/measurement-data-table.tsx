"use client";
import { useState } from "react";
import Link from "next/link";
import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
import { formatMeasurement, formatUtc } from "./visual-format";

type Point = NodeMeasurementSeries["points"][number];
const pageSize = 20;

export function measurementProvenanceHref(series: NodeMeasurementSeries, point: Point) {
  if (!point.revisionId) return null;
  const query = new URLSearchParams({
    measurementKey: series.measurement.measurementKey,
    bucketStart: point.bucketStart,
    bucketEnd: point.bucketEnd,
    value: String(point.value ?? ""),
    coverage: point.coverage.status,
    availability: point.coverage.dataAvailability,
  });
  return "/techint/global/provenance/" + encodeURIComponent(point.revisionId) + "?" + query.toString();
}

function BucketDetails({ series, point, onClose }: { series: NodeMeasurementSeries; point: Point; onClose: () => void }) {
  const href = measurementProvenanceHref(series, point);
  const fields: [string, string][] = [
    ["Bucket start", formatUtc(point.bucketStart)],
    ["Bucket end", formatUtc(point.bucketEnd)],
    ["Value", formatMeasurement(point.value) + " " + series.measurement.unit],
    ["Coverage", point.coverage.status],
    ["Availability", point.coverage.dataAvailability],
    ["Expectation", point.coverage.expectation],
    ["Bucket state", point.bucketState],
    ["Acquisition basis", point.acquisitionBasis == null ? "Unknown" : JSON.stringify(point.acquisitionBasis)],
    ["Materialized", point.materialized ? "Yes" : "No"],
    ["Revision", point.revision === null ? "Unavailable" : String(point.revision)],
    ["Calculated at", point.calculatedAt ? formatUtc(point.calculatedAt) : "Unavailable"],
  ];
  return <section aria-label="Bucket details" className="space-y-3 rounded border border-stone-700 bg-stone-900/60 p-3">
    <div className="flex items-center justify-between gap-2">
      <h4 className="text-sm font-semibold text-stone-200">Bucket details</h4>
      <button type="button" className="text-xs text-amber-300" onClick={onClose}>Close details</button>
    </div>
    <dl className="grid gap-2 sm:grid-cols-2 text-xs">
      {fields.map(([label, value]) => <div key={label} className="min-w-0">
        <dt className="text-stone-400">{label}</dt>
        <dd className="break-all text-stone-200">{value}</dd>
      </div>)}
    </dl>
    {href ? <Link className="text-xs text-amber-300 underline" href={href}>Open measurement provenance</Link> : <p className="text-xs text-stone-400">No revision provenance returned.</p>}
  </section>;
}

export function MeasurementDataTable({ series }: { series: NodeMeasurementSeries }) {
  const [open, setOpen] = useState(false);
  const [requestedPage, setPage] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const points = series.points;
  const pages = Math.ceil(points.length / pageSize);
  const page = Math.min(requestedPage, Math.max(0, pages - 1));
  const visible = points.slice(page * pageSize, (page + 1) * pageSize);
  const selected = points.find(point => point.bucketStart === selectedKey);
  function changePage(next: number) {
    setPage(next);
    setSelectedKey(null);
  }
  return <section className="min-w-0 space-y-3">
    <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)} className="text-xs text-amber-300 underline">
      {open ? "Hide data table" : "Show data table"}
    </button>
    {open && (points.length ? <>
      <div className="overflow-x-auto rounded border border-stone-800" role="region" aria-label="Scrollable measurement data" tabIndex={0}>
        <table className="w-full text-left text-xs text-stone-300">
          <caption className="p-2 text-left text-stone-400">Returned UTC buckets · {series.measurement.unit} · {series.measurement.represents}</caption>
          <thead className="bg-stone-900 text-stone-400"><tr>
            {["Start (UTC)", "End (UTC)", "Value", "Coverage", "Availability", "Details"].map(label => <th key={label} scope="col" className="whitespace-nowrap p-2">{label}</th>)}
          </tr></thead>
          <tbody>{visible.map(point => <tr key={point.bucketStart} className="border-t border-stone-800">
            <th scope="row" className="whitespace-nowrap p-2 font-normal">{formatUtc(point.bucketStart)}</th>
            <td className="whitespace-nowrap p-2">{formatUtc(point.bucketEnd)}</td>
            <td className="p-2 tabular-nums">{formatMeasurement(point.value)}</td>
            <td className="p-2">{point.coverage.status}</td>
            <td className="p-2">{point.coverage.dataAvailability}</td>
            <td className="p-2"><button type="button" className="text-amber-300 underline" aria-expanded={selectedKey === point.bucketStart} aria-label={"Inspect bucket " + formatUtc(point.bucketStart)} onClick={() => setSelectedKey(selectedKey === point.bucketStart ? null : point.bucketStart)}>Inspect</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
        <span>Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, points.length)} of {points.length} returned buckets</span>
        <div className="flex gap-3">
          <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)} className="text-amber-300 disabled:text-stone-600">Previous</button>
          <button type="button" disabled={page + 1 >= pages} onClick={() => changePage(page + 1)} className="text-amber-300 disabled:text-stone-600">Next</button>
        </div>
      </div>
      {selected && <BucketDetails series={series} point={selected} onClose={() => setSelectedKey(null)}/>}
    </> : <p className="text-xs text-stone-400">No data rows returned. Missing data is not zero.</p>)}
  </section>;
}
