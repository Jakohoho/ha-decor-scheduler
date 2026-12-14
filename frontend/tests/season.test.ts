import { describe, expect, it } from "vitest";
import { easterSunday, firstAdvent, nextDate, resolveDate } from "../src/season";

describe("Saison: Datum", () => {
  it("Ostersonntag und 1. Advent", () => {
    expect(easterSunday(2026)).toBe("2026-04-05");
    expect(easterSunday(2027)).toBe("2027-03-28");
    expect(firstAdvent(2026)).toBe("2026-11-29");
    expect(firstAdvent(2027)).toBe("2027-11-28");
  });
  it("fest und beweglich, nächstes Vorkommen", () => {
    expect(resolveDate({ type: "fixed", month: 2, day: 31 }, 2027)).toBe("2027-02-28");
    expect(resolveDate({ type: "movable", anchor: "easter_sunday", offset_days: 1 }, 2026)).toBe("2026-04-06");
    expect(nextDate({ type: "fixed", month: 1, day: 6 }, "2026-12-12")).toBe("2027-01-06");
    expect(nextDate({ type: "fixed", month: 12, day: 31 }, "2026-12-12")).toBe("2026-12-31");
    expect(nextDate({ type: "movable", anchor: "advent_1", offset_days: 40 }, "2026-12-12")).toBe("2027-01-08");
  });
});
