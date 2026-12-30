import { describe, expect, it } from "vitest";
import { groupPlanSpans, hasPresence, isOffline, overviewPreview, presenceAffects, presenceChanges } from "../src/overview";
import type { GroupView, HistoryEntry, MemberView, PresenceDoc, PreviewDay, SubgroupDoc } from "../src/types";

const fmt = { lang: "de", tz: "Europe/Berlin" };
const window = (start: string, end: string, skipped: string | null = null) => ({ window_id: "w", start, end, skipped });
const preview = (date: string, ...windows: PreviewDay["windows"]): PreviewDay => ({ date, windows, commands: [] });

describe("Gruppenzeitplan", () => {
  it("holt den gewünschten Zukunftstag samt Nachbartagen über die Jahresgrenze", () => {
    expect(overviewPreview("2027-01-02")).toEqual({ date: "2026-12-31", days: 4 });
  });

  it("schneidet Übernachtfenster am lokalen Kalendertag ab und vereinigt Überlappungen", () => {
    const day = "2026-12-16";
    const days = [
      preview("2026-12-14", window("2026-12-14T20:00:00+01:00", "2026-12-15T02:00:00+01:00")),
      preview("2026-12-15", window("2026-12-15T22:00:00+01:00", "2026-12-16T02:00:00+01:00")),
      preview(day, window("2026-12-16T01:30:00+01:00", "2026-12-16T03:00:00+01:00"),
        window("2026-12-16T19:00:00+01:00", "2026-12-17T05:00:00+01:00"),
        window("2026-12-16T05:00:00+01:00", "2026-12-16T06:00:00+01:00", "weekday")),
      preview("2026-12-17", window("2026-12-17T06:00:00+01:00", "2026-12-17T08:00:00+01:00")),
    ];
    expect(groupPlanSpans(days, day, fmt)).toEqual([{ from: 0, to: 180 }, { from: 1140, to: 1440 }]);
  });

  it("kann einen Gruppenplan ohne Geräte anzeigen", () => {
    const day = "2026-12-25";
    expect(groupPlanSpans([preview(day, window(day + "T18:00:00+01:00", day + "T21:00:00+01:00"))], day, fmt))
      .toEqual([{ from: 1080, to: 1260 }]);
  });
});

describe("Anwesenheit in der Übersicht", () => {
  const presence = (mode: PresenceDoc["mode"]): PresenceDoc => ({ mode, early_off_at: null, sources: [] });
  const group = (mode: PresenceDoc["mode"], subgroups: SubgroupDoc[] = []): GroupView =>
    ({ config: { presence: presence(mode), subgroups } }) as GroupView;

  it("zeigt den Hinweis nur bei einer aktiven Gruppen- oder eigenen Untergruppenregel", () => {
    const subgroup: SubgroupDoc = { id: "s", name: "", excluded_windows: [], early_end: {}, presence: "own",
      presence_config: presence("early_off_when_present") };
    expect(hasPresence(group("none"))).toBe(false);
    expect(hasPresence(group("none", [{ ...subgroup, presence: "none" }]))).toBe(false);
    expect(hasPresence(group("only_when_present"))).toBe(true);
    expect(hasPresence(group("none", [subgroup]))).toBe(true);
    expect(hasPresence(group("none", [{ ...subgroup, rules_enabled: false }]))).toBe(false);
    expect(presenceAffects("early_end")).toBe(false);
    expect(presenceAffects("early_off_present")).toBe(true);
    expect(presenceAffects("away")).toBe(true);
  });

  it("filtert echte Anwesenheitsereignisse nach Gruppe und lokalem Tag", () => {
    const event = (time: string, kind: string, detail: string, group_id = "g"): HistoryEntry =>
      ({ time, group_id, member_id: "m", kind, detail });
    const on = event("2026-12-15T23:10:00Z", "command", "on:presence");
    const off = event("2026-12-16T20:00:00Z", "command", "off:early_off_time");
    const skipped = event("2026-12-16T18:00:00Z", "skipped", "away:on");
    expect(presenceChanges([
      on, off, skipped,
      event("2026-12-16T18:00:00Z", "skipped", "manual:on"),
      event("2026-12-16T18:00:00Z", "command", "on:plan:on:window"),
      event("2026-12-16T18:00:00Z", "command", "off:presence", "other"),
      event("2026-12-16T23:00:00Z", "command", "off:presence"),
    ], "g", "2026-12-16", fmt)).toEqual([
      { memberId: "m", time: off.time, kind: "off" },
      { memberId: "m", time: skipped.time, kind: "skipped" },
      { memberId: "m", time: on.time, kind: "on" },
    ]);
  });
});


it("meldet Offline-Geräte auch wenn ihr Sollzustand aus ist, aber fehlende nicht doppelt", () => {
  const member = { exists: true, state: "unavailable", decision: { target: false } } as MemberView;
  expect(isOffline(member)).toBe(true);
  expect(isOffline({ ...member, state: "unknown" })).toBe(true);
  expect(isOffline({ ...member, exists: false })).toBe(false);
  expect(isOffline({ ...member, state: "off" })).toBe(false);
});
