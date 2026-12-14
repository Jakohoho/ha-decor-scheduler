import { describe, expect, it } from "vitest";
import { namesParams, parseScopeKey, scopeKey } from "../src/names";

describe("Deko-Namen zurücksetzen: Umfang", () => {
  it("jeder Umfang ergibt eigene Parameter (Vorschau und Ausführung gleich)", () => {
    expect(namesParams("g", { kind: "group" })).toEqual({ group_id: "g" });
    expect(namesParams("g", { kind: "main" })).toEqual({ group_id: "g", only_main: true });
    expect(namesParams("g", { kind: "subgroup", id: "s" })).toEqual({ group_id: "g", subgroup_id: "s" });
    expect(namesParams("g", { kind: "member", id: "m" })).toEqual({ group_id: "g", member_id: "m" });
  });
  it("Schlüssel hin und zurück", () => {
    for (const s of [{ kind: "group" }, { kind: "main" }, { kind: "subgroup", id: "a" }, { kind: "member", id: "b" }] as const) expect(parseScopeKey(scopeKey(s))).toEqual(s);
    expect(parseScopeKey("subgroup:")).toEqual({ kind: "group" });
  });
});
