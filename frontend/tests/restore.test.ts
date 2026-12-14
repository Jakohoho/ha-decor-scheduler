import { describe, expect, it } from "vitest";
import { conflictKey, normalizeCheck, otherMember, restorePlan } from "../src/restore";
import type { ArchivedView, GroupView } from "../src/types";

const archived = {
  id: "alt",
  members: [
    { id: "m0", entity_id: "light.a", decor_name: "", subgroup_id: null },
    { id: "m1", entity_id: "light.b", decor_name: "B", subgroup_id: null },
    { id: "m2", entity_id: "light.gone", decor_name: "", subgroup_id: null },
    { id: "m3", entity_id: "light.gone2", decor_name: "", subgroup_id: null },
  ],
} as unknown as ArchivedView;
const groups = {
  stube: { id: "stube", members: [{ id: "x7", entity_id: "light.b", decor_name: "Stern", name: "B", state: "on" }] },
  hall: { id: "hall", members: [{ id: "h1", entity_id: "light.all", decor_name: "", name: "Alle", state: "off" }] },
} as unknown as Record<string, GroupView>;
const check = normalizeCheck({
  blocked: true,
  conflicts: [
    { entity_id: "light.b", member_id: "m1", group_id: "stube", group_name: "Stube", other_entity_id: "light.b" },
    { entity_id: "light.a", member_id: "m0", group_id: "hall", group_name: "Hall", other_entity_id: "light.all" },
  ],
  missing: ["light.gone", "light.gone2"],
  would_switch: [],
});

describe("Wiederherstellen: Plan", () => {
  it("offene Konflikte sperren; nichts wird vorher geändert", () => {
    const plan = restorePlan(archived, check, new Set(), {}, groups);
    expect(plan.open).toHaveLength(2);
    expect(plan.steps).toEqual([{ kind: "restore", group_id: "alt" }]);
  });

  it("„hierher verschieben“ und „entfernen“ gehen in einen atomaren Wiederherstellen-Befehl, Ersetzen folgt danach", () => {
    const moves = new Set(check.conflicts.map(conflictKey));
    const plan = restorePlan(archived, check, moves, { m2: { kind: "remove" }, m3: { kind: "replace", entity_id: "light.neu", name: "Neu" } }, groups);
    expect(plan.open).toEqual([]);
    expect(plan.steps).toEqual([
      { kind: "restore", group_id: "alt", move: [...new Set(check.conflicts.map((c) => c.member_id))], drop: ["m2"] },
      { kind: "replace_here", group_id: "alt", member_id: "m3", entity_id: "light.neu" },
    ]);
  });

  it("„behalten“ erzeugt keinen Schritt; Mitglied der anderen Gruppe mit Namen", () => {
    expect(restorePlan(archived, { ...check, conflicts: [] }, new Set(), { m2: { kind: "keep" } }, groups).steps).toHaveLength(1);
    expect(otherMember(check.conflicts[0]!, groups)).toEqual({ id: "x7", name: "Stern", on: true });
    expect(otherMember({ ...check.conflicts[0]!, group_id: "weg" }, groups)).toBeNull();
  });

  it("unvollständige Antwort wird robust gelesen", () => {
    expect(normalizeCheck(null)).toEqual({ blocked: false, conflicts: [], missing: [], would_switch: [] });
  });
});
