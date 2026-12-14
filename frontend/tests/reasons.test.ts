import { describe, expect, it } from "vitest";
import { makeTranslator } from "../src/i18n";
import { decisionLine, decisionTone, executionNote } from "../src/reasons";
import type { Decision, MemberView } from "../src/types";

const c = (lang = "de") => ({ t: makeTranslator(lang), fmt: { lang, tz: "Europe/Berlin" }, today: "2026-12-11" });
const dec = (code: string, target: boolean | null, extra: [string, string][] = [], until: string | null = null): Decision => ({ target, stage: 1, code, until, notes: [], extra });
const mem = (over: Partial<MemberView> = {}): MemberView => ({ id: "m", entity_id: "switch.a", decor_name: "", subgroup_id: null, order: 0, name: null, state: "on", exists: true, decision: dec("on_schedule", true), override: null, temporary: null, execution: null, ...over });

describe("Gründe (Prüfkette 5.2)", () => {
  it("jede Stufe liefert eine eigene Zeile, ohne Rückfall auf „unbekannt“", () => {
    const codes: [string, boolean | null, [string, string][]][] = [
      ["missing", null, []], ["temporary", true, []], ["not_controlled", null, [["reason", "paused"]]], ["manual", true, [["source", "user"]]],
      ["window_excluded", false, []], ["early_end", false, []], ["schedule", false, []], ["not_today", false, []], ["away", false, []], ["early_off_present", false, []], ["on_schedule", true, []],
    ];
    for (const lang of ["de", "en", "pseudo"]) {
      for (const [code, target, extra] of codes) {
        const line = decisionLine(dec(code, target, extra, "2026-12-12T00:00:00Z"), c(lang), mem());
        expect(line, `${lang}/${code}`).not.toMatch(/Unknown|Unbekannt|^reason\./i);
        expect(line.length).toBeGreaterThan(3);
      }
    }
  });

  it("Datum nur, wenn nicht heute; Uhrzeit absolut", () => {
    const today = decisionLine(dec("on_schedule", true, [], "2026-12-11T23:00:00Z"), c("de"));
    expect(today).toContain("00:00");
    const later = decisionLine(dec("on_schedule", true, [], "2026-12-14T23:00:00Z"), c("de"));
    expect(later).toMatch(/Di|Mo|\d{2}\.\d{2}/);
  });

  it("Handbetrieb nennt Quelle", () => {
    const user = decisionLine(dec("manual", true, [["source", "user"]]), c("de"), mem());
    const device = decisionLine(dec("manual", false, [["source", "device"]]), c("de"), mem());
    expect(user).toContain("von Hand");
    expect(device).toContain("am Gerät");
  });

  it("nicht gesteuert: alle fünf Gründe", () => {
    for (const why of ["master_off", "paused", "paused_until", "subgroup_paused", "off_season"]) {
      expect(decisionLine(dec("not_controlled", null, [["reason", why]]), c("en"))).toMatch(/Not controlled/);
    }
  });

  it("Ton: Fehler, Warnung, an/aus, nicht gesteuert", () => {
    expect(decisionTone(dec("missing", null))).toBe("error");
    expect(decisionTone(dec("manual", true))).toBe("warn");
    expect(decisionTone(dec("on_schedule", true))).toBe("on");
    expect(decisionTone(dec("schedule", false))).toBe("off");
    expect(decisionTone(dec("not_controlled", null))).toBe("muted");
    expect(decisionTone(dec("on_schedule", true), mem({ execution: "failed" }))).toBe("error");
  });

  it("Ausführungszustand getrennt vom Soll", () => {
    const t = makeTranslator("de");
    expect(executionNote(mem({ state: "unavailable" }), t)).toBe("nicht erreichbar");
    expect(executionNote(mem({ execution: "failed" }), t)).toBe("fehlgeschlagen");
    expect(executionNote(mem(), t)).toBeNull();
  });
});
