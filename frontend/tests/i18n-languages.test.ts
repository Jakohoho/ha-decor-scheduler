// Spezifikation 9: jede Sprachdatei vollständig, Platzhalter identisch, ICU gültig, Pluralformen der Sprache abgedeckt,
// nichts unübersetzt, Längenbudget. Neue Sprachen werden automatisch geprüft (alle *.json in src/i18n).
import { describe, expect, it } from "vitest";
import { DICTS, makeTranslator } from "../src/i18n";
import { parse, placeholders } from "../src/i18n/icu";

const EN = DICTS["en"] as Record<string, string>;
const LANGS = Object.keys(DICTS).filter((l) => l !== "en").sort();
/** Texte, die in einer Sprache gleich wie Englisch sein dürfen (Eigennamen, Einheiten, Fachwörter). */
const SAME_OK = /^(OK|Home Assistant|Decor Scheduler|[0-9\s:·–—%+−]+|[A-Z]{1,4}|.{0,4})$/;

type Node = { kind?: string; name?: string; options?: Map<string, Node[]> } | string;
function plurals(nodes: Node[], out: Map<string, string[]> = new Map()): Map<string, string[]> {
  for (const n of nodes) {
    if (typeof n === "string" || !n) continue;
    if (n.kind === "plural" && n.options) out.set(n.name ?? "", [...n.options.keys()]);
    for (const sub of n.options?.values() ?? []) plurals(sub, out);
  }
  return out;
}

describe.each(LANGS)("Sprache %s", (lang) => {
  const dict = DICTS[lang] as Record<string, string>;

  it("hat genau die Schlüssel von en", () => {
    expect(Object.keys(dict).sort()).toEqual(Object.keys(EN).sort());
  });

  it("Platzhalter identisch, ICU gültig, nichts leer", () => {
    for (const [key, text] of Object.entries(dict)) {
      expect(text.trim().length, key).toBeGreaterThan(0);
      expect(() => parse(text), `${lang}/${key}`).not.toThrow();
      expect(placeholders(text), `${lang}/${key}`).toEqual(placeholders(EN[key] ?? ""));
      expect(text, key).not.toMatch(/\[%key:|TODO|FIXME/);
    }
  });

  it("Pluralformen der Sprache sind abgedeckt", () => {
    const needed = new Intl.PluralRules(lang).resolvedOptions().pluralCategories.filter((c) => c !== "other");
    for (const [key, text] of Object.entries(dict)) {
      for (const [name, cats] of plurals(parse(text) as Node[])) {
        const missing = needed.filter((c) => !cats.includes(c));
        expect(missing, `${lang}/${key} {${name}}`).toEqual([]);
      }
    }
  });

  it("nichts unübersetzt (höchstens 3 % gleich wie en, nur kurze/neutrale Texte)", () => {
    const same = Object.entries(dict).filter(([k, v]) => v === EN[k] && !SAME_OK.test(v));
    expect(same.length / Object.keys(dict).length, same.slice(0, 10).map(([k]) => k).join(", ")).toBeLessThan(0.03);
  });

  it("Längenbudget: kein Text länger als 1,8× Englisch + 12 Zeichen", () => {
    const factor = lang === "zh-Hans" ? 1.2 : 1.8;
    const long = Object.entries(dict).filter(([k, v]) => v.length > (EN[k] ?? "").length * factor + 12);
    expect(long.map(([k, v]) => `${k} (${v.length}/${EN[k]?.length})`)).toEqual([]);
  });

  it("Übersetzer findet die Sprache über den HA-Sprachcode", () => {
    const t = makeTranslator(lang);
    expect(t("nav.overview")).toBe(dict["nav.overview"]);
  });
});
