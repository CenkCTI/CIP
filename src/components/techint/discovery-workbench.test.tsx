import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DiscoveryWorkbench } from "./discovery-workbench";
import { discoveryEntityHref, EntityReviewHeader } from "./entity-review";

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

describe("Exact entity review", () => {
  it("preserves case, path, query and selected discovery range", () => {
    expect(discoveryEntityHref("URL", "https://Example.test/A?X=Y", "30d"))
      .toBe("/techint/discovery/entity/URL/https%3A%2F%2FExample.test%2FA%3FX%3DY?range=30d");
  });
  it.each([
    ["IP", "192.0.2.1", "An IP alone does not establish"],
    ["DOMAIN", "example.test", "do not establish common control"],
    ["HASH", "abc123", "does not establish execution"],
    ["URL", "https://example.test/A", "including its path and query"],
    ["CVE", "CVE-2099-1234", "does not establish exploitation"],
    ["OTHER", "ExactKey", "does not establish malicious activity"],
  ])("provides bounded review guidance for %s", (entityType, entityKey, guidance) => {
    render(<EntityReviewHeader entityType={entityType} entityKey={entityKey} range="7d" />);
    expect(screen.getByRole("heading", { name: entityKey })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(guidance))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to discovery · 7D" })).toHaveAttribute("href", "/techint/discovery?range=7d");
    expect(screen.getByText(/entity evidence is not filtered by it/)).toBeInTheDocument();
  });
});
