import { describe, expect, it } from "vitest";
import { brightnessInput, parseColor, pruneLightProfiles, setLightMode } from "../src/components/ds-light-profiles";
import type { GroupDoc, LightPoint, MemberDoc, WindowDoc } from "../src/types";

describe("window light profiles", () => {
  it("uses the same selected channels at every point without mutating the inputs", () => {
    const points: LightPoint[] = [{ brightness: 12 }, { brightness: 78 }];
    expect(setLightMode(points, "both")).toEqual([
      { brightness: 12, rgb: [255, 255, 255] },
      { brightness: 78, rgb: [255, 255, 255] },
    ]);
    const colors: LightPoint[] = [{ brightness: 12, rgb: [0, 1, 2] }, { brightness: 78, rgb: [253, 254, 255] }];
    expect(setLightMode(colors, "rgb")).toEqual([{ rgb: [0, 1, 2] }, { rgb: [253, 254, 255] }]);
    expect(setLightMode(colors, "brightness")).toEqual(points);
    expect(points[1]).toEqual({ brightness: 78 });
    expect(colors[1]).toEqual({ brightness: 78, rgb: [253, 254, 255] });
  });

  it("clamps brightness to whole percentages and preserves the previous value for blank input", () => {
    expect(brightnessInput("0", 30)).toBe(1);
    expect(brightnessInput("101", 30)).toBe(100);
    expect(brightnessInput("28.7", 30)).toBe(29);
    expect(brightnessInput("", 30)).toBe(30);
    expect(parseColor("#000aff")).toEqual([0, 10, 255]);
  });

  it("removes profiles for lost members and non-light replacements across windows", () => {
    const member = (id: string, entity_id: string): MemberDoc => ({ id, entity_id, decor_name: "", subgroup_id: null, order: 0 });
    const window = (light_profiles?: WindowDoc["light_profiles"]): WindowDoc => ({
      id: "", label: "", start: { type: "time", time: "18:00" }, end: { type: "time", time: "22:00" },
      end_next_day: false, weekdays: null, ...(light_profiles ? { light_profiles } : {}),
    });
    const doc = {
      members: [member("kept", "light.replacement"), member("switch", "switch.replacement")],
      windows: [window({ kept: [{ brightness: 25 }], gone: [{ brightness: 55 }] }), window({ switch: [{ rgb: [1, 2, 3] }], gone: [{ brightness: 30 }] }), window()],
    } as GroupDoc;
    pruneLightProfiles(doc);
    expect(doc.windows[0].light_profiles).toEqual({ kept: [{ brightness: 25 }] });
    expect(doc.windows[1]).not.toHaveProperty("light_profiles");
    expect(doc.windows[2]).not.toHaveProperty("light_profiles");
  });
});
