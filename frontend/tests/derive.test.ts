import { describe, expect, it } from "vitest";
import { byOccasion, groupCounts, groupParts, isHeld, isNoteworthy, istSpans, notices, sameTemporary, sollSpans, temporaryLines } from "../src/derive";
import { makeTranslator } from "../src/i18n";
import { executionNote } from "../src/reasons";
import type { DecorState, GroupView, HistoryEntry, MemberView, PlanEdge } from "../src/types";

const ctx = { lang: "en", tz: "Europe/Berlin" };

const member = (over: Partial<MemberView> = {}): MemberView => ({
  id: "m1", entity_id: "switch.a", decor_name: "Stern", subgroup_id: null, order: 0, name: "A", state: "on", exists: true,
  decision: { target: true, stage: 8, code: "on_schedule", until: null, notes: [], extra: [] }, override: null, temporary: null, execution: null, ...over,
});

const group = (id: string, members: MemberView[], occasion = "weihnachten"): GroupView => ({
  id, name: id, occasion, revision: 1, status: "on_schedule", automation: { enabled: true, paused_until: null, subgroups: {}, hold: null },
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

describe("temporaryLines", () => {
  const temp = (st: boolean, until: string) => ({ temporary: { state: st, until, user_id: null, restore: null } });
  const at = (m: string): string => `2026-12-11T${m}+00:00`;

  it("fasst gleiche Befehle zusammen und erkennt, wann sie für die ganze Gruppe gelten", () => {
    const g = group("g", [member({ id: "a", ...temp(true, at("18:00:05")) }), member({ id: "b", ...temp(true, at("18:00:40")) })]);
    expect(temporaryLines(g)).toEqual([{ state: true, until: at("18:00:05"), memberIds: ["a", "b"], all: true, part: null, held: false }]);
  });

  it("trennt Geräte ab, die die Automatik gerade nicht steuert", () => {
    const g = group("g", [member({ id: "a", ...temp(true, at("18:00:00")) }), member({ id: "b", subgroup_id: "s", ...temp(true, at("18:00:00")) })]);
    g.automation.subgroups = { s: false };
    expect(temporaryLines(g).map((x) => [x.memberIds, x.held, x.all])).toEqual([[["a"], false, false], [["b"], true, false]]);
    g.automation.hold = "paused";
    expect(temporaryLines(g).map((x) => [x.memberIds, x.held, x.all])).toEqual([[["a", "b"], true, true]]);
  });

  it("trennt nach Zustand und Ende, frühestes Ende zuerst", () => {
    const g = group("g", [member({ id: "a", ...temp(true, at("20:00:00")) }), member({ id: "b", ...temp(false, at("18:00:00")) }), member({ id: "c" })]);
    expect(temporaryLines(g).map((x) => [x.state, x.memberIds, x.all])).toEqual([[false, ["b"], false], [true, ["a"], false]]);
  });

  it("zählt Geräte nicht mit, die es in HA nicht mehr gibt", () => {
    const g = group("g", [member({ id: "a", ...temp(true, at("18:00:00")) }), member({ id: "weg", exists: false, state: null })]);
    expect(temporaryLines(g)[0]?.all).toBe(true);
    expect(temporaryLines(group("leer", []))).toEqual([]);
  });
});

describe("Untergruppen", () => {
  const sub = (id: string, name = id) => ({ id, name, excluded_windows: [], early_end: {}, presence: "inherit" as const });
  const withSubs = (members: MemberView[], ...ids: string[]): GroupView => {
    const g = group("g", members);
    g.config.subgroups = ids.map((id) => sub(id));
    return g;
  };

  it("groupParts: erst Geräte ohne Untergruppe, dann je Untergruppe, leere entfallen", () => {
    const g = withSubs([member({ id: "b1", subgroup_id: "b" }), member({ id: "x" }), member({ id: "a1", subgroup_id: "a" }), member({ id: "weg", subgroup_id: "gibt-es-nicht" })], "a", "leer", "b");
    expect(groupParts(g).map((p) => [p.id, p.members.map((m) => m.id)])).toEqual([[null, ["x", "weg"]], ["a", ["a1"]], ["b", ["b1"]]]);
    expect(groupParts(withSubs([member({ id: "a1", subgroup_id: "a" })], "a")).map((p) => p.id)).toEqual(["a"]);
  });

  it("isHeld: Gruppe angehalten oder Automatik der Untergruppe aus", () => {
    const g = withSubs([member()], "a", "b");
    g.automation.subgroups = { a: false, b: true };
    expect([isHeld(g, null), isHeld(g, "a"), isHeld(g, "b")]).toEqual([false, true, false]);
    g.automation.hold = "off_season";
    expect([isHeld(g, null), isHeld(g, "b")]).toEqual([true, true]);
  });

  it("temporaryLines erkennt, wenn ein Befehl genau eine Untergruppe betrifft", () => {
    const temp = { temporary: { state: true, until: "2026-12-11T18:00:00Z", user_id: null, restore: null } };
    const two = (over: Partial<MemberView>) => withSubs([member({ id: "x" }), member({ id: "a1", subgroup_id: "a", ...temp }), member({ id: "a2", subgroup_id: "a", ...over })], "a");
    expect(temporaryLines(two(temp)).map((x) => x.part)).toEqual(["a"]);
    expect(temporaryLines(two({})).map((x) => x.part)).toEqual([null]);
    expect(temporaryLines(two({ exists: false })).map((x) => x.part)).toEqual(["a"]);
  });
});

it("sameTemporary vergleicht das ganze Ende, nicht nur die Uhrzeit", () => {
  const temp = (until: string) => ({ temporary: { state: true, until, user_id: null, restore: null } });
  const two = (a: string, b: string) => group("g", [member({ id: "a", ...temp(a) }), member({ id: "b", ...temp(b) }), member({ id: "weg", exists: false })]);
  expect(sameTemporary(two("2026-12-11T12:52:05Z", "2026-12-11T12:52:40Z"))).toBe(true);
  expect(sameTemporary(two("2026-12-11T12:52:00Z", "2026-12-12T12:52:00Z"))).toBe(false);
  expect(sameTemporary(group("g", [member(), member({ id: "b", ...temp("2026-12-11T12:52:00Z") })]))).toBe(false);
  expect(sameTemporary(group("leer", []))).toBe(false);
});

it("groupCounts zählt nur schaltbare Geräte als an, alle übrigen als nicht erreichbar", () => {
  const g = group("g", [member(), member({ id: "x", exists: false }), member({ id: "u", state: "unknown" }), member({ id: "n", state: null }), member({ id: "o", state: "off" })]);
  expect(groupCounts(g)).toEqual({ on: 1, total: 5, unreachable: 3 });
});

it("Geräte ohne gültigen Zustand gelten überall gleich als nicht erreichbar", () => {
  const t = makeTranslator("de");
  for (const st of [null, "unknown", "unavailable", "standby"]) {
    const m = member({ state: st });
    expect(notices(state([group("g", [m])])).map((n) => n.kind), String(st)).toEqual(["offline"]);
    expect(isNoteworthy(member({ state: st, decision: { ...m.decision, target: null } })), String(st)).toBe(true);
    expect(executionNote(m, t), String(st)).toBe(t("exec.unavailable"));
  }
});
