import { describe, expect, it } from "vitest";
import { addDays, dayKey, fmtDuration, fmtOffset, fmtTime, fmtWhen, minutesOfDay } from "../src/format";

const ctx = { lang: "de", tz: "Europe/Berlin" };

describe("format", () => {
  it("Uhrzeit in der Zeitzone der Installation", () => {
    expect(fmtTime("2026-12-11T17:00:00Z", ctx)).toBe("18:00");
    expect(fmtTime("2026-07-11T17:00:00Z", ctx)).toBe("19:00");
  });

  it("Tagesschlüssel und Minuten seit Mitternacht", () => {
    expect(dayKey("2026-12-11T23:30:00Z", ctx)).toBe("2026-12-12");
    expect(minutesOfDay("2026-12-11T05:07:00Z", ctx)).toBe(6 * 60 + 7);
  });

  it("Tage addieren über Monats- und Jahresgrenze", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("Zeitumstellung: Tag mit 23 Stunden", () => {
    expect(dayKey("2026-03-29T00:30:00Z", ctx)).toBe("2026-03-29");
    expect(minutesOfDay("2026-03-29T01:30:00Z", ctx)).toBe(3 * 60 + 30); // 02:xx gibt es nicht
  });

  it("Datum nur, wenn nicht heute", () => {
    expect(fmtWhen("2026-12-11T17:00:00Z", "2026-12-11", ctx).date).toBeNull();
    expect(fmtWhen("2026-12-12T17:00:00Z", "2026-12-11", ctx).date).not.toBeNull();
  });

  it("Dauer und Offset", () => {
    expect(fmtDuration(130)).toEqual({ h: 2, m: 10 });
    expect(fmtOffset(-30)).toBe("−30 min");
    expect(fmtOffset(30)).toBe("+30 min");
  });

  it("12-Stunden-Profil", () => {
    expect(fmtTime("2026-12-11T17:00:00Z", { ...ctx, lang: "en", hour12: true })).toMatch(/6:00\s?PM/);
  });
});
