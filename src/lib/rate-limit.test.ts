import { describe, expect, it } from "vitest";
import { getUtcDayStart, isQuotaExceeded } from "./rate-limit";

describe("quota helpers", () => {
  it("returns UTC midnight for the current UTC day", () => {
    const start = getUtcDayStart(new Date("2026-12-17T23:59:59.000Z"));
    expect(start.toISOString()).toBe("2026-12-17T00:00:00.000Z");
    const nextDay = getUtcDayStart(new Date("2026-12-18T00:00:00.000Z"));
    expect(nextDay.toISOString()).toBe("2026-12-18T00:00:00.000Z");
  });

  it("treats used == max as exceeded but used < max as allowed", () => {
    expect(isQuotaExceeded(19, 20)).toBe(false);
    expect(isQuotaExceeded(20, 20)).toBe(true);
    expect(isQuotaExceeded(21, 20)).toBe(true);
  });
});
