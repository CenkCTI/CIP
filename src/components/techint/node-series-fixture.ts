import type { NodeMeasurementSeries } from "@/lib/baykush-node/measurement-schema";
export const coverageFixture: NodeMeasurementSeries = {
  measurement: { measurementKey: "vulnerability.nvd.publications", unit: "CVES", timeAxis: "SOURCE_PUBLISHED_TIME", contractVersion: "v1", calculationVersion: "v1", represents: "NVD publications", doesNotRepresent: "Exploitation" },
  resolution: "HOUR",
  points: [0, null, 0.000001, 123456789].map((value, index) => ({
    bucketStart: new Date(Date.UTC(2026, 7, 13, index)).toISOString(),
    bucketEnd: new Date(Date.UTC(2026, 7, 13, index + 1)).toISOString(),
    value,
    coverage: { status: value === null ? "NO_COVERAGE" : index === 2 ? "PARTIAL" : "COMPLETE", expectation: "EXPECTED", dataAvailability: value === null ? "UNAVAILABLE" : index === 2 ? "PARTIAL" : "AVAILABLE" },
    acquisitionBasis: [], bucketState: "SETTLED", revision: null, revisionId: null, calculatedAt: null, materialized: false,
  })),
};
