import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { coverageFixture } from "./node-series-fixture";
import { RoutingActivitySignals } from "./routing-activity-signals";
import { InternetInfrastructureLane } from "./internet-infrastructure-lane";
import { completeAdditiveTotal } from "@/lib/baykush-node/routing";
afterEach(cleanup);
const series={...coverageFixture,measurement:{...coverageFixture.measurement,measurementKey:"routing.ripe_ris.update_messages"}};
describe("Routing intelligence",()=>{
  it("preserves true zero and missing activity",()=>{
    render(<RoutingActivitySignals series={[{...series,points:series.points.slice(0,1)}]}/>);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable")).toHaveLength(2);
  });
  it("does not substitute older observations",()=>{
    render(<RoutingActivitySignals series={[{...series,points:series.points.slice(0,2)}]}/>);
    expect(screen.getAllByText("Unavailable")).toHaveLength(3);
    expect(screen.getByText("CVES · NO_COVERAGE")).toBeInTheDocument();
  });
  it("rejects incomplete additive totals",()=>{
    expect(completeAdditiveTotal(series)).toBeNull();
    expect(completeAdditiveTotal({...series,points:series.points.slice(0,1)})).toBe(0);
  });
  it("exposes both distinct prefix series and independent missing status",()=>{
    render(<InternetInfrastructureLane series={[]}/>);
    expect(screen.getByText("Distinct announced prefixes")).toBeInTheDocument();
    expect(screen.getByText("Distinct withdrawn prefixes")).toBeInTheDocument();
    expect(screen.getByText(/No routing status returned/)).toBeInTheDocument();
    expect(screen.getByText(/No routing measurement series returned/)).toBeInTheDocument();
    expect(screen.getByText(/Never sum these counts/)).toBeInTheDocument();
  });
});
