import { describe, expect, it } from "vitest";
import { formatMeasurement, formatUtc } from "./visual-format";
describe("TechINT visual formatting", () => {
  it("distinguishes zero and missing values", () => {
    expect(formatMeasurement(0)).toBe("0");
    expect(formatMeasurement(null)).toBe("Unavailable");
    expect(formatMeasurement(NaN)).toBe("Unavailable");
  });
  it("preserves small values and groups large counts", () => {
    expect(formatMeasurement(0.000001)).toBe("0.000001");
    expect(formatMeasurement(123456789)).toBe("123,456,789");
  });
  it("normalizes offsets to UTC", () => {
    expect(formatUtc("2026-08-13T02:00:00+02:00")).toBe("2026-08-13 00:00:00 UTC");
    expect(formatUtc("invalid")).toBe("Unknown time");
  });
});
