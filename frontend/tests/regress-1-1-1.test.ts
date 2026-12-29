import { existsSync, readFileSync } from "node:fs";
import type { TemplateResult } from "lit";
import { describe, expect, it } from "vitest";
import { ApiError, type Api } from "../src/api";
import { DsDialogs } from "../src/components/ds-dialogs";
import { DsGroupEditor } from "../src/components/ds-group-editor";
import { DsGroups } from "../src/components/ds-groups";
import { DsHistory } from "../src/components/ds-history";
import type { Ctx } from "../src/ctx";
import { checkText } from "../src/codes";
import { isAutomationActive, notices } from "../src/derive";
import { DICTS, makeTranslator } from "../src/i18n";
import { daysInMonth, withSeasonMonth } from "../src/season";
import { removeWindow, templateWindows } from "../src/template";
import type { ConfigHistoryItem, DecorState, GroupDoc, GroupView, Hass, HistoryEntry, TemplateInfo, WindowDoc } from "../src/types";

/** Hilfsfunktionen zum Auswerten von Lit-TemplateResult-Bäumen in Node-Tests (ohne Browser). */
interface LitTree {
  strings: TemplateStringsArray;
  values: unknown[];
}

interface LitDirective {
  _$litDirective$: { name?: string };
  values: unknown[];
}

function isLitTree(v: unknown): v is LitTree {
  return typeof v === "object" && v !== null && "strings" in v && "values" in v && Array.isArray((v as LitTree).strings) && Array.isArray((v as LitTree).values);
}

function isLitDirective(v: unknown): v is LitDirective {
  return typeof v === "object" && v !== null && "_$litDirective$" in v && Array.isArray((v as LitDirective).values);
}

function expandDirective(d: LitDirective): unknown {
  const vals = d.values;
  // repeat(items, keyFn, templateFn) oder repeat(items, templateFn)
  if (vals.length === 3 && Array.isArray(vals[0]) && typeof vals[2] === "function") {
    const fn = vals[2] as (item: unknown, i: number) => unknown;
    return vals[0].map((item, i) => fn(item, i));
  }
  if (vals.length === 2 && Array.isArray(vals[0]) && typeof vals[1] === "function") {
    const fn = vals[1] as (item: unknown, i: number) => unknown;
    return vals[0].map((item, i) => fn(item, i));
  }
  // keyed(key, value)
  if (vals.length === 2) return vals[1];
  // live(value)
  if (vals.length === 1) return vals[0];
  return vals;
}

interface ButtonMatch {
  attrs: Record<string, unknown>;
  text: string;
  onClick?: (e?: Event) => unknown;
}

/** Liest statischen und dynamischen Text aus einem Lit-TemplateResult (für Button-Texte/Dialog-Inhalte). */
function renderText(root: unknown): string {
  if (root === null || root === undefined || typeof root === "boolean" || typeof root === "symbol") return "";
  if (typeof root === "string" || typeof root === "number") return String(root);
  if (Array.isArray(root)) return root.map(renderText).join("");
  if (isLitDirective(root)) return renderText(expandDirective(root));
  if (!isLitTree(root)) return "";
  let out = "";
  for (let i = 0; i < root.strings.length; i++) {
    out += (root.strings[i] ?? "").replace(/<[^>]*>/g, " ");
    if (i < root.values.length) {
      const prev = root.strings[i] ?? "";
      // Attributwerte (enden auf `=`) nicht als sichtbaren Text mitzählen
      if (!/[a-zA-Z0-9_-]\s*=\s*["']?$/.test(prev)) out += renderText(root.values[i]);
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Sammelt alle `<button ...>`-Bindings inkl. sichtbarem Text aus einem gerenderten Lit-TemplateResult. */
function collectButtons(root: unknown, out: ButtonMatch[] = []): ButtonMatch[] {
  if (Array.isArray(root)) {
    for (const item of root) collectButtons(item, out);
    return out;
  }
  if (isLitDirective(root)) return collectButtons(expandDirective(root), out);
  if (!isLitTree(root)) return out;
  let current: ButtonMatch | null = null;
  let inBody = false;
  for (let i = 0; i < root.strings.length; i++) {
    const chunk = root.strings[i] ?? "";
    if (inBody && current) {
      const endBtn = chunk.indexOf("</button>");
      if (endBtn >= 0) {
        current.text += chunk.slice(0, endBtn).replace(/<[^>]*>/g, "");
        current.text = current.text.replace(/\s+/g, " ").trim();
        out.push(current);
        current = null;
        inBody = false;
        const rest = chunk.slice(endBtn + 9);
        const nextOpen = rest.lastIndexOf("<button");
        const nextClose = rest.lastIndexOf(">");
        if (nextOpen > nextClose) current = { attrs: {}, text: "" };
      } else {
        current.text += chunk.replace(/<[^>]*>/g, "");
      }
    } else if (current) {
      const gt = chunk.indexOf(">");
      if (gt >= 0) {
        inBody = true;
        const after = chunk.slice(gt + 1);
        const endBtn = after.indexOf("</button>");
        if (endBtn >= 0) {
          current.text += after.slice(0, endBtn).replace(/<[^>]*>/g, "");
          current.text = current.text.replace(/\s+/g, " ").trim();
          out.push(current);
          current = null;
          inBody = false;
        } else {
          current.text += after.replace(/<[^>]*>/g, "");
        }
      }
    } else {
      const openIdx = chunk.lastIndexOf("<button");
      if (openIdx >= 0) {
        const afterOpen = chunk.slice(openIdx);
        const gt = afterOpen.indexOf(">");
        if (gt < 0) {
          current = { attrs: {}, text: "" };
        } else {
          const endBtn = afterOpen.indexOf("</button>", gt);
          if (endBtn >= 0) {
            out.push({ attrs: {}, text: afterOpen.slice(gt + 1, endBtn).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() });
          } else {
            current = { attrs: {}, text: afterOpen.slice(gt + 1).replace(/<[^>]*>/g, "") };
            inBody = true;
          }
        }
      }
    }
    if (i < root.values.length) {
      const val = root.values[i];
      if (current && !inBody) {
        const m = chunk.match(/([@.?]?[a-zA-Z0-9_-]+)\s*=\s*["']?$/);
        if (m?.[1]) {
          const name = m[1];
          if (name === "@click" && typeof val === "function") current.onClick = val as (e?: Event) => unknown;
          else current.attrs[name] = isLitDirective(val) ? expandDirective(val) : val;
        }
      } else if (current && inBody) {
        current.text += renderText(val);
      } else {
        collectButtons(val, out);
      }
    }
  }
  if (current) {
    current.text = current.text.replace(/\s+/g, " ").trim();
    out.push(current);
  }
  return out;
}

type MockFactory = (fixture: unknown, opts?: Record<string, unknown>) => {
  hass: Hass;
  calls: { name: string; msg: Record<string, unknown> }[];
  subs: { cb: (ev: unknown) => void; active: boolean }[];
  state: DecorState;
  updateMs?: number;
};

async function loadMockFactory(): Promise<MockFactory> {
  const url = new URL("../e2e/mock.js", import.meta.url).href;
  const mod = (await import(/* @vite-ignore */ url)) as { createMock: MockFactory };
  return mod.createMock;
}

function loadFixture(): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL("../e2e/fixtures/backend.json", import.meta.url), "utf8")) as Record<string, unknown>;
}

interface SelectMatch {
  attrs: Record<string, unknown>;
  onChange?: (e: Event) => unknown;
}

/** Sammelt alle `<select ...>`-Bindings aus einem gerenderten Lit-TemplateResult. */
function collectSelects(root: unknown, out: SelectMatch[] = []): SelectMatch[] {
  if (Array.isArray(root)) {
    for (const item of root) collectSelects(item, out);
    return out;
  }
  if (isLitDirective(root)) return collectSelects(expandDirective(root), out);
  if (!isLitTree(root)) return out;
  let current: SelectMatch | null = null;
  for (let i = 0; i < root.strings.length; i++) {
    const chunk = root.strings[i] ?? "";
    const lastOpen = chunk.lastIndexOf("<select");
    const lastClose = chunk.lastIndexOf(">");
    if (lastOpen > lastClose) current = { attrs: {} };
    else if (lastClose > lastOpen && current) {
      out.push(current);
      current = null;
    }
    if (i < root.values.length) {
      const val = root.values[i];
      if (current) {
        const m = chunk.match(/([@.?]?[a-zA-Z0-9_-]+)\s*=\s*["']?$/);
        if (m?.[1]) {
          const name = m[1];
          if (name === "@change" && typeof val === "function") current.onChange = val as (e: Event) => unknown;
          else current.attrs[name] = isLitDirective(val) ? expandDirective(val) : val;
        }
      } else {
        collectSelects(val, out);
      }
    }
  }
  if (current) out.push(current);
  return out;
}

interface InputMatch {
  attrs: Record<string, unknown>;
  rawAttrs: Record<string, unknown>;
  onChange?: (e: Event) => unknown;
}

/** Sammelt alle `<input ...>`-Bindings inkl. roher Direktiven (z. B. `live(...)`) aus einem Lit-TemplateResult. */
function collectInputs(root: unknown, out: InputMatch[] = []): InputMatch[] {
  if (Array.isArray(root)) {
    for (const item of root) collectInputs(item, out);
    return out;
  }
  if (isLitDirective(root)) return collectInputs(expandDirective(root), out);
  if (!isLitTree(root)) return out;
  let current: InputMatch | null = null;
  for (let i = 0; i < root.strings.length; i++) {
    const chunk = root.strings[i] ?? "";
    const lastOpen = chunk.lastIndexOf("<input");
    const lastClose = chunk.lastIndexOf(">");
    if (lastOpen > lastClose) {
      current = { attrs: {}, rawAttrs: {} };
      // Statische Attribute (z. B. type="radio", role="switch") im Tag-Anfang mitlesen
      const tagPart = chunk.slice(lastOpen);
      for (const m of tagPart.matchAll(/\s([a-zA-Z0-9_-]+)=["']([^"']*)["']/g)) {
        if (m[1]) current.attrs[m[1]] = m[2];
      }
    } else if (lastClose > lastOpen && current) {
      out.push(current);
      current = null;
    }
    if (i < root.values.length) {
      const val = root.values[i];
      if (current) {
        const m = chunk.match(/([@.?]?[a-zA-Z0-9_-]+)\s*=\s*["']?$/);
        if (m?.[1]) {
          const name = m[1];
          if (name === "@change" && typeof val === "function") current.onChange = val as (e: Event) => unknown;
          else {
            current.rawAttrs[name] = val;
            current.attrs[name] = isLitDirective(val) ? expandDirective(val) : val;
          }
        }
      } else {
        collectInputs(val, out);
      }
    }
  }
  if (current) out.push(current);
  return out;
}

function isLiveBinding(val: unknown): boolean {
  return isLitDirective(val) && val._$litDirective$.name === "LiveDirective";
}

const flush = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

const makeWin = (id: string, label: string): WindowDoc => ({
  id,
  label,
  start: { type: "time", time: "18:00", not_before: null, not_after: null },
  end: { type: "time", time: "23:00", not_before: null, not_after: null },
  end_next_day: false,
  weekdays: null,
});

function makeGroupDoc(): GroupDoc {
  return {
    id: "stube",
    name: "Weihnachten Stube",
    occasion: "weihnachten",
    windows: [makeWin("frueh", "Früh"), makeWin("abend", "Abend")],
    season: null,
    pattern: {
      on: { mode: "simultaneous", interval: null, jitter_min: 0 },
      off: { mode: "simultaneous", interval: null, jitter_min: 0, like_on: true },
    },
    presence: { mode: "none", early_off_at: null, sources: [] },
    subgroups: [
      {
        id: "balkon",
        name: "Balkon",
        excluded_windows: ["frueh"],
        early_end: { abend: { type: "before_end", minutes: 120 } },
        presence: "inherit",
        presence_config: null,
      },
      {
        id: "flur",
        name: "Flur",
        excluded_windows: ["abend"],
        early_end: { frueh: { type: "time", time: "06:00" } },
        presence: "inherit",
        presence_config: null,
      },
    ],
    members: [{ id: "m0", entity_id: "light.a", decor_name: "Stern", subgroup_id: null, order: 0 }],
  };
}

function makeGroupView(doc: GroupDoc, revision = 1): GroupView {
  return {
    id: doc.id,
    name: doc.name,
    occasion: doc.occasion,
    revision,
    status: "on_schedule",
    automation: { enabled: true, paused_until: null, subgroups: { balkon: true, flur: true } },
    next_switch: null,
    last_switch: null,
    in_window: true,
    deko_on: true,
    members: [
      {
        id: "m0",
        entity_id: "light.a",
        decor_name: "Stern",
        subgroup_id: null,
        order: 0,
        name: "A",
        state: "on",
        exists: true,
        decision: { target: true, stage: 8, code: "on_schedule", until: null, notes: [], extra: [] },
        override: null,
        temporary: null,
        execution: null,
      },
    ],
    config: structuredClone(doc),
    plan: { today: [], tomorrow: [] },
  };
}

function makeCtx(state: DecorState, apiOverrides: Partial<Api> = {}): Ctx {
  const t = makeTranslator("de");
  const api = {
    preview: async () => ({ days: [], issues: [] }),
    validate: async () => ({ valid: true, errors: [], warnings: [], diff: [], schedule: {}, affected: [] }),
    state: async () => state,
    ...apiOverrides,
  } as unknown as Api;
  const hass: Hass = {
    language: "de",
    states: {},
    callWS: async <T,>() => ({}) as T,
    connection: { subscribeMessage: async () => () => undefined },
  };
  return {
    t,
    fmt: { lang: "de", tz: "Europe/Berlin", hour12: false },
    today: "2026-12-11",
    hass,
    api,
    state,
    narrow: false,
    userId: "u1",
    go: () => undefined,
    openDevice: () => undefined,
    toast: () => undefined,
    run: async <T,>(p: Promise<T>) => {
      try {
        return await p;
      } catch {
        return undefined;
      }
    },
    openSheet: () => undefined,
    seasonDialog: () => undefined,
    release: async () => false,
    dirty: { set: () => undefined, keep: () => undefined, take: () => null },
  };
}

function makeState(group: GroupView): DecorState {
  return {
    now: "2026-12-11T18:00:00+01:00",
    revision: 1,
    master: true,
    settings: { dawn_rule: true, history_days: 14, echo_s: 45, settle_s: 60 },
    occasions: [],
    templates: [],
    group_order: [group.id],
    groups: { [group.id]: group },
    archived: {},
    problems: [],
    conflicts: [],
  };
}

describe("F1: Zeitfenster löschen bereinigt Untergruppen-Verweise", () => {
  it("F1: Löschen eines Fensters im Editor entfernt dessen Verweise aus excluded_windows und early_end", () => {
    const doc = makeGroupDoc();
    const editor = new DsGroupEditor();
    editor.ctx = makeCtx(makeState(makeGroupView(doc)));
    editor.setGroup("stube");

    const rendered = (editor as unknown as { render(): TemplateResult }).render();
    const removeButtons = collectButtons(rendered).filter((b) => b.attrs["aria-label"] === editor.ctx.t("editor.remove_window"));
    expect(removeButtons).toHaveLength(2);

    // Zweites Fenster („abend“) über den Papierkorb-Knopf löschen
    removeButtons[1]?.onClick?.();

    const draft = (editor as unknown as { draft: GroupDoc }).draft;
    expect(draft.windows.map((w) => w.id)).toEqual(["frueh"]);
    const balkon = draft.subgroups.find((s) => s.id === "balkon");
    const flur = draft.subgroups.find((s) => s.id === "flur");
    expect(balkon?.early_end).toEqual({});
    expect(balkon?.excluded_windows).toEqual(["frueh"]);
    expect(flur?.excluded_windows).toEqual([]);
    expect(flur?.early_end).toEqual({ frueh: { type: "time", time: "06:00" } });
    // Timer aufräumen, damit der Node-Prozess sauber beendet
    editor.disconnectedCallback();
  });

  it("F1: removeWindow bereinigt mehrere Untergruppen und lässt andere Fenster unberührt", () => {
    const doc = makeGroupDoc();
    removeWindow(doc, "frueh");
    expect(doc.windows.map((w) => w.id)).toEqual(["abend"]);
    expect(doc.subgroups[0]?.excluded_windows).toEqual([]);
    expect(doc.subgroups[0]?.early_end).toEqual({ abend: { type: "before_end", minutes: 120 } });
    expect(doc.subgroups[1]?.excluded_windows).toEqual(["abend"]);
    expect(doc.subgroups[1]?.early_end).toEqual({});
  });
});

describe("F2: Verlaufsfilter Nur Konfigurationsänderungen", () => {
  const cfgEntry: HistoryEntry = { time: "2026-12-11T17:00:00Z", group_id: "stube", member_id: "", kind: "config", detail: "group_update:u1" };
  const cmdEntry: HistoryEntry = { time: "2026-12-11T18:00:00Z", group_id: "stube", member_id: "m0", kind: "command", detail: "on:plan:abend" };
  const devEntry: HistoryEntry = { time: "2026-12-11T18:10:00Z", group_id: "stube", member_id: "m0", kind: "manual_detected", detail: "user:u1:off:switch_point" };

  it("F2: config_only wird mitgesendet, neu geladen und schließt only_deviations aus", async () => {
    const reqs: Record<string, unknown>[] = [];
    const all = [cfgEntry, cmdEntry, devEntry];
    const hist = new DsHistory();
    hist.ctx = makeCtx(makeState(makeGroupView(makeGroupDoc())), {
      history: async (p: Record<string, unknown>) => {
        reqs.push(p);
        // Backend-Regel: Konfigurationsänderungen nur bei config_only: true
        const configOnly = Boolean(p["config_only"]);
        const onlyDev = Boolean(p["only_deviations"]);
        return {
          entries: all.filter((e) => {
            const isCfg = e.kind === "config";
            if (configOnly !== isCfg) return false;
            if (onlyDev && e.kind !== "manual_detected") return false;
            return true;
          }),
        };
      },
    } as unknown as Partial<Api>);

    const render = (): TemplateResult => (hist as unknown as { render(): TemplateResult }).render();
    await (hist as unknown as { load(): Promise<void> }).load();
    expect(reqs).toHaveLength(1);

    // Filter „Nur Konfigurationsänderungen“ einschalten
    const cfgBtn = (): ButtonMatch | undefined => collectButtons(render()).find((b) => b.text === hist.ctx.t("history.config_only"));
    const devBtn = (): ButtonMatch | undefined => collectButtons(render()).find((b) => b.text === hist.ctx.t("history.only_deviations"));
    cfgBtn()?.onClick?.();
    await flush();

    expect(reqs).toHaveLength(2);
    expect(reqs[1]).toMatchObject({ config_only: true });
    expect(reqs[1]?.["only_deviations"]).toBeUndefined();
    expect(renderText(render())).toContain(hist.ctx.t("hist.action.group_update"));

    // Jetzt „Nur Abweichungen“ einschalten → muss configOnly abschalten
    devBtn()?.onClick?.();
    await flush();
    expect(reqs).toHaveLength(3);
    expect(reqs[2]).toMatchObject({ only_deviations: true });
    expect(reqs[2]?.["config_only"]).toBeUndefined();
    expect(cfgBtn()?.attrs["aria-pressed"]).toBe(false);
    expect(devBtn()?.attrs["aria-pressed"]).toBe(true);

    // Zurück zu „Nur Konfigurationsänderungen“ → muss onlyDev abschalten
    cfgBtn()?.onClick?.();
    await flush();
    expect(reqs).toHaveLength(4);
    expect(reqs[3]).toMatchObject({ config_only: true });
    expect(reqs[3]?.["only_deviations"]).toBeUndefined();
    expect(cfgBtn()?.attrs["aria-pressed"]).toBe(true);
    expect(devBtn()?.attrs["aria-pressed"]).toBe(false);
  });

  it("F2: ältere, verspätete Antwort überschreibt die neuere nicht", async () => {
    const resolvers: ((v: { entries: HistoryEntry[] }) => void)[] = [];
    const hist = new DsHistory();
    hist.ctx = makeCtx(makeState(makeGroupView(makeGroupDoc())), {
      history: () =>
        new Promise<{ entries: HistoryEntry[] }>((resolve) => {
          resolvers.push(resolve);
        }),
    } as unknown as Partial<Api>);

    const render = (): TemplateResult => (hist as unknown as { render(): TemplateResult }).render();
    // 1. Anfrage (langsam, normaler Verlauf)
    const p1 = (hist as unknown as { load(): Promise<void> }).load();
    // 2. Anfrage (schnell, config_only)
    collectButtons(render()).find((b) => b.text === hist.ctx.t("history.config_only"))?.onClick?.();
    expect(resolvers).toHaveLength(2);

    // Zweite Antwort trifft zuerst ein
    resolvers[1]?.({ entries: [cfgEntry] });
    await flush();
    // Erste (veraltete) Antwort trifft verspätet ein
    resolvers[0]?.({ entries: [cmdEntry] });
    await p1;
    await flush();

    const entries = (hist as unknown as { entries: HistoryEntry[] }).entries;
    expect(entries).toEqual([cfgEntry]);
  });

  it("F2: E2E-Mock bildet die Backend-Regel für history/list nach", async () => {
    const createMock = await loadMockFactory();
    const mock = createMock(loadFixture());
    const normal = await mock.hass.callWS<{ entries: HistoryEntry[] }>({ type: "decor_scheduler/history/list", days: 14 });
    expect(normal.entries.every((e) => e.kind !== "config")).toBe(true);

    const cfgOnly = await mock.hass.callWS<{ entries: HistoryEntry[] }>({ type: "decor_scheduler/history/list", days: 14, config_only: true });
    expect(cfgOnly.entries.length).toBeGreaterThan(0);
    expect(cfgOnly.entries.every((e) => e.kind === "config")).toBe(true);

    const both = await mock.hass.callWS<{ entries: HistoryEntry[] }>({ type: "decor_scheduler/history/list", days: 14, config_only: true, only_deviations: true });
    expect(both.entries).toEqual([]);
  });
});

describe("F3: Hinweis Anwesenheitsquelle nicht erreichbar", () => {
  it("F3: state.problems mit kind 'source' erzeugt Hinweis für nicht erreichbare Anwesenheitsquelle", () => {
    const st = makeState(makeGroupView(makeGroupDoc()));
    st.problems = [
      { kind: "source", entity_id: "person.alex" },
      { kind: "offline", entity_id: "light.a" },
    ];
    const list = notices(st);
    expect(list).toEqual([
      { id: "source:person.alex", kind: "source", severity: "warn", entityId: "person.alex" },
    ]);
  });
});

describe("F4: Eigene Vorlagen im Gruppen-Editor", () => {
  it("F4: eigene Vorlage mit config.windows erscheint im Editor und lässt sich anwenden", () => {
    const doc = makeGroupDoc();
    doc.subgroups = [];
    const st = makeState(makeGroupView(doc));
    const customWin = makeWin("spaet", "Spät");
    const customTpl: TemplateInfo = {
      id: "my_tpl",
      name: "Meine Vorlage",
      builtin: false,
      config: { windows: [customWin], season: null, pattern: doc.pattern, presence: doc.presence, subgroups: [] },
    };
    st.templates = [
      { id: "evening", name: "Abends", builtin: true, windows: [makeWin("abend", "Abend")] },
      customTpl,
    ];

    const editor = new DsGroupEditor();
    editor.ctx = makeCtx(st);
    editor.setGroup("stube");

    const rendered = (editor as unknown as { render(): TemplateResult }).render();
    const tplBtns = collectButtons(rendered).filter((b) => typeof b.attrs["data-template"] === "string");
    expect(tplBtns.map((b) => b.attrs["data-template"])).toEqual(["evening", "my_tpl"]);
    const mine = tplBtns.find((b) => b.attrs["data-template"] === "my_tpl");
    expect(mine?.text).toBe("Meine Vorlage");

    mine?.onClick?.();
    const draft = (editor as unknown as { draft: GroupDoc }).draft;
    expect(draft.windows.map((w) => w.id)).toEqual(["spaet"]);
    expect(templateWindows({ id: "empty", name: "Leer", builtin: false, config: { windows: [] } })).toEqual([]);
    expect(templateWindows({ id: "none", name: "Ohne", builtin: false })).toBeNull();
    editor.disconnectedCallback();
  });
});

describe("F5: Saisondatum und Prüftexte", () => {
  it("F5a: Monatswechsel im Editor begrenzt den Tag auf den Monatsletzten (Februar 28, April 30)", () => {
    const doc = makeGroupDoc();
    doc.season = { start: { type: "fixed", month: 12, day: 1 }, end: { type: "fixed", month: 12, day: 31 } };
    const editor = new DsGroupEditor();
    editor.ctx = makeCtx(makeState(makeGroupView(doc)));
    editor.setGroup("stube");

    const render = (): TemplateResult => (editor as unknown as { render(): TemplateResult }).render();
    const monthSelects = () => collectSelects(render()).filter((s) => s.attrs["aria-label"] === editor.ctx.t("date.month"));
    const daySelects = () => collectSelects(render()).filter((s) => s.attrs["aria-label"] === editor.ctx.t("date.day"));

    // Ende: 31.12. → Monat auf April (4) → Tag wird 30
    monthSelects()[1]?.onChange?.({ target: { value: "4" } } as unknown as Event);
    expect((editor as unknown as { draft: GroupDoc }).draft.season?.end).toEqual({ type: "fixed", month: 4, day: 30 });
    expect(daySelects()[1]?.attrs[".value"]).toBe("30");

    // Ende: 30.04. → Monat auf Februar (2) → Tag wird 28
    monthSelects()[1]?.onChange?.({ target: { value: "2" } } as unknown as Event);
    expect((editor as unknown as { draft: GroupDoc }).draft.season?.end).toEqual({ type: "fixed", month: 2, day: 28 });
    expect(daySelects()[1]?.attrs[".value"]).toBe("28");

    expect(daysInMonth(2)).toBe(28);
    expect(daysInMonth(4)).toBe(30);
    expect(daysInMonth(12)).toBe(31);
    expect(withSeasonMonth({ type: "fixed", month: 1, day: 15 }, 2)).toEqual({ type: "fixed", month: 2, day: 15 });

    editor.disconnectedCallback();
  });

  it("r01 F5b: checkText zerlegt zusammengesetzte Codes und kennt alle Codes aus planner.py, dates.py und out_of_range", () => {
    // Feste Liste aller Prüfcodes aus planner.py (validate_group), dates.py (validate_season),
    // configdoc.py, admin.py, runtime.py sowie dem neuen Code out_of_range
    const expectedCodes = [
      "duplicate_id",
      "duplicate_id:w1",
      "unknown_subgroup",
      "light_profile_unknown_member",
      "light_profile_needs_light",
      "invalid_weekdays",
      "invalid_time",
      "not_before_after_not_after",
      "invalid_interval",
      "negative_jitter",
      "presence_without_source",
      "early_off_without_time",
      "unknown_window:abend",
      "window_never_valid",
      "early_end_later_than_group",
      "early_off_never_effective",
      "start:invalid_month",
      "end:invalid_month",
      "start:invalid_day",
      "end:invalid_day",
      "start:invalid_anchor",
      "end:invalid_anchor",
      "start:offset_too_large",
      "end:offset_too_large",
      "end_before_start:2027",
      "longer_than_a_year:2027",
      "out_of_range",
      "group_archived",
      "invalid_id",
      "invalid_entity",
      "own_entity",
      "member_conflict",
      "stale_revision",
      "schema",
    ];
    for (const lang of Object.keys(DICTS)) {
      const t = makeTranslator(lang);
      const fallback = t("check.other");
      for (const code of expectedCodes) {
        const text = checkText(t, code);
        expect(text, `${lang}: ${code}`).not.toBe(fallback);
        expect(text, `${lang}: ${code}`).not.toContain(code);
      }
      // Unbekannte Codes fallen sauber auf check.other zurück (nie Rohcode)
      expect(checkText(t, "unknown_future_code")).toBe(fallback);
      expect(checkText(t, "unknown_future_code:foo")).toBe(fallback);
      expect(checkText(t, "start:unknown_future_code")).toBe(fallback);
    }
  });
});

describe("F6: Diesen Stand wiederherstellen warnt und nutzt Trockenlauf-Revision", () => {
  const histItem: ConfigHistoryItem = {
    id: "42",
    time: "2026-12-10T10:00:00Z",
    user_id: "u1",
    action: "group_update",
    summary: ["changed:groups.stube.name"],
    groups: ["stube"],
  };

  function makeDialogsState(): DecorState {
    const stube = makeGroupView(makeGroupDoc());
    const osternDoc = { ...makeGroupDoc(), id: "ostern", name: "Ostern Garten", occasion: "ostern" };
    const ostern = makeGroupView(osternDoc);
    const st = makeState(stube);
    st.revision = 7;
    st.group_order = ["stube", "ostern"];
    st.groups["ostern"] = ostern;
    st.archived["alt"] = {
      id: "alt",
      name: "Weihnachten 2025",
      occasion: "weihnachten",
      archived_at: "2026-01-10T10:00:00Z",
      with_devices: true,
      members: [],
      config: makeGroupDoc(),
    };
    return st;
  }

  it("F6: zeigt gelöschte Gruppen mit Namen, übersprungene archivierte Gruppen und Fehler; sperrt Knopf bei valid=false", async () => {
    const st = makeDialogsState();
    let dryRunReport: Record<string, unknown> = {
      valid: true,
      errors: [],
      warnings: [],
      revision: 7,
      affected: [{ entity_id: "light.a", state: "on" }],
      removed_groups: ["ostern"],
      skipped: [{ group_id: "alt", reason: "group_archived" }],
    };
    const dlg = new DsDialogs();
    dlg.ctx = makeCtx(st, {
      configRestore: async () => dryRunReport,
    } as unknown as Partial<Api>);
    (dlg as unknown as { sheet: string }).sheet = "history";

    await (dlg as unknown as { prepareRestore(item: ConfigHistoryItem): Promise<void> }).prepareRestore(histItem);
    const render = (): TemplateResult => (dlg as unknown as { render(): TemplateResult }).render();
    const txt = renderText(render());
    expect(txt).toContain("Ostern Garten");
    expect(txt).toContain("Weihnachten 2025");
    const restoreBtn = () => collectButtons(render()).find((b) => b.text === dlg.ctx.t("settings.restore"));
    expect(restoreBtn()?.attrs["?disabled"]).toBeFalsy();

    // Ungültiger Trockenlauf: Fehler als Klartext anzeigen und Knopf sperren
    dryRunReport = {
      valid: false,
      errors: [{ path: "groups.stube.members.m0", code: "member_conflict", message: "overlap" }],
      warnings: [],
      revision: 7,
      affected: [],
      removed_groups: [],
      skipped: [],
    };
    await (dlg as unknown as { prepareRestore(item: ConfigHistoryItem): Promise<void> }).prepareRestore(histItem);
    const errTxt = renderText(render());
    expect(errTxt).toContain(dlg.ctx.t("check.member_conflict"));
    expect(restoreBtn()?.attrs["?disabled"]).toBe(true);
  });

  it("F6: bestätigt mit Trockenlauf-Revision; bei stale_revision offen bleiben und Trockenlauf neu holen", async () => {
    const st = makeDialogsState();
    const sent: { id: string; rev: number; dry: boolean }[] = [];
    let dryCount = 0;
    const dlg = new DsDialogs();
    dlg.ctx = makeCtx(st, {
      configRestore: async (id: string, rev: number, dry: boolean) => {
        sent.push({ id, rev, dry });
        if (dry) {
          dryCount += 1;
          return {
            valid: true,
            errors: [],
            warnings: [],
            revision: dryCount === 1 ? 7 : 8,
            affected: [],
            removed_groups: dryCount === 1 ? [] : ["ostern"],
            skipped: [],
          };
        }
        if (rev !== 8) throw new ApiError("stale_revision", "stale");
        return { applied: true, revision: 9 };
      },
    } as unknown as Partial<Api>);
    (dlg as unknown as { sheet: string }).sheet = "history";
    let closedCount = 0;
    (dlg as unknown as { close(): void }).close = () => {
      closedCount += 1;
    };

    // 1. Trockenlauf liefert Revision 7
    await (dlg as unknown as { prepareRestore(item: ConfigHistoryItem): Promise<void> }).prepareRestore(histItem);
    // Inzwischen steigt state.revision durch fremde Änderung auf 8
    st.revision = 8;

    // 2. Bestätigen muss mit Revision 7 (aus Trockenlauf) erfolgen → stale_revision → nicht schließen, neu prüfen
    await (dlg as unknown as { doRestore(): Promise<void> }).doRestore();
    expect(sent[1]).toEqual({ id: "42", rev: 7, dry: false });
    expect(closedCount).toBe(0);
    // Neuer Trockenlauf wurde geholt (Revision 8, zeigt nun auch gelöschte Gruppe Ostern Garten)
    expect(sent[2]).toMatchObject({ id: "42", dry: true });
    const render = (): TemplateResult => (dlg as unknown as { render(): TemplateResult }).render();
    expect(renderText(render())).toContain("Ostern Garten");

    // 3. Erneute Bestätigung sendet jetzt Revision 8 → Erfolg und schließt Dialog
    await (dlg as unknown as { doRestore(): Promise<void> }).doRestore();
    expect(sent[3]).toEqual({ id: "42", rev: 8, dry: false });
    expect(closedCount).toBe(1);
  });
});

describe("F7: Pause mit Ende zeigt Automatik als aus", () => {
  it("F7: Gruppenkarte und Editor nutzen state.now für paused_until, binden live() und senden command/automation enabled true", async () => {
    const calls: { id: string; enabled: boolean }[] = [];
    // Zeitstempel bewusst in der Vergangenheit bzgl. Browser-Uhr, aber paused_until liegt nach state.now
    const g = makeGroupView(makeGroupDoc());
    g.status = "paused";
    g.automation = { enabled: true, paused_until: "2020-01-01T12:00:00Z", subgroups: {} };
    const st = makeState(g);
    st.now = "2020-01-01T10:00:00Z";
    const apiMock: Partial<Api> = {
      commandAutomation: async (id: string, enabled: boolean) => {
        calls.push({ id, enabled });
        return null;
      },
    };

    // Gruppenkarte (ds-groups)
    const groupsEl = new DsGroups();
    groupsEl.ctx = makeCtx(st, apiMock);
    const groupsRender = (groupsEl as unknown as { render(): TemplateResult }).render();
    const cardSwitch = collectInputs(groupsRender).find((x) => x.attrs["aria-label"] === groupsEl.ctx.t("group.automation_of", { name: g.name }));
    expect(cardSwitch?.attrs[".checked"]).toBe(false);
    expect(isLiveBinding(cardSwitch?.rawAttrs[".checked"])).toBe(true);
    const cardText = renderText(groupsRender);
    expect(cardText).toContain(`${groupsEl.ctx.t("group.automation")} · ${groupsEl.ctx.t("group.automation_paused")}`);
    cardSwitch?.onChange?.({ target: { checked: true } } as unknown as Event);
    await flush();
    expect(calls[0]).toEqual({ id: "stube", enabled: true });

    // Editor (ds-group-editor)
    const editor = new DsGroupEditor();
    editor.ctx = makeCtx(st, apiMock);
    editor.setGroup("stube");
    const edRender = (editor as unknown as { render(): TemplateResult }).render();
    const edSwitch = collectInputs(edRender).find((x) => x.attrs["aria-label"] === editor.ctx.t("group.automation_of", { name: g.name }));
    expect(edSwitch?.attrs[".checked"]).toBe(false);
    expect(isLiveBinding(edSwitch?.rawAttrs[".checked"])).toBe(true);
    edSwitch?.onChange?.({ target: { checked: true } } as unknown as Event);
    await flush();
    expect(calls[1]).toEqual({ id: "stube", enabled: true });

    // Sobald state.now die Pause erreicht/überschreitet, ist der Schalter wieder an
    st.now = "2020-01-01T12:00:00Z";
    const cardAfter = collectInputs((groupsEl as unknown as { render(): TemplateResult }).render()).find(
      (x) => x.attrs["aria-label"] === groupsEl.ctx.t("group.automation_of", { name: g.name }),
    );
    expect(cardAfter?.attrs[".checked"]).toBe(true);
    expect(isAutomationActive({ enabled: false, paused_until: null }, "2020-01-01T10:00:00Z")).toBe(false);
    expect(isAutomationActive({ enabled: true, paused_until: null }, "2020-01-01T10:00:00Z")).toBe(true);
    expect(isAutomationActive({ enabled: true, paused_until: "2020-01-01T10:00:01Z" }, "2020-01-01T10:00:00Z")).toBe(false);
    expect(isAutomationActive({ enabled: true, paused_until: "2020-01-01T09:59:59Z" }, "2020-01-01T10:00:00Z")).toBe(true);
    editor.disconnectedCallback();
  });
});

describe("F8: Anwesenheit Auswahlfelder (Radiogruppen)", () => {
  it("F8: Gruppe und Untergruppen haben jeweils einen eigenen festen Namen je Auswahl und binden checked mit live()", () => {
    const doc = makeGroupDoc();
    doc.presence = {
      mode: "only_when_present",
      early_off_at: null,
      sources: [{ entity_id: "person.alex", kind: "tracker" }],
    };
    doc.subgroups = [
      {
        id: "balkon",
        name: "Balkon",
        excluded_windows: [],
        early_end: {},
        presence: "own",
        presence_config: {
          mode: "only_when_present",
          early_off_at: null,
          sources: [{ entity_id: "binary_sensor.flur", kind: "motion", absent_after_min: 90 }],
        },
      },
      {
        id: "group",
        name: "Kollisionstest",
        excluded_windows: [],
        early_end: {},
        presence: "own",
        presence_config: {
          mode: "early_off_when_present",
          early_off_at: { type: "time", time: "22:30", not_before: null, not_after: null },
          sources: [{ entity_id: "input_boolean.urlaub", kind: "helper", present_when_on: true }],
        },
      },
    ];

    const editor = new DsGroupEditor();
    editor.ctx = makeCtx(makeState(makeGroupView(doc)));
    editor.setGroup("stube");

    const rendered = (editor as unknown as { render(): TemplateResult }).render();
    const radios = collectInputs(rendered).filter((x) => x.attrs["type"] === "radio");
    expect(radios).toHaveLength(9);

    const groupRadios = radios.slice(0, 3);
    const balkonRadios = radios.slice(3, 6);
    const secondRadios = radios.slice(6, 9);

    // Innerhalb jeder Auswahl haben alle 3 Felder denselben Namen (für Pfeiltasten & Screenreader)
    const names = (list: InputMatch[]) => [...new Set(list.map((r) => r.attrs["name"]))];
    expect(names(groupRadios)).toHaveLength(1);
    expect(names(balkonRadios)).toHaveLength(1);
    expect(names(secondRadios)).toHaveLength(1);

    // Die Namen der drei Auswahlen überschneiden sich nicht (auch nicht bei Untergruppe id="group")
    expect(new Set([...names(groupRadios), ...names(balkonRadios), ...names(secondRadios)]).size).toBe(3);

    // Alle Felder binden checked mit live()
    for (const r of radios) expect(isLiveBinding(r.rawAttrs[".checked"])).toBe(true);

    editor.disconnectedCallback();
  });
});

describe("F9: Gerät im Editor entfernen bei ungespeicherten Änderungen", () => {
  it("F9: nach bestätigtem member/remove bleiben übrige Änderungen erhalten und speicherbar (ohne remoteChanged); Abbruch ändert nichts", async () => {
    const doc = makeGroupDoc();
    doc.members.push({ id: "m1", entity_id: "light.b", decor_name: "Baum", subgroup_id: null, order: 1 });
    const g = makeGroupView(doc, 1);
    g.members.push({ ...g.members[0]!, id: "m1", entity_id: "light.b", decor_name: "Baum", order: 1 });
    const st = makeState(g);

    const dlg = new DsDialogs();
    const editor = new DsGroupEditor();
    const apiMock: Partial<Api> = {
      state: async () => structuredClone(st),
      memberRemove: async (gid: string, mid: string) => {
        const grp = st.groups[gid]!;
        grp.members = grp.members.filter((x) => x.id !== mid);
        grp.config.members = grp.config.members.filter((x) => x.id !== mid);
        grp.revision += 1;
        st.revision += 1;
        // Wie echtes Backend: Delta trifft vor dem Ergebnis beim Editor ein
        editor.ctx = { ...editor.ctx, state: structuredClone(st) };
        (editor as unknown as { willUpdate(c: Map<string, unknown>): void }).willUpdate(new Map([["ctx", undefined]]));
        return { results: [{ entity_id: "light.a", result: "sent" }] };
      },
    };
    const baseCtx = makeCtx(st, apiMock);
    const sharedCtx: Ctx = {
      ...baseCtx,
      release: (p) => (dlg as unknown as { openRelease(x: typeof p): Promise<boolean> }).openRelease(p),
    };
    dlg.ctx = sharedCtx;
    editor.ctx = sharedCtx;
    (dlg as unknown as { close(): void }).close = () => (dlg as unknown as { closed(): void }).closed();
    editor.setGroup("stube");

    // Ungespeicherte Änderung am Gruppennamen vornehmen
    (editor as unknown as { mutate(fn: (d: GroupDoc) => void): void }).mutate((d) => {
      d.name = "Geänderter Name";
    });
    expect((editor as unknown as { isDirty(): boolean }).isDirty()).toBe(true);

    // 1. Abgebrochene Rückfrage: ändert nichts
    const removeBtn = () =>
      collectButtons((editor as unknown as { render(): TemplateResult }).render()).find(
        (b) => b.attrs["aria-label"] === editor.ctx.t("editor.remove_device", { name: "Stern" }),
      );
    expect(removeBtn()).toBeDefined();
    removeBtn()?.onClick?.();
    await flush();
    // Dialog schließen ohne zu bestätigen (Abbruch)
    (dlg as unknown as { closed(): void }).closed();
    await flush();
    expect((editor as unknown as { draft: GroupDoc }).draft.members.map((m) => m.id)).toEqual(["m0", "m1"]);
    expect((editor as unknown as { draft: GroupDoc }).draft.name).toBe("Geänderter Name");
    expect((editor as unknown as { baseRevision: number }).baseRevision).toBe(1);
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);

    // 2. Bestätigte Rückfrage: member/remove läuft, Entwurf & Basis werden abgeglichen
    removeBtn()?.onClick?.();
    await flush();
    await (dlg as unknown as { doRelease(): Promise<void> }).doRelease();
    await flush();

    const draftAfter = (editor as unknown as { draft: GroupDoc }).draft;
    expect(draftAfter.members.map((m) => m.id)).toEqual(["m1"]);
    expect(draftAfter.name).toBe("Geänderter Name");
    expect((editor as unknown as { baseRevision: number }).baseRevision).toBe(2);
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);
    expect((editor as unknown as { isDirty(): boolean }).isDirty()).toBe(true);

    editor.disconnectedCallback();
  });
});

describe("F10: Änderung während des Speicherns und group/update-Deltas", () => {
  it("F10: neue Eingabe während save() bleibt ungespeichert und sofort speicherbar; eigene Deltas lösen kein remoteChanged aus, echte Fremdänderung danach schon", async () => {
    const doc = makeGroupDoc();
    const st = makeState(makeGroupView(doc, 1));
    const updates: { group: GroupDoc; rev: number }[] = [];
    const resolvers: ((v: { group_revision: number; revision: number }) => void)[] = [];
    let dirtyFlag = false;

    const editor = new DsGroupEditor();
    const triggerCtx = (): void => {
      editor.ctx = { ...editor.ctx, state: structuredClone(st) };
      (editor as unknown as { willUpdate(c: Map<string, unknown>): void }).willUpdate(new Map([["ctx", undefined]]));
    };

    const apiMock: Partial<Api> = {
      update: (group: GroupDoc, rev: number) => {
        updates.push({ group: structuredClone(group), rev });
        if (updates.length === 1) {
          return new Promise<{ group_revision: number; revision: number }>((resolve) => {
            resolvers.push(resolve);
          });
        }
        // Zweites Speichern: Delta vor dem Ergebnis
        st.groups["stube"]!.config = structuredClone(group);
        st.groups["stube"]!.name = group.name;
        st.groups["stube"]!.revision = rev + 1;
        st.revision += 1;
        triggerCtx();
        return Promise.resolve({ group_revision: rev + 1, revision: st.revision });
      },
    };

    const baseCtx = makeCtx(st, apiMock);
    editor.ctx = {
      ...baseCtx,
      dirty: { ...baseCtx.dirty, set: (f: boolean) => (dirtyFlag = f) },
    };
    editor.setGroup("stube");

    // 1. Erste Änderung und Speichern starten
    (editor as unknown as { mutate(fn: (d: GroupDoc) => void): void }).mutate((d) => {
      d.name = "Stand 1";
    });
    const save1 = (editor as unknown as { save(): Promise<void> }).save();
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ rev: 1 });
    expect(updates[0]?.group.name).toBe("Stand 1");

    // 2. Während des Speicherns: weitere Eingabe „Stand 2“
    (editor as unknown as { mutate(fn: (d: GroupDoc) => void): void }).mutate((d) => {
      d.name = "Stand 2";
    });

    // 3. Zwei eigene Deltas treffen vor dem Ergebnis von group/update ein
    st.groups["stube"]!.config = structuredClone(updates[0]!.group);
    st.groups["stube"]!.name = "Stand 1";
    st.groups["stube"]!.revision = 2;
    st.revision = 10;
    triggerCtx();
    triggerCtx();
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);
    expect((editor as unknown as { draft: GroupDoc }).draft.name).toBe("Stand 2");

    // 4. Erstes Speichern liefert { group_revision: 2, revision: 10 }
    resolvers[0]?.({ group_revision: 2, revision: 10 });
    await save1;

    // Gesendeter Stand („Stand 1“) ist Basis; „Stand 2“ bleibt ungespeichert und speicherbar
    expect((editor as unknown as { draft: GroupDoc }).draft.name).toBe("Stand 2");
    expect((JSON.parse((editor as unknown as { base: string }).base) as GroupDoc).name).toBe("Stand 1");
    expect((editor as unknown as { baseRevision: number }).baseRevision).toBe(2);
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);
    expect((editor as unknown as { isDirty(): boolean }).isDirty()).toBe(true);
    expect(dirtyFlag).toBe(true);

    // 5. Zweites Speichern sofort mit group_revision 2 erfolgreich
    await (editor as unknown as { save(): Promise<void> }).save();
    expect(updates).toHaveLength(2);
    expect(updates[1]?.rev).toBe(2);
    expect(updates[1]?.group.name).toBe("Stand 2");
    expect((editor as unknown as { baseRevision: number }).baseRevision).toBe(3);
    expect((editor as unknown as { isDirty(): boolean }).isDirty()).toBe(false);
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);
    expect(dirtyFlag).toBe(false);

    // 6. Echte fremde Änderung danach wird weiterhin gemeldet
    (editor as unknown as { mutate(fn: (d: GroupDoc) => void): void }).mutate((d) => {
      d.name = "Stand 3";
    });
    st.groups["stube"]!.revision = 4;
    st.revision = 12;
    triggerCtx();
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(true);

    editor.disconnectedCallback();
  });

  it("F10: bei Fehler während save() bleibt alles wie vor dem Klick", async () => {
    const doc = makeGroupDoc();
    const st = makeState(makeGroupView(doc, 1));
    let dirtyFlag = false;
    const editor = new DsGroupEditor();
    const baseCtx = makeCtx(st, {
      update: async () => {
        throw new ApiError("stale_revision", "stale");
      },
    } as unknown as Partial<Api>);
    editor.ctx = {
      ...baseCtx,
      dirty: { ...baseCtx.dirty, set: (f: boolean) => (dirtyFlag = f) },
    };
    editor.setGroup("stube");

    (editor as unknown as { mutate(fn: (d: GroupDoc) => void): void }).mutate((d) => {
      d.name = "Geändert";
    });
    const baseBefore = (editor as unknown as { base: string }).base;
    await (editor as unknown as { save(): Promise<void> }).save();

    expect((editor as unknown as { saving: boolean }).saving).toBe(false);
    expect((editor as unknown as { base: string }).base).toBe(baseBefore);
    expect((editor as unknown as { baseRevision: number }).baseRevision).toBe(1);
    expect((editor as unknown as { draft: GroupDoc }).draft.name).toBe("Geändert");
    expect((editor as unknown as { remoteChanged: boolean }).remoteChanged).toBe(false);
    expect((editor as unknown as { isDirty(): boolean }).isDirty()).toBe(true);
    expect(dirtyFlag).toBe(true);

    editor.disconnectedCallback();
  });

  it("F10: E2E-Mock bildet group/update nach (Stand, Delta vor Ergebnis, {group_revision, revision}, stale_revision, Verzögerung)", async () => {
    const createMock = await loadMockFactory();
    const mock = createMock(loadFixture(), { updateMs: 40 });
    const events: string[] = [];
    const unsub = await mock.hass.connection.subscribeMessage((ev: unknown) => {
      const e = ev as { type: string; groups?: Record<string, GroupView> };
      if (e.type === "delta") events.push(`delta:${e.groups?.["stube"]?.revision}`);
    }, { type: "decor_scheduler/subscribe" });
    await flush();

    const doc = structuredClone(mock.state.groups["stube"]!.config);
    doc.name = "Neu im Mock";

    // Falsche Revision → stale_revision
    await expect(
      mock.hass.callWS({ type: "decor_scheduler/group/update", group: doc, revision: 99 }),
    ).rejects.toMatchObject({ code: "stale_revision" });

    // Richtige Revision → Verzögerung, Delta vor Ergebnis, {group_revision, revision}, Stand aktualisiert
    const t0 = Date.now();
    const res = await mock.hass.callWS<{ group_revision: number; revision: number }>({
      type: "decor_scheduler/group/update",
      group: doc,
      revision: 1,
    });
    events.push(`result:${res.group_revision}`);
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeGreaterThanOrEqual(30);
    expect(res.group_revision).toBe(2);
    expect(typeof res.revision).toBe("number");
    expect(mock.state.groups["stube"]?.name).toBe("Neu im Mock");
    expect(mock.state.groups["stube"]?.revision).toBe(2);
    expect(events[0]).toBe("delta:2");
    expect(events.at(-1)).toBe("result:2");

    // Alte Revision 1 ist danach veraltet
    await expect(
      mock.hass.callWS({ type: "decor_scheduler/group/update", group: doc, revision: 1 }),
    ).rejects.toMatchObject({ code: "stale_revision" });
    unsub();
  });
});

describe("F11: Lizenzhinweise für gebündelte Abhängigkeiten", () => {
  it("F11: THIRD_PARTY_LICENSES.txt existiert, nennt alle dependencies aus package.json und enthält die vollständigen Lizenztexte", () => {
    const noticeUrl = new URL("../../custom_components/decor_scheduler/frontend/THIRD_PARTY_LICENSES.txt", import.meta.url);
    expect(existsSync(noticeUrl)).toBe(true);
    const content = readFileSync(noticeUrl, "utf8").replace(/\r\n/g, "\n");

    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      dependencies: Record<string, string>;
    };
    for (const dep of Object.keys(pkg.dependencies)) {
      expect(content, `Abhängigkeit ${dep}`).toContain(dep);
    }
    for (const litPkg of ["lit", "lit-html", "lit-element", "@lit/reactive-element"]) {
      expect(content, litPkg).toContain(litPkg);
    }

    const litLicense = readFileSync(new URL("../node_modules/lit/LICENSE", import.meta.url), "utf8").replace(/\r\n/g, "\n").trim();
    const mdiLicense = readFileSync(new URL("../node_modules/@mdi/js/LICENSE", import.meta.url), "utf8").replace(/\r\n/g, "\n").trim();
    expect(content).toContain(litLicense);
    expect(content).toContain(mdiLicense);
  });
});

function revisionEditor(api: Partial<Api>, revision = 1) {
  const editor = new DsGroupEditor();
  const st = makeState(makeGroupView(makeGroupDoc(), revision));
  editor.ctx = makeCtx(st, api);
  editor.setGroup("stube");
  const e = editor as unknown as {
    draft: GroupDoc;
    baseRevision: number;
    remoteChanged: boolean;
    mutate(fn: (doc: GroupDoc) => void): void;
    willUpdate(c: Map<string, unknown>): void;
    removeMember(member: GroupDoc["members"][number]): Promise<void>;
    replaceMember(member: GroupDoc["members"][number], pick: { entity_id: string }): Promise<void>;
    moveHere(pick: { entity_id: string }): Promise<void>;
    resetNames(scope: { kind: "group" }): Promise<void>;
    confirmNames(): Promise<void>;
    save(): Promise<void>;
  };
  const publish = () => {
    editor.ctx = { ...editor.ctx, state: structuredClone(st) };
    e.willUpdate(new Map([["ctx", undefined]]));
  };
  return { editor, e, st, publish };
}

describe("r02: Revisionsschutz bei Sofortaktionen", () => {
  for (const other of [true, false]) {
    it.each(["remove", "replace", "move", "names"])("%s mit Fremdänderung: " + other, async (action) => {
      const sent: number[] = [];
      const pick = { entity_id: "light.b" };
      const commit = () => {
        const g = st.groups.stube!;
        if (other) g.config.windows[0]!.label = "Extern";
        g.revision += other ? 2 : 1;
        st.revision += other ? 2 : 1;
        const m = g.config.members[0]!;
        if (action === "remove") g.config.members = [];
        if (action === "replace") m.entity_id = pick.entity_id;
        if (action === "move") g.config.members.push({ ...m, ...pick, id: "m1", order: 1 });
        if (action === "names") m.decor_name = "";
        publish();
      };
      const { editor, e, st, publish } = revisionEditor({
        state: async () => structuredClone(st),
        memberReplace: async () => commit(),
        memberAdd: async () => { commit(); return { member_id: "m1" }; },
        namesReset: async ({ dry_run }) => {
          if (!dry_run) commit();
          return { names: [{ group_id: "stube", member_id: "m0", entity_id: "light.a", decor_name: "Stern" }] };
        },
        update: async (_, rev) => {
          sent.push(rev);
          if (rev !== st.groups.stube!.revision) throw new ApiError("stale_revision", "stale");
          return { revision: st.revision + 1, group_revision: rev + 1 };
        },
      });
      editor.ctx = { ...editor.ctx, release: async () => { commit(); return true; } };
      e.mutate((doc) => { doc.name = "Lokal"; });
      const member = e.draft.members[0]!;
      if (action === "remove") await e.removeMember(member);
      if (action === "replace") await e.replaceMember(member, pick);
      if (action === "move") await e.moveHere(pick);
      if (action === "names") {
        await e.resetNames({ kind: "group" });
        await e.confirmNames();
      }
      expect(e.draft.name).toBe("Lokal");
      expect(e.remoteChanged).toBe(other);
      await e.save();
      expect(sent).toEqual([other ? 1 : 2]);
      if (other) expect(e.remoteChanged).toBe(true);
      editor.disconnectedCallback();
    });
  }
});

describe("r03: Fremdänderungen im Editor", () => {
  it("holt das Delta bei fehlgeschlagenem Speichern nach", async () => {
    const { editor, e, st, publish } = revisionEditor({
      update: async () => {
        st.groups.stube!.revision++;
        st.revision++;
        publish();
        throw new ApiError("stale_revision", "stale");
      },
    });
    e.mutate((doc) => { doc.name = "Lokal"; });
    await e.save();
    expect(e.remoteChanged).toBe(true);
    expect(e.draft.name).toBe("Lokal");
    expect(e.baseRevision).toBe(1);
    editor.disconnectedCallback();
  });

  it.each([true, false])("erkennt Revision 1 nach Löschen und Rückgängig, ungespeichert: %s", (dirty) => {
    const { editor, e, st, publish } = revisionEditor({}, 3);
    if (dirty) e.mutate((doc) => { doc.name = "Lokal"; });
    delete st.groups.stube;
    st.revision++;
    publish();
    st.groups.stube = makeGroupView({ ...makeGroupDoc(), name: "Extern" }, 1);
    st.revision++;
    publish();
    expect(e.remoteChanged).toBe(dirty);
    expect(e.draft.name).toBe(dirty ? "Lokal" : "Extern");
    editor.disconnectedCallback();
  });

  it("behält die gespeicherte Basis bis zum verspäteten eigenen Delta", async () => {
    const { editor, e, st, publish } = revisionEditor({
      update: async () => ({ revision: st.revision + 1, group_revision: 2 }),
    });
    e.mutate((doc) => { doc.name = "Lokal"; });
    await e.save();
    publish();
    expect(e.baseRevision).toBe(2);
    expect(e.draft.name).toBe("Lokal");
    st.groups.stube = makeGroupView(structuredClone(e.draft), 2);
    st.revision++;
    publish();
    expect(e.remoteChanged).toBe(false);
    editor.disconnectedCallback();
  });
});

describe("s05: Rückfrage während member/remove geschlossen", () => {
  it.each([false, true])("übernimmt den Erfolg im Editor, neue Rückfrage: %s", async (reopen) => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    const { editor, e, st, publish } = revisionEditor({
      state: async () => structuredClone(st),
      memberRemove: async () => {
        await pending;
        const g = st.groups.stube!;
        g.members = [];
        g.config.members = [];
        g.revision++;
        st.revision++;
        publish();
        return { results: [] };
      },
    });
    const dlg = new DsDialogs();
    const sheet = dlg as unknown as { close(): void; closed(): void; doRelease(): Promise<void> };
    sheet.close = () => sheet.closed();
    dlg.ctx = editor.ctx = { ...editor.ctx, release: (p) => dlg.openRelease(p) };
    e.mutate((doc) => { doc.name = "Lokal"; });
    const removed = e.removeMember(e.draft.members[0]!);
    const command = sheet.doRelease();
    sheet.closed();
    const next = reopen ? dlg.openRelease({ kind: "archive", groupId: "stube", name: "Test", devicesOn: 0 }) : null;
    finish();
    await command;
    await removed;
    if (next) {
      sheet.closed();
      expect(await next).toBe(false);
    }
    expect(e.draft.members).toEqual([]);
    expect(e.draft.name).toBe("Lokal");
    expect(e.baseRevision).toBe(2);
    expect(e.remoteChanged).toBe(false);
    editor.disconnectedCallback();
  });

  it("meldet den Fehler nach dem Schließen als Abbruch", async () => {
    const dlg = new DsDialogs();
    dlg.ctx = makeCtx(makeState(makeGroupView(makeGroupDoc(), 1)), {
      memberRemove: async () => { throw new ApiError("unknown_member", "missing"); },
    });
    const sheet = dlg as unknown as { closed(): void; doRelease(): Promise<void> };
    const result = dlg.openRelease({ kind: "remove-member", groupId: "stube", memberId: "m0", name: "Test", devicesOn: 0 });
    const command = sheet.doRelease();
    sheet.closed();
    await command;
    expect(await result).toBe(false);
  });
});

it("s06: verwirft nach erfolgreichem Speichern eine verspätete Prüfung der alten Revision", async () => {
  let saved!: () => void;
  let checked!: () => void;
  const { editor, e } = revisionEditor({
    update: async () => {
      await new Promise<void>((resolve) => { saved = resolve; });
      return { revision: 2, group_revision: 2 };
    },
    validate: async () => {
      await new Promise<void>((resolve) => { checked = resolve; });
      return {
        valid: false, errors: [{ path: "revision", code: "stale_revision", message: "x" }],
        warnings: [], diff: [], schedule: {}, affected: [],
      };
    },
  });
  const view = editor as unknown as { refresh(): Promise<void>; report: unknown; render(): TemplateResult };
  e.mutate((doc) => { doc.name = "Neu"; });
  const save = e.save();
  const refresh = view.refresh();
  saved();
  await save;
  checked();
  await refresh;
  expect(view.report).toBeNull();
  e.mutate((doc) => { doc.name = "Noch neuer"; });
  const button = collectButtons(view.render()).find((b) => b.text === editor.ctx.t("editor.save"));
  expect(button?.attrs["?disabled"]).toBe(false);
  editor.disconnectedCallback();
});

describe("t04: sauberer Editor und Fremdänderung während einer Sofortaktion", () => {
  const pick = { entity_id: "light.b" };
  for (const dirty of [false, true]) {
    // „zuerst“: eigenes Delta vor der Antwort auf state; „danach“: Delta erst später.
    it.each([
      ["remove", "zuerst"], ["remove", "danach"], ["replace", "zuerst"], ["replace", "danach"],
      ["move", "zuerst"], ["move", "danach"], ["names", "zuerst"], ["names", "danach"],
    ])("%s, eigenes Delta %s, ungespeichert: " + dirty, async (action, order) => {
      const sent: number[] = [];
      const foreign = () => {
        const g = st.groups.stube!;
        g.config.windows[0]!.label = "Extern";
        g.revision++;
        st.revision++;
        publish();
      };
      const own = () => {
        const g = st.groups.stube!;
        const m = g.config.members[0]!;
        if (action === "remove") g.config.members = [];
        if (action === "replace") m.entity_id = pick.entity_id;
        if (action === "move") g.config.members.push({ ...m, ...pick, id: "m1", order: 1 });
        if (action === "names") m.decor_name = "";
        g.revision++;
        st.revision++;
        if (order === "zuerst") publish();
      };
      const { editor, e, st, publish } = revisionEditor({
        state: async () => structuredClone(st),
        memberReplace: async () => { foreign(); own(); },
        memberAdd: async () => { foreign(); own(); return { member_id: "m1" }; },
        namesReset: async ({ dry_run }) => {
          if (!dry_run) { foreign(); own(); }
          return { names: [{ group_id: "stube", member_id: "m0", entity_id: "light.a", decor_name: "Stern" }] };
        },
        update: async (_, rev) => {
          sent.push(rev);
          if (rev !== st.groups.stube!.revision) throw new ApiError("stale_revision", "stale");
          return { revision: st.revision + 1, group_revision: rev + 1 };
        },
      });
      editor.ctx = { ...editor.ctx, release: async () => { foreign(); own(); return true; } };
      if (dirty) e.mutate((doc) => { doc.name = "Lokal"; });
      const member = e.draft.members[0]!;
      if (action === "remove") await e.removeMember(member);
      if (action === "replace") await e.replaceMember(member, pick);
      if (action === "move") await e.moveHere(pick);
      if (action === "names") {
        await e.resetNames({ kind: "group" });
        await e.confirmNames();
      }
      expect(e.remoteChanged).toBe(dirty);
      if (order === "danach") publish();
      expect(e.remoteChanged).toBe(dirty);
      if (dirty) {
        // Eigene Eingaben bleiben, die fremde Änderung wird nicht still überschrieben.
        expect(e.draft.name).toBe("Lokal");
        await e.save();
        expect(sent).toEqual([1]);
        expect(e.remoteChanged).toBe(true);
      } else {
        expect(e.draft).toEqual(st.groups.stube!.config);
        expect(e.baseRevision).toBe(3);
        e.mutate((doc) => { doc.name = "Lokal"; });
        await e.save();
        expect(sent).toEqual([3]);
        expect(e.remoteChanged).toBe(false);
      }
      editor.disconnectedCallback();
    });
  }
});
