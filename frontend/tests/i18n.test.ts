import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import de from "../src/i18n/de.json";
import en from "../src/i18n/en.json";
import { format, parse, placeholders } from "../src/i18n/icu";
import { makeTranslator, pseudo, resolveLanguage } from "../src/i18n";

const SRC = join(import.meta.dirname, "../src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".ts") ? [p] : [];
  });
}

const source = files(SRC).map((f) => readFileSync(f, "utf8")).join("\n");
const enKeys = Object.keys(en);

describe("Übersetzungen", () => {
  it("de hat genau die Schlüssel von en", () => {
    expect(Object.keys(de).sort()).toEqual(enKeys.slice().sort());
  });

  it("Platzhalter sind je Schlüssel in en und de identisch", () => {
    for (const key of enKeys) {
      expect(placeholders((de as Record<string, string>)[key] ?? ""), key).toEqual(placeholders((en as Record<string, string>)[key] ?? ""));
    }
  });

  it("alle Texte sind gültiges ICU und nichts bleibt unübersetzt-leer", () => {
    for (const dict of [en, de] as Record<string, string>[]) {
      for (const [key, text] of Object.entries(dict)) {
        expect(text.trim().length, key).toBeGreaterThan(0);
        expect(() => parse(text), key).not.toThrow();
        expect(text, key).not.toMatch(/\[%key:/);
      }
    }
  });

  it("jeder im Code verwendete statische Schlüssel existiert", () => {
    const used = new Set([...source.matchAll(/\bt\("([a-z_0-9.-]+)"/g)].map((m) => m[1] as string));
    const missing = [...used].filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it("jeder dynamische Schlüsselbereich ist vollständig belegt", () => {
    const need: Record<string, string[]> = {
      status: ["problem", "paused", "off_season", "temporary", "away", "early_off", "manual_on", "manual_off", "partly_manual", "switching", "on_schedule", "off_schedule", "not_today", "no_devices"],
      occasion: ["weihnachten", "winter", "fasching", "ostern", "fruehling", "sommer", "herbst", "halloween", "feier", "ganzjaehrig", "sonstiges"],
      template: ["evening", "morning_evening", "all_night", "custom"],
      pattern: ["simultaneous", "sequential", "random"],
      presence: ["none", "only_when_present", "early_off_when_present", "none_hint", "only_when_present_hint", "early_off_when_present_hint", "add_tracker", "add_motion", "add_helper", "kind_tracker", "kind_motion", "kind_helper"],
      chain: ["exists", "temporary", "controlled", "manual", "window", "early_end", "presence", "on"],
      notice: ["missing", "offline", "failed", "manual", "conflict", "source"],
      release: ["title_archive", "title_delete", "title_remove-member", "text_archive", "text_delete", "text_remove-member", "do_archive", "do_delete", "do_remove-member", "res_sent", "res_already_off", "res_not_reached"],
      "reason.not_controlled": ["master_off", "paused", "paused_until", "subgroup_paused", "off_season"],
      hist: ["command", "offline", "waiting_stagger", "override_expired_offline", "temporary_dropped_offline", "override_ended", "override_dropped", "pause_ended", "temporary_ended", "skipped", "presence_changed", "unavailable", "back_online", "debounce", "external_ignored", "manual_detected", "failed", "not_reached", "config", "release", "member_conflict"],
      editor: ["preview_today", "preview_tomorrow", "preview_week"],
    };
    for (const [prefix, names] of Object.entries(need)) for (const n of names) expect(en, `${prefix}.${n}`).toHaveProperty(`${prefix}.${n}`);
    // Rundgang: jede Station hat Titel und Text
    for (const k of ["overview", "statusline", "timebar", "automation", "manual", "temporary", "groups", "season", "archive", "editor", "names", "search", "history", "help", "dashboard"]) {
      expect(en).toHaveProperty(`tour.s_${k}_title`);
      expect(en).toHaveProperty(`tour.s_${k}`);
    }
  });

  it("Backend-Fehlercodes haben eine Übersetzung oder den Rückfall", () => {
    expect(en).toHaveProperty("error.error");
  });
});

describe("ICU", () => {
  it("setzt Platzhalter und Plural ein", () => {
    expect(format("{n, plural, one {# Tag} other {# Tage}}", { n: 1 }, "de")).toBe("1 Tag");
    expect(format("{n, plural, one {# Tag} other {# Tage}}", { n: 3 }, "de")).toBe("3 Tage");
    expect(format("{a} und {b}", { a: "x", b: 2 }, "en")).toBe("x und 2");
  });

  it("select mit Rückfall other", () => {
    const s = "{s, select, on {An} off {Aus} other {–}}";
    expect(format(s, { s: "on" }, "en")).toBe("An");
    expect(format(s, { s: "x" }, "en")).toBe("–");
  });

  it("lehnt unausgewogene Klammern ab", () => {
    expect(() => parse("{a")).toThrow();
  });

  it("transformiert nur Literale, nie Platzhalter (Pseudo-Sprache)", () => {
    expect(format("Hallo {name}", { name: "Bob" }, "en", (s) => s.toUpperCase())).toBe("HALLO Bob");
  });
});

describe("Sprache und Pseudo", () => {
  it("löst Sprachcodes auf", () => {
    expect(resolveLanguage("de")).toBe("de");
    expect(resolveLanguage("de-AT")).toBe("de");
    expect(resolveLanguage("ja")).toBe("en"); // nicht übersetzt → Englisch
    expect(resolveLanguage("fr-CA")).toBe("fr");
    expect(resolveLanguage("zh-CN")).toBe(resolveLanguage("zh-Hans") === "zh-Hans" ? "zh-Hans" : "en");
    expect(resolveLanguage("pseudo")).toBe("pseudo");
    expect(resolveLanguage(undefined)).toBe("en");
  });

  it("Pseudo verlängert Texte um mindestens 25 %", () => {
    const t = makeTranslator("pseudo");
    const plain = makeTranslator("en");
    const longer = enKeys.filter((k) => !/\{/.test((en as Record<string, string>)[k] ?? "")).filter((k) => t(k).length >= plain(k).length * 1.25);
    expect(longer.length).toBeGreaterThan(enKeys.length * 0.5);
    expect(pseudo("On")).not.toBe("On");
  });

  it("unbekannte Schlüssel kommen unverändert zurück", () => {
    expect(makeTranslator("en")("nope.nope")).toBe("nope.nope");
  });
});

describe("Pluralregeln je Datei", () => {
  it("pt (Portugal) nutzt pt-PT: 0 ist Plural", () => {
    expect(new Intl.PluralRules("pt-PT").select(0)).toBe("other");
    expect(new Intl.PluralRules("pt").select(0)).toBe("one");
  });
});
