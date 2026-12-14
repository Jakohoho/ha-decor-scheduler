import { describe, expect, it } from "vitest";
import { byOccasion, groupCounts, isNoteworthy, istSpans, notices, sollSpans } from "../src/derive";
import type { DecorState, GroupView, HistoryEntry, MemberView, PlanEdge } from "../src/types";

const ctx = { lang: "en", tz: "Europe/Berlin" };

const member = (over: Partial<MemberView> = {}): MemberView => ({
  id: "m1", entity_id: "switch.a", decor_name: "Stern", subgroup_id: null, order: 0, name: "A", state: "on", exists: true,
  decision: { target: true, stage: 8, code: "on_schedule", until: null, notes: [], extra: [] }, override: null, temporary: null, execution: null, ...over,
});

const group = (id: string, members: MemberView[], occasion = "weihnachten"): GroupView => ({
  id, name: id, occasion, revision: 1, status: "on_schedule", automation: { enabled: true, paused_until: null, subgroups: {} },
  next_switch: null, last_switch: null, in_window: true, deko_on: true, members,
  config: { id, name: id, occasion, windows: [], season: null, pattern: { on: { mode: "simultaneous", interval: null, jitter_min: 0 }, off: { mode: "simultaneous", interval: null, jitter_min: 0 } }, presence: { mode: "none", early_off_at: null, sources: [] }, subgroups: [], members: [] },
  plan: { today: [], tomorrow: [] },
});

const state = (groups: GroupView[], extra: Partial<DecorState> = {}): DecorState => ({
  now: "2026-12-11T12:00:00Z", revision: 1, master: true, settings: { dawn_rule: true, history_days: 14, echo_s: 45, settle_s: 60 },
  occasions: [], templates: [], group_order: groups.map((g) => g.id), groups: Object.fromEntries(groups.map((g) => [g.id, g])), archived: {}, problems: [], conflicts: [], ...extra,
});

const edge = (time: string, st: "on" | "off"): PlanEdge => ({ time, entity_id: "switch.a", decor_name: "", state: st, window: "w" });

describe("sollSpans", () => {
  it("paart Ein/Aus am selben Tag", () => {
    const spans = sollSpans([edge("2026-12-11T16:26:00+01:00", "on"), edge("2026-12-12T01:00:00+01:00", "off")], "switch.a", "2026-12-11", ctx);
    expect(spans).toEqual([{ from: 16 * 60 + 26, to: 1440 }]);
  });

  it("Fenster über Mitternacht erscheint am Folgetag ab 0:00", () => {
    const spans = sollSpans([edge("2026-12-11T16:26:00+01:00", "on"), edge("2026-12-12T01:00:00+01:00", "off")], "switch.a", "2026-12-12", ctx);
    expect(spans).toEqual([{ from: 0, to: 60 }]);
  });

  it("ignoriert andere Geräte", () => {
    expect(sollSpans([{ ...edge("2026-12-11T10:00:00+01:00", "on"), entity_id: "switch.b" }], "switch.a", "2026-12-11", ctx)).toEqual([]);
  });
});

describe("istSpans", () => {
  const e = (time: string, detail: string, kind = "command"): HistoryEntry => ({ time, group_id: "g", member_id: "m1", kind, detail });
  it("Ist aus Schaltbefehlen, offen bis jetzt", () => {
    const spans = istSpans([e("2026-12-11T15:00:00Z", "on:plan:abend")], "m1", "2026-12-11", ctx, "2026-12-11T17:00:00Z", true);
    expect(spans).toEqual([{ from: 16 * 60, to: 18 * 60 }]);
  });

  it("Handschaltung zählt (Quelle:Zustand:Grund)", () => {
    const spans = istSpans([e("2026-12-11T10:00:00Z", "user:user1:on:switch_point", "manual_detected"), e("2026-12-11T11:00:00Z", "off:plan:x")], "m1", "2026-12-11", ctx, "2026-12-11T20:00:00Z", false);
    expect(spans).toEqual([{ from: 11 * 60, to: 12 * 60 }]);
  });

  it("Handschaltung am Gerät (Quelle ohne Benutzer)", () => {
    const spans = istSpans([e("2026-12-11T10:00:00Z", "device:on:switch_point", "manual_detected")], "m1", "2026-12-11", ctx, "2026-12-11T12:00:00Z", true);
    expect(spans).toEqual([{ from: 11 * 60, to: 13 * 60 }]);
  });

  it("vergangener Tag ohne Aus läuft bis Mitternacht", () => {
    const spans = istSpans([e("2026-12-10T20:00:00Z", "on:x")], "m1", "2026-12-10", ctx, "2026-12-11T12:00:00Z", true);
    expect(spans).toEqual([{ from: 21 * 60, to: 1440 }]);
  });
});

describe("Hinweise und Filter", () => {
  it("Fehler vor Warnung vor Info, nur belegte Fälle", () => {
    const g = group("g1", [
      member({ id: "a", entity_id: "switch.gone", exists: false }),
      member({ id: "b", state: "unavailable" }),
      member({ id: "c", execution: "failed" }),
      member({ id: "d", override: { state: true, since: "x", until: null, source: "automation", user_id: null }, decision: { target: true, stage: 4, code: "manual", until: null, notes: [], extra: [] } }),
      member({ id: "e" }),
    ]);
    const list = notices(state([g]));
    expect(list.map((n) => n.kind)).toEqual(["missing", "offline", "failed", "manual_automation"]);
    expect(list.map((n) => n.severity)).toEqual(["error", "warn", "warn", "info"]);
  });

  it("Konflikte sind Fehler", () => {
    const list = notices(state([], { conflicts: [{ group_id: "g", member_id: "m", entity_id: "switch.a", other_group_id: "h", other_member_id: "n", other_entity_id: "switch.a" }] }));
    expect(list[0]?.kind).toBe("conflict");
  });

  it("auffällig: Ist ≠ Soll, Handbetrieb, Abwesenheit, offline", () => {
    expect(isNoteworthy(member())).toBe(false);
    expect(isNoteworthy(member({ state: "off" }))).toBe(true);
    expect(isNoteworthy(member({ state: "unavailable" }))).toBe(true);
    expect(isNoteworthy(member({ decision: { target: false, stage: 7, code: "away", until: null, notes: [], extra: [] }, state: "off" }))).toBe(true);
    expect(isNoteworthy(member({ decision: { target: null, stage: 3, code: "not_controlled", until: null, notes: [], extra: [] }, state: "off" }))).toBe(false);
  });
});

describe("Gruppierung", () => {
  it("nach Anlass in Reihenfolge der ersten Nennung", () => {
    const s = state([group("a", [], "winter"), group("b", [], "weihnachten"), group("c", [], "winter")]);
    expect(byOccasion(s).map((x) => [x.occasion, x.groups.map((g) => g.id)])).toEqual([["winter", ["a", "c"]], ["weihnachten", ["b"]]]);
  });

  it("Zähler", () => {
    expect(groupCounts(group("g", [member(), member({ id: "x", state: "off" }), member({ id: "y", state: "unavailable" })]))).toEqual({ total: 3, on: 1, unreachable: 1 });
  });
});
