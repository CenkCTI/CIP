import { beforeEach, describe, expect, it, vi } from "vitest";

const { nodeGet } = vi.hoisted(() => ({ nodeGet: vi.fn() }));
vi.mock("./client", () => ({ nodeGet }));

import { CORE_GLOBAL_MEASUREMENTS, getNodeComparisons, getNodeMeasurements, getNodeRoutingMeasurements, getNodeRoutingStatus, getNodeSourceStatus } from "./queries";
import { ROUTING_MEASUREMENTS } from "./routing";

describe("BAYKUSH Node global query ownership boundary", () => {
  beforeEach(() => nodeGet.mockReset().mockResolvedValue({apiVersion:"v1",generatedAt:"2026-08-13T00:00:00.000Z",data:[]}));

  it("requests daily points rather than hourly for 30D and preserves all core metrics", async () => {
    const now=new Date("2026-12-02T15:00:00.000Z");
    await getNodeMeasurements("30d",now);
    expect(nodeGet).toHaveBeenCalledTimes(2);
    const paths=(nodeGet.mock.calls as [string,...unknown[]][]).map(([path])=>path);
    const keys=paths.flatMap(path=>new URL(path,"https://node.invalid").searchParams.getAll("measurementKey"));
    expect(new Set(keys)).toEqual(new Set(CORE_GLOBAL_MEASUREMENTS));
    for(const [index,path] of paths.entries()){
      const parsed=new URL(path,"https://node.invalid");
      expect(parsed.searchParams.get("resolution")).toBe("DAY");
      expect(nodeGet.mock.calls[index]?.[2]).toMatchObject({timeoutMs:18000,revalidate:60});
    }
    await getNodeSourceStatus("30d",now);
    expect(nodeGet.mock.calls[2]?.[2]).toMatchObject({timeoutMs:18000,revalidate:20});
  });

  it("defers 30D comparisons without spending shared Node request budget", async () => {
    const result=await getNodeComparisons("30d",new Date("2026-12-02T15:00:00.000Z"));
    expect(result.data).toEqual([]);
    expect(result.unavailableMeasurementKeys).toHaveLength(CORE_GLOBAL_MEASUREMENTS.length);
    expect(nodeGet).not.toHaveBeenCalled();
  });

  it("uses stable minute-aligned Node ranges for repeated default-time reads", async () => {
    const clock = vi.spyOn(Date, "now");
    try {
      clock.mockReturnValue(Date.parse("2026-08-13T12:00:05.000Z"));
      await getNodeSourceStatus("24h");
      clock.mockReturnValue(Date.parse("2026-08-13T12:00:45.000Z"));
      await getNodeSourceStatus("24h");
      expect(nodeGet.mock.calls[0]?.[0]).toBe(nodeGet.mock.calls[1]?.[0]);
      expect(nodeGet.mock.calls[0]?.[0]).toContain("2026-08-13T12%3A00%3A00.000Z");
      clock.mockReturnValue(Date.parse("2026-08-13T12:01:01.000Z"));
      await getNodeSourceStatus("24h");
      expect(nodeGet.mock.calls[2]?.[0]).not.toBe(nodeGet.mock.calls[1]?.[0]);
    } finally {
      clock.mockRestore();
    }
  });

  it("keeps core and routing measurements in independent bounded failure domains", async () => {
    const userId="11111111-1111-4111-8111-111111111111";const now=new Date("2026-08-13T12:00:00.000Z");
    await getNodeSourceStatus("24h",now);await getNodeMeasurements("24h",now);await getNodeRoutingMeasurements("24h",now);
    expect(nodeGet).toHaveBeenCalledTimes(4);
    for(const [path] of nodeGet.mock.calls as [string,...unknown[]][]){expect(path).not.toContain(userId);expect(path).not.toMatch(/(?:owner|user)(?:Id|_id)?=/i);}
    expect(nodeGet.mock.calls[0]?.[0]).toMatch(/^\/v1\/sources\/status\?from=/);
    const paths=(nodeGet.mock.calls.slice(1) as [string,...unknown[]][]).map(([path])=>path);
    const corePaths=paths.slice(0,2),routingPaths=paths.slice(2);
    expect(corePaths).toHaveLength(2);expect(routingPaths).toHaveLength(1);
    const coreKeys=corePaths.flatMap(path=>new URL(path,"https://node.invalid").searchParams.getAll("measurementKey"));
    const routingKeys=routingPaths.flatMap(path=>new URL(path,"https://node.invalid").searchParams.getAll("measurementKey"));
    expect(new Set(coreKeys)).toEqual(new Set(CORE_GLOBAL_MEASUREMENTS));
    expect(new Set(routingKeys)).toEqual(new Set(ROUTING_MEASUREMENTS));
    for(const path of paths){const url=new URL(path,"https://node.invalid");expect(url.searchParams.getAll("measurementKey").length).toBeLessThanOrEqual(8);expect(url.searchParams.get("resolution")).toBe("AUTO");}
  });

  it("merges core batches while routing remains a separate request", async()=>{
    nodeGet.mockResolvedValueOnce({apiVersion:"v1",generatedAt:"2026-08-13T12:00:01.000Z",data:[{measurement:{measurementKey:"batch-one"}}]}).mockResolvedValueOnce({apiVersion:"v1",generatedAt:"2026-08-13T12:00:02.000Z",data:[{measurement:{measurementKey:"batch-two"}}]});
    const result=await getNodeMeasurements("24h",new Date("2026-08-13T12:00:00.000Z"));
    expect(nodeGet).toHaveBeenCalledTimes(2);expect(result.generatedAt).toBe("2026-08-13T12:00:02.000Z");expect(result.data.map(item=>item.measurement.measurementKey)).toEqual(["batch-one","batch-two"]);expect(result.meta).toEqual({batchCount:2,maxMeasurementsPerRequest:8});
  });

  it("reads routing operational status through the existing server-only Node client",async()=>{await getNodeRoutingStatus();expect(nodeGet).toHaveBeenCalledWith("/v1/techint/routing/status",expect.anything(),{revalidate:15});});

  it("preserves partial comparisons while marking failures unknown",async()=>{
    nodeGet.mockResolvedValue({data:{measurementKey:"ok"}}).mockRejectedValueOnce(new Error("unavailable"));
    const result=await getNodeComparisons("24h",new Date("2026-08-13T12:00:00.000Z"));
    expect(result.data.length).toBeGreaterThan(0);
    expect(result.unavailableMeasurementKeys.length).toBe(1);
    expect(result).not.toEqual({data:[]});
  });
});
