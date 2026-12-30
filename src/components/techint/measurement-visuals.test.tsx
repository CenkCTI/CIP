import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NodeComparison } from "@/lib/baykush-node/schemas";
import { coverageFixture } from "./node-series-fixture";
import { MeasurementKpi, MeasurementSparkline, PeriodComparison } from "./measurement-visuals";

const comparison: NodeComparison = {
  measurementKey: coverageFixture.measurement.measurementKey,
  current: { from: "2026-08-13T00:00:00Z", to: "2026-08-14T00:00:00Z", value: 12 },
  previous: { from: "2026-08-12T00:00:00Z", to: "2026-08-13T00:00:00Z", value: 0 },
  absoluteDelta: 12, percentChange: null, comparisonStatus: "AVAILABLE", reason: null,
};

describe("Shared TechINT measurement visuals", () => {
  it("shows a latest bucket rather than adding distinct or snapshot counts", () => {
    render(<MeasurementKpi series={coverageFixture}/>);
    expect(screen.getByText("123,456,789")).toBeInTheDocument();
    expect(screen.getByText("COMPLETE: 2")).toBeInTheDocument();
    expect(screen.getByText("PARTIAL: 1")).toBeInTheDocument();
    expect(screen.getByText("NO COVERAGE: 1")).toBeInTheDocument();
  });

  it("does not substitute older observations when the latest is unavailable", () => {
    render(<MeasurementKpi series={{ ...coverageFixture, points: coverageFixture.points.slice(0, 2) }}/>);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("CVES · NO_COVERAGE")).toBeInTheDocument();
  });

  it("breaks the trend at missing and incomplete points", () => {
    const { container } = render(<MeasurementSparkline points={coverageFixture.points}/>);
    const path = container.querySelector("path")?.getAttribute("d");
    expect(path?.match(/M/g)).toHaveLength(2);
    expect(path).not.toContain(" L");
  });

  it("does not calculate percentage change from a zero baseline", () => {
    render(<PeriodComparison comparison={comparison} unit="CVEs"/>);
    expect(screen.getByText("Absolute change: 12 CVEs")).toBeInTheDocument();
    expect(screen.getByText("Percentage change: Unavailable")).toBeInTheDocument();
  });

  it("suppresses unavailable deltas and shows the reason", () => {
    render(<PeriodComparison comparison={{ ...comparison, comparisonStatus: "INSUFFICIENT_COVERAGE", reason: "Coverage gap" }} unit="CVEs"/>);
    expect(screen.getByText("Coverage gap")).toBeInTheDocument();
    expect(screen.queryByText(/Absolute change:/)).not.toBeInTheDocument();
  });
});
