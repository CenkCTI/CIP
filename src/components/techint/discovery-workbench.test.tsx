import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DiscoveryWorkbench } from "./discovery-workbench";

afterEach(cleanup);

describe("Discovery review navigation", () => {
  it("distinguishes returned empty lists from unavailable data", () => {
    render(<DiscoveryWorkbench range="24h" convergence={[]} newEntitiesUnavailable composition={[]} topMovers={[]} geographyUnavailable />);
    const navigation = screen.getByRole("navigation", { name: "Discovery review sections" });
    expect(within(navigation).getByRole("link", { name: "Convergence 0" })).toHaveAttribute("href", "#convergence");
    expect(within(navigation).getByRole("link", { name: "New entities Unknown" })).toHaveAttribute("href", "#new-entities");
    expect(within(navigation).getByRole("link", { name: "Countries Unknown" })).toHaveAttribute("href", "#geography");
    expect(within(navigation).getByText(/not global totals or unique entities/)).toBeInTheDocument();
    expect(screen.getByText("No convergence findings published for this range.")).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(2);
  });

  it("marks absent payloads unknown and exposes the selected range", () => {
    render(<DiscoveryWorkbench range="7d" />);
    const navigation = screen.getByRole("navigation", { name: "Discovery review sections" });
    expect(within(navigation).getAllByText("Unknown")).toHaveLength(5);
    expect(screen.getAllByRole("status")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "7D" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "30D" })).toHaveAttribute("href", "/techint/discovery?range=30d");
  });
});
