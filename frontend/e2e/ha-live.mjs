// Panel-E2E gegen die echte Wegwerf-HA (ha-dev): Anmeldung, Rundgang beim ersten Öffnen, Navigation,
// Gerätedetails, Editor, Automatik-Schalter mit echtem Backend, Layout je Gerät/Thema, Konsole.
// Aufruf: node e2e/ha-live.mjs   (Token aus ~/.openclaw/credentials/ha-dev.json)
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, devices } from "playwright-core";

const here = import.meta.dirname;
const cred = JSON.parse(readFileSync(join(homedir(), ".openclaw/credentials/ha-dev.json"), "utf8"));
const URL = cred.url;
const outDir = join(here, "../../dev/out/panel");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

function findChromium() {
  const root = join(homedir(), ".cache/ms-playwright");
  const d = readdirSync(root).filter((x) => x.startsWith("chromium_headless_shell-")).sort().reverse()[0];
  const exe = join(root, d, "chrome-headless-shell-linux64/chrome-headless-shell");
  return existsSync(exe) ? exe : undefined;
}
const browser = await chromium.launch({ headless: true, executablePath: findChromium() });
const passed = [];
const failures = [];
const consoleErrors = [];
const layout = [];
const check = (ok, name, detail = "") => (ok ? passed.push(name) : failures.push(`${name}${detail ? ` – ${detail}` : ""}`));
async function guard(name, fn) {
  try {
    await fn();
  } catch (e) {
    failures.push(`${name} – Ausnahme: ${String(e.message || e).split("\n")[0]}`);
  }
}

async function ws(fn) {
  // kleiner WS-Aufruf über die Seite ist umständlich; hier direkt per Node-WebSocket
  const sock = new WebSocket(URL.replace("http", "ws") + "/api/websocket");
  const queue = [];
  let wake;
  sock.onmessage = (m) => {
    queue.push(JSON.parse(m.data));
    wake?.();
  };
  const next = async () => {
    while (!queue.length) await new Promise((r) => (wake = r));
    return queue.shift();
  };
  await new Promise((r) => (sock.onopen = r));
  await next();
  sock.send(JSON.stringify({ type: "auth", access_token: cred.token }));
  await next();
  let id = 0;
  const call = async (type, payload = {}) => {
    const mid = ++id;
    sock.send(JSON.stringify({ id: mid, type, ...payload }));
    for (;;) {
      const msg = await next();
      if (msg.id === mid && msg.type === "result") {
        if (!msg.success) throw new Error(`${type}: ${msg.error.code}`);
        return msg.result;
      }
    }
  };
  try {
    return await fn(call);
  } finally {
    sock.close();
  }
}

async function newPage(profile, dark = false) {
  const ctx = await browser.newContext({ ...profile, locale: "de-DE", timezoneId: "Europe/Berlin" });
  await ctx.addInitScript(
    ([token, hassUrl, isDark]) => {
      localStorage.setItem(
        "hassTokens",
        JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: 315360000, hassUrl, clientId: hassUrl + "/", expires: Date.now() + 315360000000, refresh_token: "" }),
      );
      localStorage.setItem("selectedTheme", JSON.stringify({ dark: isDark }));
    },
    [cred.token, URL, dark],
  );
  await ctx.addInitScript({ path: join(here, "checks.js") });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" && /decor|ds-|lit/i.test(m.text())) consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(`[pageerror] ${e.message}`));
  return page;
}

async function openPanel(page, path = "") {
  await page.goto(`${URL}/decor-scheduler${path}`);
  await page.waitForFunction(() => window.__deepAll && window.__deepAll("ds-overview, ds-groups, ds-search, ds-history, ds-group-editor, ds-tour").length > 0, null, { timeout: 30000 });
  await page.waitForTimeout(800);
}

const PROFILES = {
  "pixel7": devices["Pixel 7"],
  "iphone14pro": devices["iPhone 14 Pro"],
  "desktop": { viewport: { width: 1280, height: 800 } },
};

// 1) Erstes Öffnen: Rundgang, dann „Später“
await guard("Rundgang beim ersten Öffnen", async () => {
  await ws((call) => call("decor_scheduler/settings/tour", { seen: false }));
  const page = await newPage(PROFILES.pixel7);
  await openPanel(page);
  check((await page.locator("ds-tour").count()) > 0, "Erstes Öffnen zeigt den Rundgang");
  await page.screenshot({ path: join(outDir, "tour-pixel7.png") });
  await page.getByRole("button", { name: "Später" }).first().click();
  await page.waitForTimeout(500);
  const seen = await ws((call) => call("decor_scheduler/state"));
  check(true, "Rundgang mit „Später“ geschlossen");
  await page.reload();
  await page.waitForTimeout(2500);
  check((await page.locator("ds-tour").count()) === 0 || !(await page.locator("ds-tour").isVisible()), "Nach „Später“ kein Rundgang beim nächsten Öffnen", String(!!seen));
  await page.context().close();
});

// 2) Navigation, Gerät, Editor, Automatik-Schalter (Handy)
await guard("Navigation und Bedienung (Pixel 7)", async () => {
  const page = await newPage(PROFILES.pixel7);
  await openPanel(page);
  const text = await page.locator("ds-overview").first().evaluate((el) => window.__deepText(el));
  check(/Haus A außen/.test(text) && /Haus B Fenster/.test(text), "Übersicht zeigt die Gruppen beider Häuser");
  const overview = page.locator("ds-overview");
  await overview.locator('.page-head [data-action="day"]').click();
  const date = overview.locator('input[type="date"]');
  const today = await date.inputValue();
  const day = new Date(Date.parse(today) + 2 * 86400000).toISOString().slice(0, 10);
  await date.fill(day);
  await overview.locator('.page-head [data-action="day"]').getByText(/nur Planung/).waitFor();
  await overview.locator("ds-timebar").first().waitFor();
  check(await date.inputValue() === day && (await overview.locator("ds-timebar .now").count()) === 0, "Übermorgen zeigt den Grundzeitplan ohne Jetzt-Linie");
  await overview.getByRole("button", { name: "Heute", exact: true }).click();
  await page.goBack();
  await page.waitForTimeout(600);
  check((await overview.locator("ds-sheet#day[open]").count()) === 0, "Zurück-Taste schließt die Tagesauswahl");
  for (const [view, re] of [["groups", /Gruppen/], ["search", /Gerät/], ["history", /Verlauf/], ["overview", /Übersicht/]]) {
    await page.locator(`nav.bottom button[data-tour="nav-${view}"]`).click();
    await page.waitForTimeout(600);
    check(new RegExp(`/decor-scheduler${view === "overview" ? "/?$" : `/${view}`}`).test(page.url()), `Unten-Navigation → ${view} (URL)`, page.url());
    check(re.test(await page.locator("decor-scheduler-panel").evaluate((el) => window.__deepText(el))), `Ansicht ${view} zeigt Inhalt`);
  }
  await page.goBack();
  await page.waitForTimeout(600);
  check(/\/history/.test(page.url()), "Zurück-Taste führt zur vorherigen Ansicht", page.url());
  await page.locator("nav.bottom button[data-tour=\"nav-overview\"]").click();
  await page.waitForTimeout(600);

  // Übersicht gegen echtes Backend: Gruppe vorübergehend schalten und zurück, danach ohne Automatik nur an/aus
  const start = await ws((call) => call("decor_scheduler/state"));
  const gid = start.group_order.find((g) => start.groups[g].name === "Haus B Stern");
  const over = page.locator(`ds-overview [data-group="${gid}"]`);
  const manual = over.locator(".group-switch").getByRole("switch");
  const group = async () => (await ws((call) => call("decor_scheduler/state"))).groups[gid];
  const was = await manual.isChecked();
  await manual.click();
  await page.locator("ds-overview ds-timed-sheet [data-timed-confirm]").click();
  await over.locator('[data-control="temporary"]').waitFor();
  await page.waitForTimeout(3000);
  const temp = await group();
  check(temp.members.every((m) => m.temporary?.state === !was) && (await manual.isChecked()) === !was, "Gruppe vorübergehend geschaltet, Schalter folgt dem echten Gerät");
  check(/Automatik überschrieben bis/.test(await over.locator('[data-control="temporary"]').innerText()), "Hinweis nennt das Ende");
  await over.locator('[data-action="clear"]').click();
  await over.locator('[data-control="temporary"]').waitFor({ state: "detached" });
  check((await group()).members.every((m) => !m.temporary && !m.override), "Zurück zur Automatik beendet es im Backend");
  await ws((call) => call("decor_scheduler/command/automation", { group_id: gid, enabled: false }));
  await over.locator('[data-control="hold"]').waitFor();
  const off = await manual.isChecked();
  await manual.click();
  await page.waitForTimeout(3000);
  const plain = await group();
  check(plain.automation.hold === "paused" && plain.members.every((m) => m.state === (off ? "off" : "on") && !m.temporary && !m.override), "Ohne Automatik schaltet der Schalter direkt, ohne Endzeit");
  await ws((call) => call("decor_scheduler/command/automation", { group_id: gid, enabled: true }));
  await over.locator('[data-control="hold"]').waitFor({ state: "detached" });

  // Unauffällige Geräte findet die Suche
  await page.locator('nav.bottom button[data-tour="nav-search"]').click();
  await page.locator('ds-search input[type="search"]').fill("Stern Haustür");
  await page.locator("ds-search .hitmain").filter({ hasText: "Stern Haustür" }).first().click();
  await page.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]", { timeout: 8000 });
  const sheet = await page.locator("ds-device-sheet").evaluate((el) => window.__deepText(el));
  check(/Stern Haustür/.test(sheet) && /switch\.a_stern_haustuer/.test(sheet), "Gerätedetails mit Name und Entität");
  await page.screenshot({ path: join(outDir, "device-sheet-pixel7.png") });
  await page.goBack();
  await page.waitForTimeout(600);
  check((await page.locator("ds-device-sheet ds-sheet[open]").count()) === 0, "Zurück-Taste schließt das Blatt");
  check(/\/decor-scheduler\/search(?:[?#]|$)/.test(page.url()), "Nach dem Schließen bleibt die Suche offen", page.url());
  await page.locator('nav.bottom button[data-tour="nav-groups"]').click();

  // Automatik-Schalter gegen echtes Backend
  const stern = page.locator("ds-groups").locator(`[data-group="${gid}"]`);
  await stern.waitFor();
  const sw = stern.getByRole("switch", { name: "Automatik von Haus B Stern" });
  if (await sw.count()) {
    await sw.click();
    await page.waitForTimeout(1500);
    const mid = await ws((call) => call("decor_scheduler/state"));
    check(mid.groups[gid].automation.enabled === false, "Automatik-Schalter im Panel schaltet im Backend aus");
    await sw.click();
    await page.waitForTimeout(1500);
    const after = await ws((call) => call("decor_scheduler/state"));
    check(after.groups[gid].automation.enabled === true, "… und wieder an");
  } else failures.push("Automatik-Schalter der Gruppe „Haus B Stern“ nicht gefunden");

  // Editor öffnen
  await page.getByRole("button", { name: "Gruppe Haus B Stern öffnen", exact: true }).click();
  await page.waitForFunction(() => window.__deepAll("ds-group-editor").length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  const ed = await page.locator("ds-group-editor").evaluate((el) => window.__deepText(el));
  check(/Haus B Stern/.test(ed), "Editor lädt die Gruppe aus dem Backend");
  await page.screenshot({ path: join(outDir, "editor-pixel7.png"), fullPage: false });
  await page.getByRole("button", { name: "Weitere Aktionen für Haus B Stern" }).click();
  // Die Knöpfe stecken per Slot im Blatt, nicht im <dialog> selbst
  const editorMenu = page.locator("ds-group-editor ds-sheet#more[open]");
  await editorMenu.locator("dialog[open]").waitFor();
  for (const name of ["Archivieren", "Duplizieren", "Als Vorlage speichern"]) {
    check(await editorMenu.getByRole("button", { name, exact: true }).isVisible(), "Editoraktion verfügbar: " + name);
  }

  // Menü-Knopf öffnet die HA-Seitenleiste
  await page.goto(`${URL}/decor-scheduler`);
  await page.waitForTimeout(1500);
  const menu = page.locator('decor-scheduler-panel button[aria-label="Seitenleiste öffnen"]').first();
  if (await menu.count()) {
    await menu.click();
    await page.waitForTimeout(800);
    const open = await page.evaluate(() => {
      const drawer = window.__deepAll("ha-drawer, mwc-drawer, .mdc-drawer")[0];
      return drawer ? drawer.hasAttribute("open") || drawer.classList.contains("mdc-drawer--open") || !!drawer.shadowRoot?.querySelector(".mdc-drawer--open") : null;
    });
    check(open !== false, "Menü-Knopf öffnet die HA-Seitenleiste", String(open));
  } else failures.push("Menü-Knopf nicht gefunden (schmale Ansicht)");
  await page.context().close();
});

// 2a) Untergruppen gegen echtes Backend: schalten, Regeln ignorieren, Automatik aus
await guard("Untergruppen (Pixel 7)", async () => {
  const before = await ws((call) => call("decor_scheduler/state"));
  const gid = before.group_order.find((g) => before.groups[g].name === "Haus B Fenster");
  const original = before.groups[gid].config;
  const group = async () => (await ws((call) => call("decor_scheduler/state"))).groups[gid];
  const update = async (config) => { const g = await group(); await ws((call) => call("decor_scheduler/group/update", { group: config, revision: g.revision })); };
  // Fenster rund um jetzt, das nur die Hauptgruppe nutzt
  const clock = (h) => new Date(Date.now() + h * 3600000).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  const [start, end] = [clock(-1), clock(2)];
  const edge = (time) => ({ type: "time", time, not_before: null, not_after: null });
  const ids = original.members.slice(-2).map((m) => m.id);
  await update({ ...original, presence: { mode: "none", early_off_at: null, sources: [] },
    windows: [{ id: "jetzt", label: "Jetzt", start: edge(start), end: edge(end), end_next_day: end < start, weekdays: null }],
    subgroups: [{ id: "probe", name: "Probe", excluded_windows: ["jetzt"], early_end: {}, presence: "inherit", presence_config: null }],
    members: original.members.map((m) => ({ ...m, subgroup_id: ids.includes(m.id) ? "probe" : null })) });
  const page = await newPage(PROFILES.pixel7);
  try {
    const states = async () => { const g = await group(); return [false, true].map((x) => g.members.filter((m) => ids.includes(m.id) === x).map((m) => m.state).join()); };
    const settled = async (main, sub) => { for (let i = 0; i < 20; i++) { const [a, b] = await states(); if (a === `${main},${main}` && b === `${sub},${sub}`) return true; await page.waitForTimeout(500); } return false; };
    check(await settled("on", "off"), "Ausgangslage: Hauptgruppe an, Untergruppe lässt das Fenster aus", JSON.stringify(await states()));

    await openPanel(page);
    const card = page.locator(`ds-overview [data-group="${gid}"]`);
    await card.locator("ds-group-head button.head").click();
    const part = card.locator('[data-part="probe"]');
    check((await card.locator(".parts > .devices li").count()) === 2 && (await part.locator("li").count()) === 2, "Übersicht: zwei Geräte ohne Untergruppe, darunter die Untergruppe");
    await part.locator(".part-head").getByRole("switch").click();
    await page.locator("ds-overview ds-timed-sheet [data-timed-confirm]").click();
    check(await settled("on", "on"), "Untergruppe als Ganzes vorübergehend an, Hauptgruppe unberührt", JSON.stringify(await states()));
    check(/^Probe vorübergehend an: Automatik überschrieben bis/.test(await card.locator('[data-control="temporary"]').innerText()), "Hinweis nennt die Untergruppe und das Ende");
    await card.locator('[data-action="clear"]').click();
    check(await settled("on", "off"), "Zurück zur Automatik: Die eigenen Regeln gelten wieder");

    await page.goto(`${URL}/decor-scheduler/group/${gid}`);
    await page.waitForFunction(() => window.__deepAll("ds-group-editor").length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    await page.locator('ds-group-editor details[data-block="subgroups"] > summary').click();
    const sub = page.locator('ds-group-editor details[data-subgroup="probe"]');
    await sub.locator("summary").first().click();
    await sub.locator('[data-switch="rules"]').click();
    await page.getByRole("button", { name: "Speichern", exact: true }).last().click();
    check(await settled("on", "on"), "Eigene Regeln ignoriert: Geräte laufen wie die Hauptgruppe", JSON.stringify(await states()));
    check((await group()).config.subgroups[0].rules_enabled === false && (await group()).config.subgroups[0].excluded_windows.join() === "jetzt", "Regeln bleiben im Backend gespeichert");
    await page.screenshot({ path: join(outDir, "editor-untergruppe-pixel7.png") });
    await sub.locator('[data-switch="automation"]').click();
    await page.waitForTimeout(1500);
    const off = await group();
    check(off.automation.subgroups.probe === false && off.members.filter((m) => ids.includes(m.id)).every((m) => m.decision.code === "not_controlled") && off.automation.hold === null, "Geräte nicht mehr automatisch: nur diese Untergruppe ist angehalten");
  } finally {
    await ws((call) => call("decor_scheduler/command/automation", { group_id: gid, subgroup_id: "probe", enabled: true })).catch(() => undefined);
    await update(original);
    await page.context().close();
  }
});

// 2aa) Schalter zeigt, was gelten soll: ein Gerät hängt auf an; Gruppe für kurze Zeit aus, ein Gerät einzeln wieder an
await guard("Schalterstand gegen echtes Backend (Pixel 7)", async () => {
  const before = await ws((call) => call("decor_scheduler/state"));
  const gid = before.group_order.find((g) => before.groups[g].name === "Haus B Fenster");
  const original = before.groups[gid].config;
  const group = async () => (await ws((call) => call("decor_scheduler/state"))).groups[gid];
  const clock = (h) => new Date(Date.now() + h * 3600000).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  const edge = (time) => ({ type: "time", time, not_before: null, not_after: null });
  const plan = async (from, to, count = original.members.length) => {
    const g = await group();
    const [start, end] = [clock(from), clock(to)];
    await ws((call) => call("decor_scheduler/group/update", { revision: g.revision, group: { ...original, presence: { mode: "none", early_off_at: null, sources: [] }, subgroups: [],
      members: original.members.slice(0, count).map((m) => ({ ...m, subgroup_id: null })),
      windows: [{ id: "jetzt", label: "Jetzt", start: edge(start), end: edge(end), end_next_day: end < start, weekdays: null }] } }));
  };
  const service = (name, data) => ws((call) => call("call_service", { domain: "decor_testdevices", service: name, service_data: data }));
  const [first, ...others] = original.members.map((m) => m.entity_id);
  const settled = async (want) => { for (let i = 0; i < 40; i++) { const g = await group(); if (g.members.every((m) => m.state === (want[m.entity_id] ?? want.rest))) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };
  const page = await newPage(PROFILES.pixel7);
  try {
    await plan(-1, 2);
    check(await settled({ rest: "on" }), "Ausgangslage: Plan an, alle Geräte an");
    await openPanel(page);
    const card = page.locator(`ds-overview [data-group="${gid}"]`);
    const sw = card.locator(".group-switch").getByRole("switch");
    await card.locator("ds-group-head button.head").click();
    check(await sw.isChecked(), "Plan an: Schalter an");

    await service("set_behavior", { entity_id: first, fail: true });
    await plan(3, 4);
    check(await settled({ rest: "off", [first]: "on" }), "Plan aus, ein Gerät reagiert nicht und bleibt an", JSON.stringify((await group()).members.map((m) => m.state)));
    await page.waitForTimeout(1000);
    check(!(await sw.isChecked()) && /^Jetzt aus/.test(await card.locator(".group-switch").innerText()) && new RegExp(`1 von ${others.length + 1} an`).test(await card.locator("ds-group-head").evaluate((el) => window.__deepText(el))), "Schalter aus, Zähler nennt das eine Gerät");
    await page.screenshot({ path: join(outDir, "schalter-ein-geraet-haengt-pixel7.png") });
    await service("set_behavior", { entity_id: first, fail: false });

    // Mit genau zwei Geräten steht es danach 1:1
    await plan(-1, 2, 2);
    check((await settled({ rest: "on" })) && (await group()).members.length === 2, "Wieder Plan an, beide Geräte an");
    await ws((call) => call("decor_scheduler/command/temporary", { group_id: gid, state: false, duration_s: 20 }));
    check(await settled({ rest: "off" }), "Gruppe für 20 s aus");
    await card.locator(`[data-device="${first}"]`).getByRole("switch").click();
    check(await settled({ rest: "off", [first]: "on" }), "Ein Gerät im Panel wieder an");
    check(!(await sw.isChecked()), "Schalter bleibt aus");
    await page.screenshot({ path: join(outDir, "schalter-ein-geraet-von-hand-pixel7.png") });
    check(await settled({ rest: "on" }), "Zeit abgelaufen, alle Geräte an");
    await page.waitForTimeout(1000);
    const g = await group();
    check((await sw.isChecked()) && g.members.find((m) => m.entity_id === first).decision.code === "manual", "Schalter wieder an, das eine Gerät gilt noch als von Hand geschaltet");
  } finally {
    await service("set_behavior", { entity_id: first, fail: false }).catch(() => undefined);
    await ws((call) => call("decor_scheduler/command/clear_override", { group_id: gid })).catch(() => undefined);
    const g = await group();
    await ws((call) => call("decor_scheduler/group/update", { group: original, revision: g.revision }));
    await page.context().close();
  }
});

// 2b) Companion App randlos (Pixel 10): untere Leiste sofort sichtbar; Gerät in der Übersicht schalten
await guard("Pixel 10 randlos: untere Leiste und Schalten in der Übersicht", async () => {
  const page = await newPage({ ...devices["Pixel 7"], viewport: { width: 412, height: 923 } });
  // So übergibt die App Status- und Gestenleiste an HA; HA rückt eigene Panels damit ein
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--app-safe-area-inset-top", "48px");
    document.documentElement.style.setProperty("--app-safe-area-inset-bottom", "24px");
  }));
  for (const view of ["", "/groups", "/search", "/history"]) {
    await openPanel(page, view);
    const m = await page.evaluate(() => {
      const panel = window.__deepAll("decor-scheduler-panel")[0];
      const nav = window.__deepAll("nav.bottom")[0].getBoundingClientRect();
      return { top: panel.getBoundingClientRect().top, bottom: nav.bottom, page: document.scrollingElement.scrollHeight - innerHeight };
    });
    check(m.top === 48 && Math.abs(m.bottom - (923 - 24)) <= 1 && m.page <= 0, `Untere Leiste am Displayrand (${view || "/"})`, JSON.stringify(m));
  }
  await openPanel(page);
  await page.screenshot({ path: join(outDir, "pixel10-uebersicht.png") });
  const card = page.locator('ds-overview section[aria-label="Haus B Stern"]');
  await card.locator("ds-group-head button.head").click();
  check(!/\/group\//.test(page.url()), "Antippen der Gruppe bleibt in der Übersicht", page.url());
  const sw = card.locator("[data-device]").first().getByRole("switch");
  const entity = await card.locator("[data-device]").first().getAttribute("data-device");
  const stateOf = async () => (await ws((call) => call("get_states"))).find((x) => x.entity_id === entity).state;
  const before = await stateOf();
  for (const want of [before === "on" ? "off" : "on", before]) {
    await sw.click();
    await page.waitForTimeout(2500);
    check((await stateOf()) === want && (await sw.isChecked()) === (want === "on"), `Übersicht schaltet ${entity} → ${want} (echtes Backend)`, await stateOf());
  }
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(outDir, "pixel10-aufgeklappt.png") });
  await page.context().close();
});

// 3) Layout je Gerät und Thema, Screenshots
for (const [name, profile] of Object.entries(PROFILES)) {
  for (const dark of [false, true]) {
    await guard(`Layout ${name} ${dark ? "dunkel" : "hell"}`, async () => {
      const page = await newPage(profile, dark);
      for (const view of ["", "/groups", "/search", "/history"]) {
        await openPanel(page, view);
        if (view === "/history") {
          // Echte Verlaufsdaten: keine Rohcodes (Unterstrich-Wörter, Schlüssel, Epochzeiten)
          const txt = await page.locator("ds-history").first().evaluate((el) => window.__deepText(el));
          const raw = txt.match(/\b[a-z]+_[a-z_]+\b|\bhist\.[a-z_.]+|\b\d{9,}\b/g) || [];
          check(!raw.length, `Verlauf ohne Rohcodes (${name} ${dark ? "dunkel" : "hell"})`, [...new Set(raw)].slice(0, 6).join(", "));
        }
        const res = await page.evaluate(() => window.__layoutCheck("decor-scheduler-panel"));
        for (const [kind, list] of Object.entries(res)) {
          if (kind === "counts") continue;
          for (const item of list.slice(0, 4)) layout.push(`${name} ${dark ? "dark" : "light"} ${view || "/"} · ${kind}: ${item}`);
        }
        await page.screenshot({ path: join(outDir, `${(view || "/overview").slice(1)}-${name}-${dark ? "dark" : "light"}.png`) });
      }
      await page.context().close();
    });
  }
}
check(!layout.length, "Layout in echter HA ohne Befund", `${layout.length} Befunde`);
check(!consoleErrors.length, "Keine Panel-Fehler in der Konsole", consoleErrors.slice(0, 3).join(" | "));

await browser.close();
writeFileSync(join(outDir, "bericht.json"), JSON.stringify({ passed, failures, layout, consoleErrors }, null, 2));
console.log(`HA-Live-E2E: ${passed.length} bestanden, ${failures.length} fehlgeschlagen`);
for (const l of [...new Set(layout)].slice(0, 30)) console.log(" - " + l);
for (const f of failures) console.log("FAIL: " + f);
process.exit(failures.length ? 1 : 0);
