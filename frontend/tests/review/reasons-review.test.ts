// Review-Befunde zur Statuszeile (Spezifikation 4.6, 4.7, 5.2). Erwartet ROT, solange die Befunde offen sind.
import { describe, expect, it } from "vitest";
import { makeTranslator } from "../../src/i18n";
import { decisionLine } from "../../src/reasons";
import type { Decision } from "../../src/types";

const c = { t: makeTranslator("de"), fmt: { lang: "de", tz: "Europe/Berlin" }, today: "2026-12-11" };
const dec = (code: string, target: boolean | null, over: Partial<Decision> = {}): Decision => ({ target, stage: 8, code, until: "2026-12-12T00:00:00Z", notes: [], extra: [], ...over });

describe("Review: Statuszeile", () => {
  it("P15: „Anwesenheit unklar – Zeitplan gilt“ (notes presence_unclear) erscheint in der Zeile (4.6)", () => {
    const line = decisionLine(dec("on_schedule", true, { notes: ["presence_unclear"] }), c);
    expect(line).toMatch(/Anwesenheit unklar/);
  });

  it("P13: „Vorübergehend“ nennt immer Datum und Uhrzeit, auch heute (4.7)", () => {
    const line = decisionLine(dec("temporary", false, { stage: 2, until: "2026-12-11T20:44:00Z" }), c);
    expect(line).toMatch(/11\.12\.|Fr/);
  });
});
