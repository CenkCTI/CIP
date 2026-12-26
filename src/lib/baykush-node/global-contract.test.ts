import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getNodeChanges, getNodeComparisons, getNodeRecords } from "./queries";
import { COMPARABLE_MEASUREMENTS, GLOBAL_MEASUREMENTS, ROUTING_MEASUREMENTS } from "./routing";
import { nodeMeasurementEnvelopeSchema } from "./measurement-schema";
import { newEntityFindingSchema } from "./discovery-schema";

const now = new Date("2026-01-03T00:00:00.000Z");
const generatedAt = now.toISOString();
const from = "2026-01-02T00:00:00.000Z";
const previousFrom = "2026-01-01T00:00:00.000Z";

function envelope(data: unknown, meta = {}) {
  return { apiVersion: "v1", generatedAt, data, meta };
}

describe("Global TechINT analytical boundaries", () => {
  it("keeps unavailable, measured zero and partial observations distinct", () => {
    const points = [null, 0, 7].map((value, i) => ({
      bucketStart: new Date(Date.parse(from) + i * 3600000).toISOString(),
      bucketEnd: new Date(Date.parse(from) + (i + 1) * 3600000).toISOString(),
      value,
      coverage: {
        status: ["NO_COVERAGE", "COMPLETE", "PARTIAL"][i],
        expectation: "EXPECTED",
        dataAvailability: ["UNAVAILABLE", "AVAILABLE", "PARTIAL"][i],
      },
      bucketState: "SETTLED", acquisitionBasis: [], calculatedAt: null,
      revision: null, revisionId: null, materialized: false,
    }));
    const series = {
      measurement: {
        measurementKey: "vulnerability.nvd.publications", unit: "CVES",
        timeAxis: "SOURCE_PUBLISHED_TIME", contractVersion: "v1", calculationVersion: "v1",
        represents: "Publications", doesNotRepresent: "Exploitation",
      },
      resolution: "HOUR", points,
    };
    const result = nodeMeasurementEnvelopeSchema.parse(envelope([series]));
    expect(result.data[0]?.points).toEqual(points);
    expect(nodeMeasurementEnvelopeSchema.safeParse(envelope(Array(9).fill(series))).success).toBe(false);
  });

  it("retains effective date and later Node discovery time for a historical acquisition", () => {
    const finding = newEntityFindingSchema.parse({
      id: "fixture", findingKey: "history", findingType: "HISTORICAL_DISCOVERY",
      entityType: "DOMAIN", entityKey: "example.invalid", timePrecision: "DATE",
      effectiveFirstSeenDate: "2025-01-01", nodeDiscoveredAt: generatedAt,
      acquisitionBasis: "HISTORICAL_BACKFILL", policyRevisionId: "policy", calculatedAt: generatedAt,
    });
    expect(finding.effectiveFirstSeenDate).toBe("2025-01-01");
    expect(finding.nodeDiscoveredAt).toBe(generatedAt);
    expect(finding.findingType).toBe("HISTORICAL_DISCOVERY");
  });
});

describe("Global TechINT v1 reads with simulated HTTP responses", () => {
  beforeEach(() => {
    vi.stubEnv("BAYKUSH_NODE_BASE_URL", "https://node.invalid");
    vi.stubEnv("BAYKUSH_NODE_API_TOKEN", "x".repeat(32));
    vi.stubEnv("BAYKUSH_NODE_TIMEOUT_MS", "1000");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("keeps unsupported comparisons separate from failed reads and zero baselines", async () => {
    const requested: string[] = [];
    vi.stubGlobal("fetch", async (input: string) => {
      const measurementKey = new URL(input).searchParams.get("measurementKey")!;
      requested.push(measurementKey);
      if (measurementKey === "vulnerability.nvd.publications") return Response.json({});
      const unsupported = measurementKey === "exploitation.epss.scored_records";
      return Response.json(envelope({
        measurementKey, current: { from, to: generatedAt, value: unsupported ? null : 4 },
        previous: { from: previousFrom, to: from, value: unsupported ? null : 0 },
        absoluteDelta: unsupported ? null : 4, percentChange: null,
        comparisonStatus: unsupported ? "UNSUPPORTED" : "AVAILABLE",
        reason: unsupported ? "COMPARISON_VALUE_UNAVAILABLE" : null,
      }));
    });
    const result = await getNodeComparisons("24h", now);
    expect(new Set(GLOBAL_MEASUREMENTS).size).toBe(18);
    expect(requested).toHaveLength(11);
    expect(new Set(requested)).toEqual(new Set(COMPARABLE_MEASUREMENTS));
    expect(ROUTING_MEASUREMENTS.some(key => requested.includes(key))).toBe(false);
    expect(result.unavailableMeasurementKeys).toEqual(["vulnerability.nvd.publications"]);
    expect(result.data).toHaveLength(10);
    expect(result.data.find(row => row.measurementKey === "exploitation.epss.scored_records"))
      .toMatchObject({ comparisonStatus: "UNSUPPORTED", absoluteDelta: null, percentChange: null });
    expect(result.data.find(row => row.measurementKey === "vulnerability.cisa_kev.additions"))
      .toMatchObject({ comparisonStatus: "AVAILABLE", absoluteDelta: 4, percentChange: null });
  });

  it("preserves the records cursor and keeps receipt time separate from publication time", async () => {
    const record = {
      id: "row", sourceKey: "NVD_CVE", sourceRecordId: "fixture", canonicalKey: "sample",
      recordKind: "ADVISORY", entities: [], facts: [], referenceUrls: [],
      receivedAt: from, publishedAt: previousFrom,
    };
    const nextCursor = "00000000-0000-4000-8000-000000000001";
    vi.stubGlobal("fetch", async () => Response.json(envelope([record], { nextCursor, limit: 1 })));
    const page = await getNodeRecords("sourceKey=NVD_CVE&limit=1");
    expect(page.meta?.nextCursor).toBe(nextCursor);
    expect(page.data[0]).toMatchObject({ receivedAt: from, publishedAt: previousFrom });
  });

  it("retains change feed pagination and the precision of date-only facts", async () => {
    const fact = { event_date: "2026-01-02", event_time: null, numeric_value: "0" };
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json(envelope([fact], { nextCursor: "opaque", limit: 25 })));
    vi.stubGlobal("fetch", fetchMock);
    const page = await getNodeChanges("24h", now);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe("/v1/techint/changes");
    expect(Object.fromEntries(url.searchParams)).toEqual({ from, to: generatedAt, limit: "25" });
    expect(page.data[0]).toEqual(fact);
    expect(page.meta?.nextCursor).toBe("opaque");
  });
});
