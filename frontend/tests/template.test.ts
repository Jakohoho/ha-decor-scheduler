import { describe, expect, it } from "vitest";
import { applyTemplateWindows, templateLoss } from "../src/template";
import type { GroupDoc, WindowDoc } from "../src/types";

const win = (id: string): WindowDoc => ({ id, label: "", start: { type: "time", time: "18:00" }, end: { type: "time", time: "23:00" }, end_next_day: false, weekdays: null });
const doc = (): GroupDoc =>
  ({
    windows: [win("frueh"), win("abend")],
    subgroups: [
      { id: "s1", name: "Balkon", excluded_windows: ["frueh"], early_end: { abend: { type: "before_end", minutes: 120 } }, presence: "inherit" },
      { id: "s2", name: "Flur", excluded_windows: [], early_end: { frueh: { type: "time", time: "06:00" } }, presence: "inherit" },
    ],
  }) as unknown as GroupDoc;

describe("Vorlagenwechsel", () => {
  it("gleiche Fenster-IDs: nichts fällt weg", () => {
    expect(templateLoss(doc(), [win("frueh"), win("abend")])).toEqual([]);
  });
  it("listet abgewählte Fenster und „früher aus“, deren Fenster wegfallen", () => {
    const loss = templateLoss(doc(), [win("abend")]);
    expect(loss.map((l) => `${l.subgroup_id}:${l.kind}:${l.window_id}`)).toEqual(["s1:excluded:frueh", "s2:early_end:frueh"]);
    expect(templateLoss(doc(), [win("nacht")])).toHaveLength(3);
  });
  it("anwenden entfernt verwaiste Verweise, behält gültige", () => {
    const d = doc();
    applyTemplateWindows(d, [win("abend"), { ...win(""), id: "" }], () => "neu");
    expect(d.windows.map((w) => w.id)).toEqual(["abend", "neu"]);
    expect(d.subgroups[0]?.excluded_windows).toEqual([]);
    expect(d.subgroups[0]?.early_end).toEqual({ abend: { type: "before_end", minutes: 120 } });
    expect(d.subgroups[1]?.early_end).toEqual({});
  });
});
