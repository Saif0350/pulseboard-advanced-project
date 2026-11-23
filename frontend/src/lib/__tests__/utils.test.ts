import { describe, expect, it } from "vitest";
import { formatMetricValue, parseServerDate } from "../utils";

describe("parseServerDate", () => {
  it("treats offset-less API timestamps as UTC", () => {
    expect(parseServerDate("2026-01-01T12:00:00").toISOString()).toBe("2026-01-01T12:00:00.000Z");
  });

  it("respects explicit offsets", () => {
    expect(parseServerDate("2026-01-01T12:00:00Z").toISOString()).toBe("2026-01-01T12:00:00.000Z");
    expect(parseServerDate("2026-01-01T12:00:00+02:00").toISOString()).toBe("2026-01-01T10:00:00.000Z");
  });
});

describe("formatMetricValue", () => {
  it("formats per metric unit", () => {
    expect(formatMetricValue("cpu_usage", 42.345)).toBe("42.3%");
    expect(formatMetricValue("latency_p99", 120.6)).toBe("121 ms");
    expect(formatMetricValue("revenue_per_min", 4.5)).toBe("$4.50");
    expect(formatMetricValue("revenue_per_min", 1615.314)).toBe("$1,615.31");
    expect(formatMetricValue("request_rate", 12)).toBe("12.0/s");
  });

  it("renders non-finite values as an em dash", () => {
    expect(formatMetricValue("cpu_usage", Number.NaN)).toBe("—");
  });
});
