import { render,screen,fireEvent } from '@testing-library/react';import { describe,expect,it } from 'vitest';import { NodeSeriesChart } from './node-series-chart';
const base={measurement:{measurementKey:'vulnerability.nvd.publications',contractVersion:'v1',calculationVersion:'v1',unit:'records',timeAxis:'PUBLISHED_AT',represents:'NVD publications',doesNotRepresent:'exploitation'},resolution:'HOUR' as const};
describe('Node coverage-aware chart',()=>{it('keeps null as a gap and real zero as a value',()=>{const {container}=render(<NodeSeriesChart series={{...base,points:[{bucketStart:'2026-08-13T00:00:00.000Z',bucketEnd:'2026-08-13T01:00:00.000Z',value:null,coverage:{status:'NO_COVERAGE',expectation:'UNKNOWN',dataAvailability:'UNAVAILABLE'},acquisitionBasis:[],bucketState:'SETTLED',revision:null,revisionId:null,calculatedAt:null,materialized:false},{bucketStart:'2026-08-13T01:00:00.000Z',bucketEnd:'2026-08-13T02:00:00.000Z',value:0,coverage:{status:'COMPLETE',expectation:'EXPECTED',dataAvailability:'AVAILABLE'},acquisitionBasis:[],bucketState:'SETTLED',revision:1,revisionId:null,calculatedAt:'2026-08-13T02:00:00.000Z',materialized:true}]}}/>);expect(screen.getByText(/unavailable \/ unproven data, not zero/i)).toBeInTheDocument();expect(container.querySelector('title')?.textContent).toMatch(/· 0 · COMPLETE/);});});

import { coverageFixture } from "./node-series-fixture";
describe("Interactive chart", () => {
  it("explores missing and partial buckets and expands", () => {
    render(<NodeSeriesChart series={coverageFixture}/>);
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "1" } });
    expect(screen.getByText(/Unavailable CVES · NO_COVERAGE/)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "2" } });
    expect(screen.getByText(/0.000001 CVES · PARTIAL/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand chart" }));
    expect(screen.getByRole("button", { name: "Collapse chart" })).toHaveAttribute("aria-expanded", "true");
  });
});
