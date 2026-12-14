import { describe, expect, it } from "vitest";
import { parseRoute, routePath } from "../src/nav";
import { tourRoute } from "../src/demo";
import { applyEvent } from "../src/store";
import type { DecorState, GroupView } from "../src/types";

describe("Routen", () => {
  it("parst Deep-Links", () => {
    expect(parseRoute("")).toEqual({ view: "overview" });
    expect(parseRoute("/groups")).toEqual({ view: "groups" });
    expect(parseRoute("/group/abc")).toEqual({ view: "group", id: "abc" });
    expect(parseRoute("/group")).toEqual({ view: "groups" });
    expect(parseRoute("/device/switch.z14")).toEqual({ view: "device", id: "switch.z14" });
    expect(parseRoute("/nope")).toEqual({ view: "overview" });
  });

  it("baut Pfade und ist umkehrbar", () => {
    for (const r of [{ view: "overview" as const }, { view: "search" as const }, { view: "group" as const, id: "a b" }, { view: "device" as const, id: "switch.x" }]) {
      const path = routePath("/decor-scheduler", r);
      expect(parseRoute(path.replace("/decor-scheduler", ""))).toEqual(r);
    }
  });
});

const base = (): DecorState => ({
  now: "t0", revision: 1, master: true, settings: { dawn_rule: true, history_days: 14, echo_s: 45, settle_s: 60 }, occasions: [], templates: [],
  group_order: ["a"], groups: { a: { id: "a", name: "A" } as GroupView }, archived: {}, problems: [], conflicts: [],
});

describe("Stand und Deltas", () => {
  it("Snapshot ersetzt alles", () => {
    expect(applyEvent(null, { type: "snapshot", state: base() })?.revision).toBe(1);
  });

  it("Delta: geänderte Gruppen, entfernte Gruppen, übrige Schlüssel", () => {
    const next = applyEvent(base(), { type: "delta", now: "t1", revision: 2, group_order: ["b"], groups: { b: { id: "b", name: "B" } as GroupView }, removed_groups: ["a"] });
    expect(next?.revision).toBe(2);
    expect(Object.keys(next?.groups ?? {})).toEqual(["b"]);
    expect(next?.now).toBe("t1");
  });

  it("Delta ohne Stand wird ignoriert, closed ändert nichts", () => {
    expect(applyEvent(null, { type: "delta", now: "x" })).toBeNull();
    const s = base();
    expect(applyEvent(s, { type: "closed" })).toBe(s);
  });
});

describe("Rundgang: Editor-Stationen", () => {
  it("echte Gruppen: Editor der ersten Gruppe; Vorführmodus: Beispielgruppe; ohne Gruppen: Gruppenliste", () => {
    const st = { group_order: ["weg", "b", "a"], groups: { a: {}, b: {} } };
    expect(tourRoute({ view: "group", id: "demo-group" }, false, st)).toEqual({ view: "group", id: "b" });
    expect(tourRoute({ view: "group", id: "x" }, true, st)).toEqual({ view: "group", id: "demo-group" });
    expect(tourRoute({ view: "group", id: "x" }, false, { groups: {} })).toEqual({ view: "groups" });
    expect(tourRoute({ view: "overview" }, false, st)).toEqual({ view: "overview" });
  });
});
