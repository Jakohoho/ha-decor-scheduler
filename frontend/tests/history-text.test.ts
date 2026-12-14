import { describe, expect, it } from "vitest";
import { COMMAND_REASONS, CONFIG_ACTIONS, KINDS, OVERRIDE_END, SKIP_CODES, historyText } from "../src/history-text";
import { makeTranslator } from "../src/i18n";
import type { HistoryEntry } from "../src/types";

const entry = (kind: string, detail: string): HistoryEntry => ({ time: "2026-12-11T17:00:00+01:00", group_id: "g", member_id: "m", kind, detail });
const LANGS = ["de", "en", "pseudo"];
// Rohcode: Wort mit Unterstrich, unaufgelöster Schlüssel, Epochzeit oder nacktes on/off in Klammern
const RAW = /[a-z]+_[a-z]+|\bhist\.|\d{9,}|\((?:on|off)\)/;

function expectClean(text: string, label: string): void {
  expect(text, label).not.toMatch(RAW);
  expect(text.length, label).toBeGreaterThan(3);
}

describe("Verlauf: nie interne Codes", () => {
  it("übersprungene Befehle in Klartext", () => {
    const t = makeTranslator("de");
    expect(historyText(entry("skipped", "not_controlled:on"), t)).toBe("Einschalten übersprungen – Gruppe wird gerade nicht gesteuert");
    expect(historyText(entry("skipped", "manual:off~abc"), t)).toBe("Ausschalten übersprungen – Handbetrieb");
    expect(historyText(entry("skipped", "send_obsolete"), t)).toBe("Befehl übersprungen – vor dem Senden überholt");
  });

  it("Ausfall und Neustart in Klartext", () => {
    const t = makeTranslator("de");
    expect(historyText(entry("history_gap", "offline:1797005864.945633"), t)).toMatch(/^Home Assistant war ausgeschaltet/);
    expect(historyText(entry("history_gap", "unknown:1797005864.9"), t)).toMatch(/unerwartet/);
    expect(historyText(entry("ha_stop", ""), t)).toBe("Home Assistant beendet");
    expect(historyText(entry("command", "on:added"), t)).toBe("Geschaltet: an (neu in der Gruppe)");
  });

  it("jede Art mit typischen Details, in jeder Sprache", () => {
    const samples: Record<string, string[]> = {
      command: COMMAND_REASONS.flatMap((r) => [`on:${r}`, `off:${r}:on:w1`]).concat(["on:unbekannt_neu"]),
      offline: COMMAND_REASONS.map((r) => `on:${r}`).concat(["retry_dropped"]),
      skipped: SKIP_CODES.map((c) => `${c}:on`).concat(["send_obsolete", "neu_code:off"]),
      override_ended: [...OVERRIDE_END, "", "neu_grund"],
      config: [...CONFIG_ACTIONS.map((a) => `${a}:abc123`), "restore:hist_1:abc", "neu_aktion:"],
      manual_detected: ["device:on:switch_point", "user:abc:off:dawn", "automation:on:max_48h"],
      presence_changed: ["present->absent", "absent->present", "unknown->present"],
      debounce: ["on", "off"],
      external_ignored: ["device", "automation", "user:abc"],
      failed: ["on", "off"],
      not_reached: ["direct", "temporary"],
      history_gap: ["offline:1797005864.9", "unknown:1797005864.9"],
      unavailable: ["unavailable", "unknown"],
      override_dropped: ["not_controlled"],
    };
    for (const lang of LANGS) {
      const t = makeTranslator(lang);
      for (const kind of KINDS) {
        for (const detail of samples[kind] ?? [""]) expectClean(historyText(entry(kind, detail), t), `${lang}/${kind}/${detail}`);
      }
    }
  });
});

describe("Konfigurationshistorie: Klartext", () => {
  it("Aktion und Kurzfassung ohne Pfade oder Codes", async () => {
    const { actionText, configSummary } = await import("../src/history-text");
    const t = makeTranslator("de");
    expect(actionText(t, "group_update")).toBe("Gruppe bearbeitet");
    expect(actionText(t, "baseline")).toBe("Ausgangsstand");
    expect(actionText(t, "restore:17")).toBe("älteren Stand wiederhergestellt");
    const names: Record<string, string> = { g1: "Weihnachten Stube" };
    const s = configSummary(t, ["changed:groups.g1.members.m0.decor_name", "added:groups.g1.windows.w2", "changed:groups.gx.name", "changed:settings.echo_s"], (id) => names[id]);
    expect(s).toBe("Weihnachten Stube, gelöschte Gruppe, Einstellungen (4 Änderungen)");
    for (const lang of LANGS) {
      const tl = makeTranslator(lang);
      for (const a of ["baseline", "restore:3", "unbekannt_neu", "group_create"]) expectClean(actionText(tl, a), `${lang}/${a}`);
      expectClean(configSummary(tl, [], () => undefined), `${lang}/leer`);
    }
  });
});
