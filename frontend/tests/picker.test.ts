import { describe, expect, it } from "vitest";
import { pickOffer } from "../src/components/ds-device-picker";
import type { SearchResult } from "../src/types";

const hit = (entity_id: string, extra: Partial<SearchResult> = {}): SearchResult => ({
  entity_id,
  name: entity_id,
  area: null,
  domain: "light",
  state: "off",
  exists: true,
  assignments: [],
  ha_group_members: null,
  blocked_by_groups: [],
  line: null,
  ...extra,
});
const inGroup = (group_id: string, archived = false) => ({ group_id, group_name: group_id.toUpperCase(), member_id: "m0", decor_name: "", archived });

describe("Geräteauswahl: was ein Treffer anbietet", () => {
  it("Hinzufügen: frei → hinzufügen, andere aktive Gruppe → hierher verschieben, schon hier → Hinweis", () => {
    const have = new Set(["light.a"]);
    expect(pickOffer(hit("light.a"), "add", "g1", have).kind).toBe("mine");
    expect(pickOffer(hit("light.b"), "add", "g1", have).kind).toBe("add");
    expect(pickOffer(hit("light.c", { assignments: [inGroup("g2")] }), "add", "g1", have)).toEqual({ kind: "move", group: "G2" });
    expect(pickOffer(hit("light.d", { assignments: [inGroup("g2", true)] }), "add", "g1", have).kind).toBe("add");
    expect(pickOffer(hit("light.e", { blocked_by_groups: ["g3"] }), "add", "g1", have).kind).toBe("locked");
  });

  it("Ersetzen: nur freie Geräte (Archiv zählt nicht), nicht das bisherige", () => {
    const have = new Set(["light.alt", "light.x"]);
    expect(pickOffer(hit("light.alt"), "replace", "g1", have, "light.alt").kind).toBe("self");
    expect(pickOffer(hit("light.x"), "replace", "g1", have, "light.alt").kind).toBe("busy");
    expect(pickOffer(hit("light.y", { assignments: [inGroup("g2")] }), "replace", "g1", have, "light.alt").kind).toBe("busy");
    expect(pickOffer(hit("light.z", { assignments: [inGroup("g2", true)] }), "replace", "g1", have, "light.alt").kind).toBe("replace");
    expect(pickOffer(hit("light.w", { blocked_by_groups: ["g2"] }), "replace", "g1", have, "light.alt").kind).toBe("locked");
  });
});
