import { describe, expect, it } from "vitest";
import { entityName, findEntities } from "../src/components/ds-entity-picker";
import type { Hass } from "../src/types";

const states: Hass["states"] = Object.fromEntries(
  ([["person.zoe", "Zoe"], ["person.alex", "Alex"], ["device_tracker.pixel", "Handy Alex"], ["binary_sensor.flur_pir", "Bewegung Flur"], ["binary_sensor.ohne_name", undefined], ["light.flur", "Licht Flur"]] as const)
    .map(([entity_id, name]) => [entity_id, { entity_id, state: "on", attributes: name ? { friendly_name: name } : {} }]),
);
const find = (domains: string[], q = ""): string[] => findEntities(states, domains, q, "de").map((x) => x.entity_id);

describe("Entitätensuche für Anwesenheit", () => {
  it("zeigt nur erlaubte Domänen, nach Name sortiert", () => {
    expect(find(["person", "device_tracker"])).toEqual(["person.alex", "device_tracker.pixel", "person.zoe"]);
  });

  it("sucht in Name und Entity-ID, alle Wörter müssen passen", () => {
    expect(find(["binary_sensor"], "FLUR beweg")).toEqual(["binary_sensor.flur_pir"]);
    expect(find(["binary_sensor"], "pir")).toEqual(["binary_sensor.flur_pir"]);
    expect(find(["binary_sensor"], "flur küche")).toEqual([]);
  });

  it("nimmt die Entity-ID auch bei leerem Namen oder unbekannter Entität", () => {
    const leer = { "person.leer": { entity_id: "person.leer", state: "home", attributes: { friendly_name: "  " } } };
    expect([entityName(leer, "person.leer"), entityName({}, "person.weg")]).toEqual(["person.leer", "person.weg"]);
  });

  it("nimmt die Entity-ID, wenn der Name fehlt", () => {
    expect(findEntities(states, ["binary_sensor"], "ohne", "de")).toEqual([{ entity_id: "binary_sensor.ohne_name", name: "binary_sensor.ohne_name" }]);
  });
});
