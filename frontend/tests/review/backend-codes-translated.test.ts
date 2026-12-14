// Review-Befund P1: Jeder Code, den das Backend an das Panel liefert und den das Panel anzeigt, braucht einen Panel-Text.
// Erwartet ROT, solange die Übersetzungen fehlen (Spezifikation 9: „nichts unübersetzt“, 4.3 „Grund sichtbar“).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import de from "../../src/i18n/de.json";
import en from "../../src/i18n/en.json";

const BACKEND = join(import.meta.dirname, "../../../custom_components/decor_scheduler");
const py = readdirSync(BACKEND)
  .filter((f) => f.endsWith(".py"))
  .map((f) => readFileSync(join(BACKEND, f), "utf8"))
  .join("\n");
const planner = readFileSync(join(BACKEND, "planner.py"), "utf8");
const uniq = (re: RegExp, text: string): string[] => [...new Set([...text.matchAll(re)].map((m) => m[1] ?? ""))].filter(Boolean).sort();

/** WS-Fehlercodes (DecorError-Schlüssel) → ctx.run() sucht `error.<code>`. */
const errorCodes = uniq(/DecorError\(\s*"([a-z_]+)"/g, py).concat(["stale_revision", "invalid_group", "device_conflict"]);
/** Planer-Prüfcodes → Speicherleiste (report.errors[].message) und Vorschau (`issues[].code`). */
const issueCodes = uniq(/Issue\([^,]+,\s*"([a-z_]+)"/g, planner);
/** Gründe, warum ein Fenster entfällt → Vorschau/„Fenster entfällt heute ({reason})“. */
const skipCodes = uniq(/skip\((?:reason or )?"([a-z_]+)"/g, planner).concat(["window_empty"]);

const keysOf = (dict: Record<string, string>): string[] => Object.keys(dict);
const hasTextFor = (dict: Record<string, string>, code: string): boolean => keysOf(dict).some((k) => k.endsWith(`.${code}`));

describe("Review P1: Backend-Codes haben Panel-Texte", () => {
  it("Codes gefunden (Selbsttest)", () => {
    expect(errorCodes.length).toBeGreaterThan(5);
    expect(issueCodes).toContain("presence_without_source");
    expect(skipCodes).toContain("window_empty");
  });
  for (const [lang, dict] of [["de", de], ["en", en]] as const) {
    it(`${lang}: error.<code> für alle WS-Fehlercodes`, () => {
      const missing = [...new Set(errorCodes)].filter((c) => !(`error.${c}` in dict));
      expect(missing).toEqual([]);
    });
    it(`${lang}: Text für alle Planer-Prüfcodes`, () => {
      expect(issueCodes.filter((c) => !hasTextFor(dict, c))).toEqual([]);
    });
    it(`${lang}: Text für alle Gründe „Fenster entfällt“`, () => {
      expect(skipCodes.filter((c) => !hasTextFor(dict, c))).toEqual([]);
    });
  }
});
