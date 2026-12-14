import { describe, expect, it } from "vitest";
import { earlyFromEdge } from "../src/components/ds-group-editor";
import { defaultUntil, fmtMinutes, isoToZoned, TEMPORARY_MAX_MIN, PAUSE_MAX_MIN, timedEnd, timedParams, timedProblem, zonedToIso } from "../src/timed";

const TZ = "Europe/Berlin";
const NOW = "2026-12-31T20:10:00.000Z"; // 21:10 Ortszeit

describe("Vorübergehend/Pause: Zeitpunkte", () => {
  it("Ortszeit der Installation → absoluter Zeitpunkt (Winter- und Sommerzeit)", () => {
    expect(zonedToIso("2027-01-01", "03:00", TZ)).toBe("2027-01-01T02:00:00.000Z");
    expect(zonedToIso("2026-07-01", "03:00", TZ)).toBe("2026-07-01T01:00:00.000Z");
    expect(zonedToIso("2026-12-12", "18:00", "America/New_York")).toBe("2026-12-12T23:00:00.000Z");
  });

  it("Umstellungstag: Zeit vor und nach der Umstellung", () => {
    expect(zonedToIso("2026-03-29", "01:30", TZ)).toBe("2026-03-29T00:30:00.000Z");
    expect(zonedToIso("2026-03-29", "04:00", TZ)).toBe("2026-03-29T02:00:00.000Z");
  });

  it("Rückweg: Instant → Ortsdatum/-zeit", () => {
    expect(isoToZoned("2027-01-01T02:00:00Z", TZ)).toEqual({ date: "2027-01-01", time: "03:00" });
  });

  it("Vorschlag „bis“: drei Stunden später, volle Stunde", () => {
    expect(defaultUntil(NOW, TZ)).toEqual({ date: "2027-01-01", time: "00:00" });
  });

  it("Silvester bis 03:00 → until mit absolutem Zeitpunkt", () => {
    expect(timedParams({ kind: "until", date: "2027-01-01", time: "03:00" }, TZ)).toEqual({ until: "2027-01-01T02:00:00.000Z" });
    expect(timedEnd({ kind: "until", date: "2027-01-01", time: "03:00" }, NOW, TZ)).toBe("2027-01-01T02:00:00.000Z");
  });

  it("für X min / Tage / Tagesanbruch → passende Parameter", () => {
    expect(timedParams({ kind: "for", minutes: 5 })).toEqual({ duration_s: 300 });
    expect(timedParams({ kind: "days", days: 3 })).toEqual({ duration_s: 259200 });
    expect(timedParams({ kind: "dawn" })).toEqual({ until_dawn: true });
    expect(timedEnd({ kind: "for", minutes: 90 }, NOW, TZ)).toBe("2026-12-31T21:40:00.000Z");
    expect(timedEnd({ kind: "dawn" }, NOW, TZ)).toBeNull();
  });

  it("Prüfung vor dem Senden wie im Backend", () => {
    expect(timedProblem({ kind: "until", date: "2026-12-31", time: "21:00" }, NOW, TZ, TEMPORARY_MAX_MIN)).toBe("until_in_past");
    expect(timedProblem({ kind: "until", date: "", time: "21:00" }, NOW, TZ, TEMPORARY_MAX_MIN)).toBe("until_missing");
    expect(timedProblem({ kind: "until", date: "2027-02-01", time: "21:00" }, NOW, TZ, TEMPORARY_MAX_MIN)).toBe("too_far");
    expect(timedProblem({ kind: "until", date: "2027-02-01", time: "21:00" }, NOW, TZ, PAUSE_MAX_MIN)).toBeNull();
    expect(timedProblem({ kind: "for", minutes: 0 }, NOW, TZ, TEMPORARY_MAX_MIN)).toBe("duration_invalid");
    expect(timedProblem({ kind: "for", minutes: 30 }, NOW, TZ, TEMPORARY_MAX_MIN)).toBeNull();
    expect(timedProblem({ kind: "days", days: 7 }, NOW, TZ, PAUSE_MAX_MIN)).toBeNull();
  });

  it("Dauer kurz und lesbar", () => {
    expect(fmtMinutes(5)).toBe("5\u00a0min");
    expect(fmtMinutes(60)).toBe("1\u00a0h");
    expect(fmtMinutes(90)).toBe("1\u00a0h 30\u00a0min");
    expect(fmtMinutes(2160)).toBe("36\u00a0h");
  });
});

describe("Untergruppe: frühes Ende wie Fenstergrenzen", () => {
  it("Sonne ± min und Uhrzeit", () => {
    expect(earlyFromEdge({ type: "sun", event: "sunset", offset_min: -30, not_before: null, not_after: null })).toEqual({ type: "sun", event: "sunset", offset_min: -30 });
    expect(earlyFromEdge({ type: "time", time: "22:15", not_before: null, not_after: null })).toEqual({ type: "time", time: "22:15" });
  });
});
