import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MeasurementDataTable } from "./measurement-data-table";
import { coverageFixture } from "./node-series-fixture";

describe("Measurement data table", () => {
  it("preserves zero, unavailable values and access to bucket details", () => {
    render(<MeasurementDataTable series={coverageFixture}/>);
    fireEvent.click(screen.getByRole("button", { name: "Show data table" }));
    const table = screen.getByRole("table");
    expect(within(table).getByRole("cell", { name: "0" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "Unavailable" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Inspect bucket/ })[1]);
    expect(screen.getByRole("region", { name: "Bucket details" })).toBeInTheDocument();
    expect(screen.getByText("No revision provenance returned.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(screen.queryByRole("region", { name: "Bucket details" })).not.toBeInTheDocument();
  });

  it("paginates without inventing a global total", () => {
    const points = Array.from({ length: 21 }, (_, i) => ({
      ...coverageFixture.points[0],
      bucketStart: new Date(Date.UTC(2026, 7, 13, i)).toISOString(),
      bucketEnd: new Date(Date.UTC(2026, 7, 13, i + 1)).toISOString(),
    }));
    render(<MeasurementDataTable series={{ ...coverageFixture, points }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Show data table" }));
    expect(screen.getByText("Showing 1–20 of 21 returned buckets")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Showing 21–21 of 21 returned buckets")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("shows a real empty state", () => {
    render(<MeasurementDataTable series={{ ...coverageFixture, points: [] }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Show data table" }));
    expect(screen.getByText("No data rows returned. Missing data is not zero.")).toBeInTheDocument();
  });
});
