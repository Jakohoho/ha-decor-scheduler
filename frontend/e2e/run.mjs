// E2E und Layoutprüfung des Panels in headless Chromium gegen den Harness (kein echtes Home Assistant).
// Aufruf: npm run e2e   (vorher: npm run build)
// Umgebung: E2E_FAST=1 → kleinere Matrix; E2E_OUT=<Ordner> für Screenshots; E2E_BUNDLE_DIR=<Ordner> für ein extern gebautes Bundle.
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { chromium } from "playwright-core";

const here = import.meta.dirname;
const bundleDir = resolve(process.env.E2E_BUNDLE_DIR || join(here, "../../custom_components/decor_scheduler/frontend"));
const outDir = process.env.E2E_OUT || join(here, "out");
const FAST = process.env.E2E_FAST === "1";
const SKIP_LAYOUT = process.env.E2E_SKIP_LAYOUT === "1";
const SKIP_FUNCTIONAL = process.env.E2E_SKIP_FUNCTIONAL === "1";
/** Nur diese Szenen der Layout-Matrix (kommagetrennt), zum schnellen Nachprüfen. */
const ONLY_SCENES = process.env.E2E_SCENES ? process.env.E2E_SCENES.split(",") : null;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };

const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let file;
  if (url.pathname.startsWith("/bundle/")) file = join(bundleDir, normalize(url.pathname.slice(8)));
  else file = join(here, normalize(url.pathname === "/" ? "/harness.html" : url.pathname));
  if (!file.startsWith(bundleDir) && !file.startsWith(here)) return res.writeHead(403).end();
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Playwright sucht seinen eigenen Build; auf diesem Host liegt eine ältere Revision. Per Umgebung überschreibbar.
import { readdirSync } from "node:fs";
import { homedir } from "node:os";
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = join(homedir(), ".cache/ms-playwright");
  if (!existsSync(root)) return undefined;
  const dirs = readdirSync(root).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse();
  for (const d of dirs) {
    const exe = join(root, d, "chrome-headless-shell-linux64/chrome-headless-shell");
    if (existsSync(exe)) return exe;
  }
  return undefined;
}
const browser = await chromium.launch({ headless: true, executablePath: findChromium() });
const failures = [];
const passed = [];
const consoleErrors = [];

function check(cond, name, detail = "") {
  if (cond) passed.push(name);
  else failures.push(`${name}${detail ? ` – ${detail}` : ""}`);
}

async function newPage(width = 390, height = 844, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: extra.locale || "en-US", timezoneId: "Europe/Berlin", hasTouch: width < 700 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") consoleErrors.push(`[${m.type()}] ${m.text()}`);
  });
  page.on("pageerror", (e) => consoleErrors.push(`[pageerror] ${e.message}`));
  await page.addInitScript({ path: join(here, "checks.js") });
  return page;
}

async function open(page, params = {}) {
  const q = new URLSearchParams(params).toString();
  await page.goto(`${base}/harness.html?${q}`);
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForFunction(() => window.__deepAll("ds-overview, ds-groups, ds-search, ds-history, ds-group-editor, .center, ds-tour").length > 0, null, { timeout: 8000 });
  await page.waitForTimeout(250);
}

const calls = (page, name) => page.evaluate((n) => window.__calls.filter((c) => c.name === n).map((c) => c.msg), name);
const path = (page) => page.evaluate(() => location.pathname);
const deepText = (page, sel) => page.locator(sel).first().evaluate((el) => window.__deepText(el));
const text = deepText;
const sheetText = deepText;
const stube = (p) => p.locator('ds-groups [data-group="stube"]');
const editorMore = async (p) => {
  await p.locator("ds-group-editor .top .icon-btn").last().click();
  const menu = p.locator("ds-group-editor ds-sheet#more[open]");
  await menu.locator("dialog[open]").waitFor();
  return menu;
};
async function openBaumNotice(p) {
  const box = p.locator("ds-overview details.notes").filter({ hasText: "Baum Stube" }).first();
  if (!(await box.evaluate((el) => el.open))) await box.locator("summary").click();
  await box.locator(".notice-btn").filter({ hasText: "Baum Stube" }).first().click();
}
const openMissingDevice = async (p) => {
  await p.locator("ds-overview details.notes > summary").first().click();
  await p.locator("ds-overview .notes .notice-btn").filter({ hasText: "Lichterkette Tür" }).first().click();
};
const card = (p, id = "stube") => p.locator(`ds-overview [data-group="${id}"]`);
const manualSwitch = (p, id = "stube") => card(p, id).locator(".group-switch").getByRole("switch");
const openSheet = async (p, view, id) => {
  const sheet = p.locator(`${view} ds-sheet#${id}[open]`);
  await p.locator(`${view} .page-head [data-action="${id}"]`).click();
  await sheet.locator("dialog[open]").waitFor();
  return sheet;
};
/** Untergruppe im Editor aufklappen (öffnet bei Bedarf den Block). */
const openSub = async (p, id) => {
  const block = p.locator('ds-group-editor details[data-block="subgroups"]');
  if (!(await block.evaluate((el) => el.open))) await block.locator("summary").first().click();
  const sub = p.locator(`ds-group-editor details[data-subgroup="${id}"]`);
  if (!(await sub.evaluate((el) => el.open))) await sub.locator("summary").first().click();
  return sub;
};
/** Ändert eine Gruppe im Mock und schickt sie wie das Backend an das Panel. */
const patchGroup = async (p, id, patch) => {
  await p.evaluate(([gid, x]) => {
    const g = Object.assign(window.__mock.state.groups[gid], x);
    window.__mock.sync();
    for (const e of window.__mock.subs) if (e.active) e.cb({ type: "delta", groups: { [gid]: structuredClone(g) } });
  }, [id, patch]);
  await p.waitForTimeout(100);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------------------------------------ Funktionstests

let page;
async function functional() {
  page = await newPage();
  const guard = async (name, fn) => {
    try {
      await fn();
    } catch (err) {
      failures.push(`${name} – Ausnahme: ${err.message.split("\n").slice(0, 4).join(" | ")}`);
      await page?.screenshot({ path: join(outDir, `fail-${name.split(".")[0]}.png`) }).catch(() => undefined);
    }
  };
  void guard;

  await guard("1. Nicht-Admin: nichts geladen, kein einziger WS-Aufruf", async () => {

  await open(page, { admin: "0" });
  check((await text(page, ".center")).includes("administrators"), "Nicht-Admin sieht nur den Hinweis");
  check((await page.evaluate(() => window.__calls.length)) === 0, "Nicht-Admin: kein WS-Aufruf");
  await page.context().close();

  });
  await guard("2. Übersicht", async () => {

  page = await newPage();
  await open(page);
  const overview = await deepText(page, "ds-overview");
  check(overview.includes("Weihnachten Stube") && overview.includes("Baum Stube"), "Übersicht zeigt Gruppe und Deko-Namen bei Auffälligkeiten");
  check(overview.includes("Winter Flur") && /paused/i.test(overview), "Pausierte Gruppe zeigt ihren Status");
  check(/switched by hand/i.test(overview), "Handbetrieb steht bei den Auffälligkeiten");
  check(/not reachable|offline/i.test(overview), "Nicht erreichbares Gerät wird benannt");
  check(!overview.includes("Fenstersterne"), "Unauffällige Geräte stehen nicht einzeln in der Übersicht");
  check((await page.locator("ds-overview ds-timebar").count()) === 2, "Ein Grundzeitplan je Gruppe");
  check((await page.locator("ds-overview ds-timebar .now").count()) === 2, "Heute zeigt der Plan die Jetzt-Linie");
  check((await page.evaluate(() => window.__deepAll("*").filter((e) => e.localName.startsWith("ha-") && e.localName !== "ha-panel-custom").length)) === 0, "Keine ha-*-Elemente im DOM");
  const notes = page.locator("ds-overview details.notes").first();
  const hint = notes.locator(".notice-btn").first();
  check(!(await hint.isVisible()), "Gruppenhinweise zunächst eingeklappt");
  await notes.locator("summary").click();
  check(await hint.isVisible(), "Hinweiszeile am Handy");

  });
  await guard("2a. Datum ab übermorgen: Grundzeitplan ohne Jetzt-Linie", async () => {
    const overview = page.locator("ds-overview");
    const head = overview.locator('.page-head [data-action="day"]');
    const [title, button, page_] = await Promise.all([overview.locator("h1"), head, overview.locator(".page-head")].map((l) => l.boundingBox()));
    check(button.x > title.x + title.width && Math.abs(button.y + button.height / 2 - title.y - title.height / 2) < 12 && Math.abs(button.x + button.width - page_.x - page_.width) < 2, "Tag steht neben der Überschrift am rechten Rand", JSON.stringify({ title, button }));
    check(!(await overview.locator('input[type="date"]').count()), "Tagesauswahl zunächst zu");
    const sheet = await openSheet(page, "ds-overview", "day");
    const box = await sheet.locator("dialog").boundingBox();
    check(box.height < 844 * 0.7, "Tagesauswahl ist ein kleines Fenster, kein Vollbild", String(box.height));
    check((await sheet.locator(".btn.chip").allInnerTexts()).join() === "Yesterday,Today,Tomorrow", "Gestern, Heute, Morgen bleiben");
    const date = overview.locator('input[type="date"]');
    const today = await date.inputValue();
    const day = new Date(Date.parse(today) + 2 * 86400000).toISOString().slice(0, 10);
    const previewsBefore = (await calls(page, "preview")).length;
    await date.fill(day);
    await head.getByText(/plan only/).waitFor();
    await overview.locator("ds-timebar").first().waitFor();
    const requests = (await calls(page, "preview")).slice(previewsBefore);
    check(["stube", "flur"].every((gid) => requests.some((q) => q.group_id === gid && q.date === today && q.days === 4)), "Übermorgen lädt einen Vorschau-Zeitraum einschließlich gewähltem Tag");
    check(await date.inputValue() === day && (await overview.locator("ds-timebar .now").count()) === 0, "Zukunftsplan zeigt ausgewähltes Datum ohne Jetzt-Linie");
    await overview.getByRole("button", { name: "Today", exact: true }).click();
    await overview.locator("ds-timebar .now").first().waitFor({ state: "attached" });
    check(await date.inputValue() === today, "Heute setzt die Datumsauswahl zurück");
    const only = sheet.getByRole("checkbox", { name: "Only noteworthy" });
    await only.check();
    check((await overview.locator("[data-group]").count()) === 1 && (await overview.locator("[data-occasion]").count()) === 1, "„Nur Auffälliges“ blendet unauffällige Gruppen samt Anlass aus");
    await only.uncheck();
    check((await overview.locator("[data-group]").count()) === 2, "Haken weg zeigt wieder alle Gruppen");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
  });

  await guard("2c. Gruppe in der Übersicht aufklappen und Geräte direkt schalten", async () => {
    const p = await newPage();
    await open(p, { echo: "600" });
    const overview = p.locator("ds-overview");
    check((await overview.locator(".occ h2").allInnerTexts()).join() === "Christmas,Winter", "Übersicht ist nach Anlässen sortiert wie der Tab Gruppen");
    const head = overview.locator("ds-group-head button.head").filter({ hasText: "Weihnachten Stube" });
    const row = overview.locator('[data-device="light.fenster"]');
    const sw = row.getByRole("switch", { name: "Fenstersterne" });
    check(await head.getAttribute("aria-expanded") === "false" && !(await row.count()), "Geräte zunächst eingeklappt");
    await head.click();
    check(await head.getAttribute("aria-expanded") === "true" && (await row.isVisible()), "Antippen klappt die Geräte auf");
    check((await path(p)) === "/decor-scheduler", "… und führt nicht in den Editor");
    check((await overview.locator("[data-device]").count()) === 4, "Alle Geräte der Gruppe stehen in der Liste");
    const before = await sw.isChecked();
    await sw.click();
    const sent = await calls(p, "command/switch");
    check(sent.length === 1 && sent[0].group_id === "stube" && sent[0].member_ids.join() === "m0" && sent[0].state === !before, "Schalter → command/switch nur für dieses Gerät", JSON.stringify(sent[0]));
    await p.waitForTimeout(200);
    check((await sw.isChecked()) === !before && /waiting/.test(await deepText(p, 'ds-overview [data-device="light.fenster"]')), "Schalter springt nicht zurück, solange das Gerät noch nicht geantwortet hat");
    await p.waitForTimeout(700);
    check((await sw.isChecked()) === !before && !/waiting/.test(await deepText(p, 'ds-overview [data-device="light.fenster"]')), "Nach der Rückmeldung zeigt er den echten Zustand");
    await p.evaluate(() => { const g = window.__mock.state.groups.stube; g.members[0].state = g.members[0].state === "on" ? "off" : "on"; });
    await overview.locator('[data-device="light.baum"]').getByRole("switch").click();
    await p.waitForTimeout(900);
    check((await sw.isChecked()) === before, "Schaltet jemand anders, folgt der Schalter dem Gerät");
    const dead = overview.locator("[data-device]").filter({ has: p.locator("input:disabled") });
    check((await dead.count()) === 1 && /not reachable/.test(await dead.first().innerText()), "Nicht erreichbares Gerät ist gesperrt und beschriftet", String(await dead.count()));
    await head.click();
    check(!(await row.count()), "Zweites Antippen klappt wieder zu");
    await p.context().close();

    const f = await newPage();
    await open(f, { fail: "command/switch" });
    await f.locator("ds-overview ds-group-head button.head").first().click();
    const fsw = f.locator('ds-overview [data-device="light.fenster"]').getByRole("switch");
    const was = await fsw.isChecked();
    await fsw.click();
    await f.waitForTimeout(200);
    check((await fsw.isChecked()) === was && (await f.locator(".toast.error").count()) === 1, "Fehler beim Schalten: Meldung, Schalter zeigt wieder den echten Zustand");
    await f.context().close();
  });
  await guard("2d. Untere Leiste sofort sichtbar (Statusleiste und Gestenleiste abgezogen)", async () => {
    // letzter Fall: Samsung mit Drei-Tasten-Leiste (höher als die Gestenleiste)
    for (const [w, h, inset] of [[412, 923], [360, 640], [923, 412], [384, 832, "30,48"]]) {
      const p = await newPage(w, h);
      for (const route of ["", "/groups", "/search", "/history", "/group/stube"]) {
        await open(p, inset ? { route, inset } : { route });
        const m = await p.evaluate(() => {
          const nav = window.__deepAll("nav.bottom")[0].getBoundingClientRect();
          const inset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-bottom"));
          const doc = document.scrollingElement;
          return { gap: window.innerHeight - inset - nav.bottom, height: nav.height, scroll: doc.scrollHeight - doc.clientHeight };
        });
        check(Math.abs(m.gap) <= 1 && m.height >= 56 && m.scroll <= 0, `Untere Leiste am Displayrand, Seite selbst scrollt nicht (${w}×${h}${inset ? ` Rand ${inset}` : ""} ${route || "/"})`, JSON.stringify(m));
      }
      await p.context().close();
    }
  });
  await guard("2e. Speicherleiste im Editor verdeckt am Ende nichts", async () => {
    const p = await newPage(390, 800);
    await open(p, { route: "/group/stube" });
    await openSub(p, "balkon");
    await p.locator('ds-group-editor [data-subgroup="balkon"] select[data-early="abend"]').selectOption("at");
    await p.locator("ds-group-editor .savebar").waitFor();
    const m = await p.evaluate(() => {
      const main = window.__deepAll("main")[0];
      main.scrollTop = main.scrollHeight;
      const bar = window.__deepAll(".savebar")[0].getBoundingClientRect();
      const blocks = window.__deepAll("ds-group-editor details.block").map((e) => e.getBoundingClientRect().bottom);
      return { bar: Math.round(bar.top), content: Math.round(Math.max(...blocks)), scrolled: main.scrollTop };
    });
    check(m.scrolled > 0 && m.content <= m.bar, "Ganz nach unten gescrollt liegt der ganze Editor über der Speicherleiste", JSON.stringify(m));
    await p.context().close();
  });
  await guard("2b. Menü-Knopf löst hass-toggle-menu aus (nur narrow)", async () => {

  await page.locator("header .icon-btn").first().click();
  check((await page.evaluate(() => window.__menu)) === 1, "☰ löst hass-toggle-menu aus");

  });
  await guard("3. Gerät öffnen → Blatt mit Prüfkette; Zurück schließt zuerst das Blatt", async () => {

  await openBaumNotice(page);
  await page.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]");
  const sheet = await sheetText(page, "ds-device-sheet ds-sheet");
  check(/Decision chain now/.test(sheet) && /Back to automation/.test(sheet), "Geräteblatt: Prüfkette und „Zurück zur Automatik“");
  check((await calls(page, "device/explain")).length === 1, "Prüfkette per device/explain geholt");
  await page.goBack();
  await page.waitForTimeout(250);
  check(!(await page.locator("ds-device-sheet ds-sheet[open]").count()), "Zurück-Geste schließt zuerst das Blatt");
  check((await path(page)) === "/decor-scheduler", "… und bleibt danach auf der Übersicht");

  });
  await guard("3b. Handbetrieb aufheben (Aktion aus dem Blatt)", async () => {

  await openBaumNotice(page);
  await page.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]");
  await page.getByRole("button", { name: /Back to automation/ }).click();
  await page.waitForTimeout(200);
  const clear = await calls(page, "command/clear_override");
  check(clear.length === 1 && clear[0].group_id === "stube" && clear[0].member_ids.length === 1, "Handbetrieb aufheben → command/clear_override je Gerät");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  });
  await guard("4. Automatik-Schalter einer Gruppe", async () => {

  check(await page.getByRole("switch", { name: /^Automation of/ }).count() === 0, "Übersicht ohne Automatikschalter");
  await page.locator('nav.bottom [data-tour="nav-groups"]').click();
  const sw = page.getByRole("switch", { name: "Automation of Weihnachten Stube" });
  await sw.click();
  await page.waitForTimeout(150);
  const auto = await calls(page, "command/automation");
  check(!(await page.locator("ds-groups ds-timed-sheet").count()) && !(await sw.isChecked()) && /Automation off/.test(await deepText(page, 'ds-groups [data-group="stube"]')), "Automatik aus ohne Rückfrage nach einer Endzeit");
  await page.goBack();
  await page.waitForSelector("ds-overview");
  check(auto.length === 1 && auto[0].group_id === "stube" && auto[0].enabled === false, "Automatik-Schalter → command/automation");

  });
  await guard("5. Navigation per unterer Leiste, URL und Zurück", async () => {

  await page.getByRole("button", { name: "Groups" }).last().click();
  await page.waitForSelector("ds-groups");
  check((await path(page)) === "/decor-scheduler/groups", "Gruppen haben eine eigene Adresse");
  await page.goBack();
  await page.waitForSelector("ds-overview");
  check((await path(page)) === "/decor-scheduler", "Zurück führt zur Übersicht");

  });
  await guard("6. Gruppen: Saison beenden, Archiv, Wiederherstellen", async () => {

  await page.goto(`${base}/harness.html?route=/groups`);
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForSelector("ds-groups");
  check(!(await page.locator("ds-groups details.season").count()), "Saison klappt nichts mehr auf");
  await page.locator('ds-groups [data-action="season-end"]').first().click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  const season = await sheetText(page, "ds-dialogs ds-sheet[open]");
  check(/Weihnachten Stube/.test(season) && /Turn devices off now/.test(season), "Saison beenden: Gruppen vorausgewählt, „jetzt ausschalten“");
  check(await page.locator('ds-dialogs ds-sheet[open] input[type="checkbox"]').nth(1).isChecked(), "„Jetzt ausschalten“ ist vorausgewählt, wenn Geräte an sind");
  await page.locator("ds-dialogs ds-sheet[open] .btn.primary").click();
  await page.waitForTimeout(250);
  const end = (await calls(page, "season/end")).filter((c) => !c.dry_run);
  check(end.length === 1 && end[0].turn_off === true && end[0].group_ids.join() === "stube", "season/end mit Auswahl und turn_off");

  await page.locator("ds-groups details.archive summary").click();
  await page.getByRole("button", { name: "Restore" }).first().click();
  await page.waitForTimeout(250);
  check((await calls(page, "group/restore"))[0].dry_run === true, "Wiederherstellen prüft zuerst (dry_run)");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  });
  await guard("6b. Abgabe: Archivieren mit „jetzt ausschalten“", async () => {

  await stube(page).locator(".group-main").click();
  check((await path(page)) === "/decor-scheduler/group/stube", "Gruppenkarte öffnet den Editor");
  await (await editorMore(page)).getByRole("button", { name: "Archive", exact: true }).click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  check(await page.locator('ds-dialogs ds-sheet[open] input[type="checkbox"]').first().isChecked(), "Archivieren: „jetzt ausschalten“ vorausgewählt");
  await page.locator("ds-dialogs ds-sheet[open] .btn.primary").click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] ul");
  const arch = await calls(page, "group/archive");
  check(arch.length === 1 && arch[0].with_devices === true && arch[0].turn_off === true, "Archivieren → group/archive mit Ergebnis je Gerät");
  check(/not reached/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "Ergebnis je Gerät wird gezeigt (nicht erreicht)");
  await page.context().close();

  });
  await guard("7. Editor: ändern, Speicherleiste, Speichern mit Revision, Verwerfen, Rückfrage beim Verlassen", async () => {

  page = await newPage();
  await open(page, { route: "/group/stube" });
  await page.locator("details.identity > summary").click();
  const nameInput = page.locator('ds-group-editor input[type="text"]').first();
  check((await nameInput.inputValue()) === "Weihnachten Stube", "Editor lädt die Gruppe");
  check(!(await page.locator("ds-group-editor .savebar").count()), "Ohne Änderung keine Speicherleiste");
  await nameInput.fill("Weihnachten Stube neu");
  await nameInput.blur();
  await page.waitForSelector("ds-group-editor .savebar");
  await page.waitForTimeout(500);
  check(/devices are compared with the plan right away/.test(await deepText(page, "ds-group-editor .savebar")), "Speicherleiste sagt vorher, was sofort passiert");
  check((await calls(page, "config/validate")).length >= 1 && (await calls(page, "preview")).length >= 1, "Live-Vorschau und Prüfung laufen mit");
  await page.getByRole("button", { name: "Back" }).first().click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  check(/Discard changes\?/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "Verlassen mit ungespeicherten Änderungen fragt nach");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await page.waitForTimeout(450);
  check((await path(page)).includes("/group/stube"), "„Weiter bearbeiten“ bleibt im Editor");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await page.waitForTimeout(250);
  const upd = await calls(page, "group/update");
  check(upd.length === 1 && upd[0].group.name === "Weihnachten Stube neu" && typeof upd[0].revision === "number", "Speichern → group/update mit Gruppen-Revision", JSON.stringify(upd[0]?.revision));
  check(!(await page.locator("ds-group-editor .savebar").count()), "Nach dem Speichern verschwindet die Leiste");

  });
  await guard("7b. Zeitfenster und Saison ändern", async () => {

  await page.locator('ds-group-editor details[data-block="when"] > summary').click();
  await page.getByRole("button", { name: "Time window", exact: true }).click();
  const season = page.getByRole("checkbox", { name: /Only in a period of the year/ });
  await season.check();
  check(await season.isChecked(), "Saison lässt sich im Entwurf einschalten");
  const windows = await page.locator("ds-group-editor [data-window]").count();
  check(windows === 3, "Neues Zeitfenster erscheint", String(windows));
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await page.waitForTimeout(200);
  const whenBlock = page.locator('ds-group-editor details[data-block="when"]');
  if (!(await whenBlock.evaluate((el) => el.open))) await whenBlock.locator("summary").first().click();
  check((await page.locator("ds-group-editor [data-window]").count()) === 2 && !(await season.isChecked()), "Verwerfen stellt Zeitfenster und Saison wieder her");
  await page.context().close();

  });
  await guard("8. Suche: Treffer, Zuordnung, „Zu Gruppe …“", async () => {

  page = await newPage();
  await open(page, { route: "/search" });
  await page.locator('ds-search input[type="search"]').fill("frei");
  await page.waitForTimeout(450);
  check(/Not assigned/.test(await deepText(page, "ds-search")), "Freies Gerät steht unter „Nicht zugeordnet“");
  await page.getByRole("button", { name: "To group …" }).first().click();
  await page.waitForSelector("ds-search ds-sheet[open] dialog[open]");
  await page.locator("ds-search ds-sheet[open] .btn").filter({ hasText: "Weihnachten Stube" }).click();
  await page.waitForTimeout(250);
  const add = await calls(page, "member/add");
  check(add.length === 1 && add[0].entity_id === "light.frei" && add[0].group_id === "stube", "Zu Gruppe … → member/add");
  await page.locator('ds-search input[type="search"]').fill("fenster");
  await page.locator("ds-search .hitmain").filter({hasText: "Fenstersterne"}).waitFor();
  check(/Weihnachten Stube/.test(await deepText(page, "ds-search")), "Treffer zeigt die Zuordnung und die Statuszeile");
  await page.context().close();

  });
  await guard("9. Rundgang: erstes Öffnen, kurzer Rundgang, Vorführmodus ohne Gruppen", async () => {

  page = await newPage();
  await open(page, { tour: "1" });
  await page.waitForSelector("ds-tour");
  check(/Decoration comes and goes/.test(await deepText(page, "ds-tour")), "Erstes Öffnen: Idee in drei Karten");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  check(/Short tour/.test(await deepText(page, "ds-tour")), "Danach Wahl: kurz / ausführlich / später");
  await page.getByRole("button", { name: /Short tour/ }).click();
  await page.waitForTimeout(700);
  check(/Step 1 of 5/.test(await deepText(page, "ds-tour")), "Kurzer Rundgang hat 5 Stationen");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForTimeout(550);
  check((await page.locator("ds-tour .spot").count()) === 1, "Station „Statuszeile“ zeigt auf die echte Oberfläche (Anker gefunden)");
  await page.getByRole("button", { name: "Back" }).click();
  await page.waitForTimeout(550);
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForTimeout(550);
  }
  check(/Step 5 of 5/.test(await deepText(page, "ds-tour")), "… bis Station 5");
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForTimeout(300);
  const seen = (await calls(page, "settings/tour")).filter((c) => c.seen === true);
  check(seen.length === 1 && !(await page.locator("ds-tour").count()), "Fertig → Rundgang als gesehen gespeichert");
  await page.context().close();

  page = await newPage();
  await open(page, { tour: "1", empty: "1" });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: /Short tour/ }).click();
  await page.waitForTimeout(700);
  check(/Demo mode/.test(await deepText(page, "decor-scheduler-panel")), "Ohne Gruppen: Vorführmodus mit Beispielgruppe");
  const before = await page.evaluate(() => window.__calls.length);
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "End" }).click();
  await page.waitForTimeout(300);
  check(!/Demo mode/.test(await deepText(page, "decor-scheduler-panel")), "Vorführmodus endet mit dem Rundgang");
  const writes = (await page.evaluate(() => window.__calls.map((c) => c.name))).slice(before).filter((n) => /^(group|command|member|season|config\/apply)/.test(n));
  check(writes.length === 0, "Vorführmodus schaltet und speichert nichts", writes.join());
  await page.context().close();

  });
  await guard("10. Hauptschalter, Einstellungen", async () => {

  page = await newPage();
  await open(page);
  await page.locator('header button[data-tour="master"]').click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  await page.locator("ds-dialogs ds-sheet[open] .btn.primary").click();
  await page.waitForTimeout(200);
  const master = await calls(page, "command/master");
  check(master.length === 1 && master[0].enabled === false, "Hauptschalter → command/master");
  await page.locator('header [data-action="settings"]').click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  await page.locator('ds-dialogs ds-sheet[open] input[type="checkbox"]').first().click();
  await page.waitForTimeout(150);
  check((await calls(page, "settings/set")).some((c) => c.dawn_rule === false), "Einstellungen → settings/set");
  const settings = await sheetText(page, "ds-dialogs ds-sheet[open]");
  check(/Older entries are deleted/.test(settings) && /not as switching by hand/.test(settings) && /Home Assistant restart/.test(settings), "Verlauf, Echo-Fenster und Beruhigungszeit sind erklärt");
  check(!/decoration names/i.test(settings), "Deko-Namen aller Gruppen lassen sich hier nicht mehr löschen", settings);
  await page.context().close();

  });
  await guard("11. Reconnect baut das Abo neu auf", async () => {

  page = await newPage();
  await open(page);
  const subs0 = (await calls(page, "subscribe")).length;
  await page.evaluate(() => window.__setHass({ connected: false }));
  await page.evaluate(() => window.__setHass({ connected: true }));
  await page.waitForTimeout(250);
  check((await calls(page, "subscribe")).length === subs0 + 1, "Nach Reconnect neues Abo");
  await page.context().close();

  });
  await guard("12. Dunkelmodus nutzt die Theme-Variablen", async () => {

  page = await newPage();
  await open(page, { theme: "light" });
  const light = await page.evaluate(() => getComputedStyle(window.__deepAll(".card")[0]).backgroundColor);
  await page.context().close();
  page = await newPage();
  await open(page, { theme: "dark" });
  const dark = await page.evaluate(() => getComputedStyle(window.__deepAll(".card")[0]).backgroundColor);
  check(light !== dark && light === "rgb(255, 255, 255)", "Hell/Dunkel folgen den HA-Theme-Variablen", `${light} / ${dark}`);
  await page.context().close();

  });
  await guard("14. Vorübergehend an/aus: für X min oder bis Datum/Uhrzeit (Gerät)", async () => {
  page = await newPage();
  await open(page);
  // morgen (Ortszeit Berlin), damit „bis“ innerhalb der 14 Tage liegt
  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("sv", { timeZone: "Europe/Berlin" });
  await openBaumNotice(page);
  await page.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]");
  await page.locator('ds-device-sheet [data-action="temporary"]').click();
  await page.waitForSelector("ds-device-sheet ds-timed-sheet ds-sheet[open] dialog[open]");
  const sheet = "ds-device-sheet ds-timed-sheet ds-sheet[open]";
  check(/15\smin/.test(await sheetText(page, sheet)) && /Ends on/.test(await sheetText(page, sheet)), "Vorübergehend: gängige Dauern und Ende mit Datum/Uhrzeit");
  await page.locator(`${sheet} .btn.chip`).filter({ hasText: /^Off$/ }).click();
  await page.locator(`${sheet} .btn.chip`).filter({ hasText: "Until date and time" }).click();
  await page.locator(`${sheet} input[type=date]`).fill(tomorrow);
  await page.locator(`${sheet} input[type=time]`).fill("03:00");
  await page.waitForTimeout(100);
  const endText = await page.locator(`${sheet} [data-timed-end]`).evaluate((el) => el.textContent);
  check(new RegExp(`${tomorrow.slice(8)}`).test(endText) && /03:00/.test(endText), "Ende zeigt Datum und Uhrzeit", endText);
  await page.locator(`${sheet} [data-timed-confirm]`).click();
  await page.waitForTimeout(400);
  const tmp = await calls(page, "command/temporary");
  check(tmp.length === 1 && tmp[0].state === false && new RegExp(`^${tomorrow}T0[12]:00:00.000Z$`).test(tmp[0].until) && tmp[0].member_ids.length === 1 && tmp[0].duration_s === undefined, "Bis Uhrzeit → command/temporary mit until (Zeitzone der Installation)", JSON.stringify(tmp[0]));
  check(!(await page.locator("ds-device-sheet ds-timed-sheet ds-sheet[open]").count()), "Blatt schließt nach dem Senden");
  await page.locator('ds-device-sheet [data-action="temporary"]').click();
  await page.waitForSelector(`${sheet} dialog[open]`);
  await page.locator(`${sheet} .btn.chip`).filter({ hasText: "Other …" }).click();
  await page.locator(`${sheet} ds-stepper button`).last().click();
  await page.locator(`${sheet} [data-timed-confirm]`).click();
  await page.waitForTimeout(400);
  const tmp2 = await calls(page, "command/temporary");
  check(tmp2.length === 2 && tmp2[1].duration_s === 65 * 60, "Freie Dauer → duration_s", JSON.stringify(tmp2[1]));
  await page.context().close();
  });
  await guard("15. Übersicht: Gruppe von Hand schalten, Automatik an → Endzeit wählen, Hinweis, zurück", async () => {
    page = await newPage();
    await open(page, { echo: "500" });
    const sw = manualSwitch(page);
    const sheet = page.locator("ds-overview ds-timed-sheet ds-sheet[open]");
    const control = card(page).locator('[data-control="temporary"]');
    check((await sw.isChecked()) && !(await card(page).locator("[data-control]").count()), "Schalter zeigt den Zustand der Gruppe, ohne Hinweis im Automatikbetrieb");
    await sw.click();
    await sheet.locator("dialog[open]").waitFor();
    check((await calls(page, "command/switch")).length === 0 && (await calls(page, "command/temporary")).length === 0, "Schalten fragt zuerst nach der Endzeit");
    check((await sheet.getByRole("button", { name: "Off", exact: true }).getAttribute("aria-pressed")) === "true", "Dialog ist mit dem gewünschten Zustand vorbelegt");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    check((await sw.isChecked()) && (await calls(page, "command/temporary")).length === 0, "Abbrechen ändert nichts, Schalter bleibt an");
    await sw.click();
    await sheet.locator("dialog[open]").waitFor();
    await sheet.locator(".btn.chip").filter({ hasText: /^5\smin$/ }).click();
    await sheet.locator("[data-timed-confirm]").click();
    await sheet.waitFor({ state: "detached" });
    const tmp = await calls(page, "command/temporary");
    check(tmp.length === 1 && tmp[0].group_id === "stube" && tmp[0].state === false && tmp[0].duration_s === 300 && !tmp[0].member_ids && !tmp[0].subgroup_id, "Bestätigen → command/temporary für die ganze Gruppe", JSON.stringify(tmp[0]));
    check(!(await sw.isChecked()), "Schalter zeigt sofort den gewünschten Zustand, auch vor der Rückmeldung");
    await page.waitForTimeout(700);
    check(!(await sw.isChecked()), "… und bleibt nach der Rückmeldung dabei");
    check(/^Temporarily off: automation overridden until .*\d\d:\d\d\./.test(await control.innerText()), "Hinweis nennt, bis wann die Automatik überschrieben ist", await control.innerText());
    check(!/Fenstersterne/.test(await card(page).locator("details.notes").allInnerTexts().then((x) => x.join())), "Gilt es für die ganze Gruppe, wird es nicht je Gerät wiederholt");
    await control.locator('[data-action="clear"]').click();
    await control.waitFor({ state: "detached" });
    const clear = await calls(page, "command/clear_override");
    check(clear.length === 1 && clear[0].group_id === "stube" && clear[0].member_ids.length === 4, "Zurück zur Automatik direkt am Hinweis", JSON.stringify(clear[0]));
    await page.context().close();

    const f = await newPage();
    await open(f, { fail: "command/temporary" });
    await manualSwitch(f).click();
    await f.locator("ds-overview ds-timed-sheet [data-timed-confirm]").click();
    await f.waitForTimeout(300);
    check((await manualSwitch(f).isChecked()) && (await f.locator("ds-overview ds-timed-sheet ds-sheet[open]").count()) === 1 && (await f.locator("ds-overview ds-timed-sheet [data-timed-confirm]").isEnabled()), "Fehler beim Senden: Fenster bleibt offen, Schalter zeigt den echten Zustand");
    await f.context().close();
  });
  await guard("15a. Übersicht: Automatik nicht aktiv → Hinweis, nur an/aus", async () => {
    page = await newPage();
    await open(page);
    const hold = (id) => card(page, id).locator('[data-control="hold"]');
    check(/^Automation off\. The switch only turns on or off/.test(await hold("flur").innerText()) && !(await hold("stube").count()), "Hinweis nur bei der Gruppe ohne Automatik");
    const was = await manualSwitch(page, "flur").isChecked();
    await manualSwitch(page, "flur").click();
    await page.waitForTimeout(200);
    const sent = await calls(page, "command/switch");
    check(sent.length === 1 && sent[0].group_id === "flur" && sent[0].state === !was && !sent[0].member_ids && !(await page.locator("ds-overview ds-timed-sheet ds-sheet[open]").count()), "Schaltet direkt, ohne nach einer Endzeit zu fragen", JSON.stringify(sent[0]));
    check((await manualSwitch(page, "flur").isChecked()) === !was, "Schalter folgt");
    const until = new Date(Date.now() + 86400000).toISOString();
    for (const [reason, text] of [["master_off", /^Automation of all groups off\./], ["off_season", /^Outside the season\./], ["paused_until", /^Automation paused until .*\d\d:\d\d\. /], ["subgroup_paused", /^Automation of the subgroup off\./]]) {
      await patchGroup(page, "stube", { automation: { enabled: true, paused_until: reason === "paused_until" ? until : null, subgroups: {}, hold: reason } });
      check(text.test(await hold("stube").innerText()), `Hinweis bei ${reason}`, await hold("stube").innerText());
    }
    // Ein noch laufender „Vorübergehend“-Befehl endet auch ohne Automatik von selbst
    await page.evaluate((u) => { for (const m of window.__mock.state.groups.stube.members) m.temporary = { state: true, until: u, user_id: null, restore: false }; }, until);
    await patchGroup(page, "stube", {});
    const temp = card(page).locator('[data-control="temporary"]');
    check(/^On – temporarily until/.test(await temp.innerText()) && !(await temp.locator("button").count()) && (await hold("stube").count()) === 1, "Laufendes „Vorübergehend“ steht auch ohne Automatik da", await temp.innerText());
    await page.context().close();
  });
  await guard("15aa. Übersicht: Änderungen von außen, späte Antworten, schnelles Schließen und Öffnen", async () => {
    page = await newPage();
    await open(page);
    const sheet = page.locator("ds-overview ds-timed-sheet ds-sheet[open]");
    // Automatik wird an einem anderen Gerät ausgeschaltet, während der Dialog offen ist
    await manualSwitch(page).click();
    await sheet.locator("dialog[open]").waitFor();
    await patchGroup(page, "stube", { automation: { enabled: false, paused_until: null, subgroups: {}, hold: "paused" } });
    await sheet.waitFor({ state: "detached" });
    check((await calls(page, "command/temporary")).length === 0 && (await card(page).locator('[data-control="hold"]').count()) === 1, "Automatik inzwischen aus: Dialog schließt ohne Befehl, Hinweis erscheint");
    await patchGroup(page, "stube", { automation: { enabled: true, paused_until: null, subgroups: {}, hold: null } });

    // Antwort kommt erst, nachdem der Dialog geschlossen und neu geöffnet wurde
    await page.evaluate(() => {
      const ws = window.__panel.hass.callWS;
      window.__panel.hass.callWS = async (m) => {
        const res = await ws(m);
        if (m.type.endsWith("command/temporary")) await new Promise((r) => (window.__release = r));
        return res;
      };
    });
    await manualSwitch(page).click();
    await sheet.locator("[data-timed-confirm]").click();
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    await manualSwitch(page).click();
    await sheet.locator("dialog[open]").waitFor();
    await page.evaluate(() => window.__release());
    await page.waitForTimeout(500);
    check((await sheet.count()) === 1 && (await sheet.locator("[data-timed-confirm]").isEnabled()), "Späte Antwort schließt den neu geöffneten Dialog nicht");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });

    await openSheet(page, "ds-overview", "day");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(50);
    await openSheet(page, "ds-overview", "day");
    await page.waitForTimeout(500);
    check((await page.locator("ds-overview ds-sheet#day[open]").count()) === 1, "Schnell geschlossen und neu geöffnet: Fenster bleibt offen");
    await page.goBack();
    await page.waitForTimeout(400);
    check(!(await page.locator("ds-overview ds-sheet#day[open]").count()) && !(await page.evaluate(() => history.state?.dsSheet)), "Zurück schließt es, kein verwaister Verlaufseintrag");

    // Untergruppe ohne Automatik: Deren Geräte kehren zum Zustand davor zurück, nicht zum Plan
    const until = new Date(Date.now() + 3600000).toISOString();
    await page.evaluate((u) => { for (const m of window.__mock.state.groups.stube.members) m.temporary = m.subgroup_id ? { state: true, until: u, user_id: null, restore: false } : null; }, until);
    await patchGroup(page, "stube", { automation: { enabled: true, paused_until: null, subgroups: { balkon: false }, hold: null } });
    const temp = card(page).locator('[data-control="temporary"]');
    check(/^Balkon: On – temporarily until/.test(await temp.innerText()) && !(await temp.locator("button").count()), "Pausierte Untergruppe: Hinweis ohne „Zurück zur Automatik“", await temp.innerText());
    await page.context().close();
  });
  await guard("15ac. Geräte-Blatt: Gruppe verschwindet, während „Vorübergehend“ offen ist", async () => {
    page = await newPage();
    await open(page);
    await openBaumNotice(page);
    await page.locator('ds-device-sheet [data-action="temporary"]').click();
    const timed = page.locator("ds-device-sheet ds-timed-sheet ds-sheet[open]");
    await timed.locator("dialog[open]").waitFor();
    await page.evaluate(() => {
      const st = window.__mock.state;
      delete st.groups.stube;
      st.group_order = st.group_order.filter((id) => id !== "stube");
      for (const e of window.__mock.subs) if (e.active) e.cb({ type: "snapshot", state: structuredClone(st) });
    });
    await timed.waitFor({ state: "detached" });
    await page.waitForTimeout(400);
    check((await page.locator("ds-device-sheet > ds-sheet[open], ds-device-sheet ds-sheet[open]").count()) === 1, "Nur das obere Blatt schließt");
    await page.keyboard.press("Escape");
    await page.locator("ds-device-sheet ds-sheet[open]").waitFor({ state: "detached" });
    check(!(await page.evaluate(() => history.state?.dsSheet)), "Danach kein verwaister Verlaufseintrag");
    await page.context().close();
  });
  await guard("15ab. Übersicht: Warteanzeige folgt dem neuesten Befehl", async () => {
    page = await newPage();
    await page.clock.install();
    await open(page, { echo: "-1" });
    const sw = manualSwitch(page, "flur");
    const was = await sw.isChecked();
    await sw.click();
    await page.clock.runFor(6000);
    await sw.click();
    await page.clock.runFor(6000);
    await sw.click();
    await page.clock.runFor(5000); // 17 s nach dem ersten, 5 s nach dem dritten Befehl
    check((await sw.isChecked()) === !was, "Alter Zeitablauf beendet die neue Anzeige nicht");
    await page.clock.runFor(11000);
    check((await sw.isChecked()) === was, "Ohne Rückmeldung zeigt der Schalter nach 15 s wieder den echten Zustand");
    // Antworten verspätet und vertauscht: 0 s an, 13 s aus, 14 s an; Antwort 3 vor Antwort 2
    await page.evaluate(() => {
      const ws = window.__panel.hass.callWS;
      window.__late = [];
      window.__panel.hass.callWS = async (m) => {
        const res = await ws(m);
        if (m.type.endsWith("command/switch")) await new Promise((r) => window.__late.push(r));
        return res;
      };
    });
    const answer = (i) => page.evaluate((n) => window.__late[n](), i);
    await sw.click();
    await answer(0);
    await page.clock.runFor(13000);
    await sw.click();
    await page.clock.runFor(1000);
    await sw.click();
    await page.clock.runFor(3000);
    check((await sw.isChecked()) === !was, "Auch vor der Antwort zählt nur der neueste Befehl");
    await answer(2);
    await answer(1);
    await page.clock.runFor(16000);
    check((await sw.isChecked()) === was, "Vertauschte Antworten: Anzeige endet trotzdem");
    await page.context().close();
  });
  await guard("15b. Gruppen: nur Automatik und Weg in den Editor; Editor-Menü ohne Schalten und Pause", async () => {
    page = await newPage();
    await open(page, { route: "/groups" });
    const g = stube(page);
    check((await g.locator("details, ds-sheet").count()) === 0 && (await g.getByRole("button").count()) === 1 && (await g.getByRole("switch").count()) === 1, "Gruppenkarte: ein Schalter, ein Weg in den Editor");
    check(!/Fenstersterne/.test(await deepText(page, 'ds-groups [data-group="stube"]')), "Keine Geräteliste mehr");
    await g.locator(".group-main").click();
    await page.waitForSelector("ds-group-editor");
    check(!(await page.locator("ds-group-editor .top").getByRole("switch").count()), "Editor ohne eigenen Automatikschalter");
    const menu = await editorMore(page);
    const labels = (await menu.getByRole("button").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    check(labels.join() === "Show as text,Reset decoration names …,All back to automation,Duplicate,Save as template,Archive,Delete", "Editor-Menü ohne Schalten, Vorübergehend und Pause", labels.join());

    await menu.getByRole("button", { name: "Show as text", exact: true }).click();
    const groupText = page.locator("ds-group-editor ds-sheet#text[open] pre");
    await groupText.waitFor();
    check((await groupText.textContent()).includes("Weihnachten Stube") && (await calls(page, "group/text"))[0]?.group_id === "stube", "Textaktion zeigt die geladene Gruppenbeschreibung");
    await page.keyboard.press("Escape");
    await groupText.waitFor({ state: "hidden" });

    await (await editorMore(page)).getByRole("button", { name: "Save as template", exact: true }).click();
    await page.waitForFunction(() => window.__calls.some((c) => c.name === "group/save_template"));
    const [template] = await calls(page, "group/save_template");
    check(template?.group_id === "stube" && template?.name === "Weihnachten Stube", "Editor speichert die Gruppe als Vorlage");

    await (await editorMore(page)).getByRole("button", { name: "Duplicate", exact: true }).click();
    await page.waitForURL("**/group/kopie");
    const [duplicate] = await calls(page, "group/duplicate");
    check(duplicate?.group_id === "stube" && duplicate?.name?.includes("Weihnachten Stube"), "Editor dupliziert die Gruppe und öffnet die Kopie");
    await page.context().close();
  });
  await guard("16. Übersicht: Geräte nach Untergruppen, Untergruppe als Ganzes schalten", async () => {
    page = await newPage();
    await open(page);
    check(/^On now\s+switch by hand$/.test((await card(page).locator(".group-switch").innerText()).trim()), "Schalter sagt, was gilt und wozu er da ist", await card(page).locator(".group-switch").innerText());
    await card(page).locator("ds-group-head button.head").click();
    const order = await card(page).locator(".parts [data-device], .parts [data-part]").evaluateAll((els) => els.map((e) => e.dataset.part ?? e.dataset.device));
    check(order.join() === "light.fenster,light.baum,light.kette,balkon,light.balkon", "Erst Geräte ohne Untergruppe, darunter die Untergruppe mit ihren Geräten", order.join());
    const part = card(page).locator('[data-part="balkon"]');
    const sw = part.locator(".part-head").getByRole("switch", { name: "Switch Balkon on or off by hand" });
    const was = await sw.isChecked();
    const sheet = page.locator("ds-overview ds-timed-sheet ds-sheet[open]");
    await sw.click();
    await sheet.locator("dialog[open]").waitFor();
    check(/Temporarily: Balkon/.test(await sheetText(page, "ds-overview ds-timed-sheet ds-sheet[open]")) && (await calls(page, "command/temporary")).length === 0, "Fragt wie bei der Gruppe nach der Endzeit, mit dem Namen der Untergruppe");
    await sheet.locator(".btn.chip").filter({ hasText: /^30\smin$/ }).click();
    await sheet.locator("[data-timed-confirm]").click();
    await sheet.waitFor({ state: "detached" });
    const tmp = await calls(page, "command/temporary");
    check(tmp.length === 1 && tmp[0].group_id === "stube" && tmp[0].subgroup_id === "balkon" && tmp[0].state === !was && tmp[0].duration_s === 1800, "→ command/temporary mit subgroup_id", JSON.stringify(tmp[0]));
    await page.waitForTimeout(200);
    check((await sw.isChecked()) === !was && (await manualSwitch(page).isChecked()), "Nur die Untergruppe folgt, der Schalter der Gruppe zeigt weiter an");
    const notes = card(page).locator("details.notes");
    check(!(await notes.count()) || !/balkon/.test(await notes.evaluate((el) => window.__deepText(el))), "Die Geräte der Untergruppe stehen nicht noch einmal bei den Hinweisen");
    const note = card(page).locator('[data-control="temporary"]');
    check(/^Balkon temporarily (on|off): automation overridden until/.test(await note.innerText()), "Hinweis nennt die Untergruppe", await note.innerText());
    await note.locator('[data-action="clear"]').click();
    await note.waitFor({ state: "detached" });

    // Automatik der Untergruppe aus: Hinweis und direkt schalten, Hauptgruppe fragt weiterhin
    await patchGroup(page, "stube", { automation: { enabled: true, paused_until: null, subgroups: { balkon: false }, hold: null } });
    check(/Automation of the subgroup off/.test(await part.locator('[data-control="hold"]').innerText()), "Hinweis an der Untergruppe ohne Automatik");
    const now = await sw.isChecked();
    await sw.click();
    await page.waitForTimeout(200);
    const direct = await calls(page, "command/switch");
    check(direct.length === 1 && direct[0].subgroup_id === "balkon" && direct[0].state === !now && !(await sheet.count()), "Ohne Automatik schaltet die Untergruppe direkt", JSON.stringify(direct[0]));
    await manualSwitch(page).click();
    await sheet.locator("dialog[open]").waitFor();
    check(true, "Die Gruppe fragt weiterhin nach der Endzeit");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    await patchGroup(page, "stube", { automation: { enabled: false, paused_until: null, subgroups: { balkon: false }, hold: "paused" } });
    check(!(await part.locator('[data-control="hold"]').count()) && (await card(page).locator('[data-control="hold"]').count()) === 1, "Ist die ganze Gruppe angehalten, steht der Grund nur einmal da");
    await page.context().close();
  });
  await guard("16aa. Untergruppe: Zuordnung ändert sich währenddessen, Handbetrieb gemeinsam beenden", async () => {
    page = await newPage();
    await open(page);
    await card(page).locator("ds-group-head button.head").click();
    const part = card(page).locator('[data-part="balkon"]');
    const sheet = page.locator("ds-overview ds-timed-sheet ds-sheet[open]");
    await part.locator(".part-head").getByRole("switch").click();
    await sheet.locator("dialog[open]").waitFor();
    await page.evaluate(() => { for (const m of window.__mock.state.groups.stube.members) m.subgroup_id = m.entity_id === "light.fenster" ? "balkon" : null; });
    await patchGroup(page, "stube", {});
    await sheet.waitFor({ state: "detached" });
    check((await calls(page, "command/temporary")).length === 0, "Andere Geräte in der Untergruppe: Dialog schließt, nichts wird geschaltet");
    check(!(await part.locator('[data-action="part-clear"]').count()), "Ohne Handbetrieb kein Knopf");
    await page.evaluate(() => { const m = window.__mock.state.groups.stube.members.find((x) => x.subgroup_id === "balkon"); m.override = { state: true, since: new Date().toISOString(), until: null, source: "user", user_id: null }; });
    await patchGroup(page, "stube", {});
    await part.locator('[data-action="part-clear"]').click();
    await page.waitForTimeout(150);
    const clear = await calls(page, "command/clear_override");
    check(clear.length === 1 && clear[0].subgroup_id === "balkon" && !clear[0].member_ids && !(await part.locator('[data-action="part-clear"]').count()), "Untergruppe gemeinsam zurück zur Automatik", JSON.stringify(clear[0]));
    await page.context().close();
  });
  await guard("16ab. Schalter zeigt, was gelten soll, nicht ob noch irgendwo ein Gerät an ist", async () => {
    page = await newPage();
    await open(page);
    await card(page).locator("ds-group-head button.head").click();
    const part = card(page).locator('[data-part="balkon"]').locator(".part-head").getByRole("switch");
    const device = (id) => card(page).locator(`[data-device="${id}"]`).getByRole("switch");
    const label = () => card(page).locator(".group-switch").innerText();
    const sheet = page.locator("ds-overview ds-timed-sheet ds-sheet[open]");
    /** Alle Geräte nach Plan, `stuck` macht das Gegenteil. */
    const plan = async (target, stuck = []) => {
      await page.evaluate(([on, odd]) => {
        for (const m of window.__mock.state.groups.stube.members) {
          m.temporary = m.override = null;
          m.decision = { target: on, stage: on ? 8 : 5, code: on ? "on_schedule" : "schedule", until: null, notes: [], extra: {} };
          m.state = odd.includes(m.entity_id) !== on ? "on" : "off";
        }
      }, [target, stuck]);
      await patchGroup(page, "stube", { in_window: target });
    };

    await plan(false, ["light.balkon"]);
    check(!(await manualSwitch(page).isChecked()) && /^Off now/.test(await label()) && !(await part.isChecked()) && (await device("light.balkon").isChecked()), "Tagsüber hängt ein Gerät auf an: Gruppe und Untergruppe aus, das Gerät zeigt an", await label());
    await manualSwitch(page).click();
    await sheet.locator("dialog[open]").waitFor();
    check((await sheet.getByRole("button", { name: "On", exact: true }).getAttribute("aria-pressed")) === "true", "Antippen bietet Einschalten an");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    await plan(true, ["light.balkon"]);
    check((await manualSwitch(page).isChecked()) && (await part.isChecked()) && !(await device("light.balkon").isChecked()), "Abends geht ein Gerät nicht an: Gruppe und Untergruppe an");

    // Gruppe für eine Zeit aus, ein Gerät einzeln wieder an, danach zurück zum Plan
    await plan(true);
    await manualSwitch(page).click();
    await sheet.locator("[data-timed-confirm]").click();
    await sheet.waitFor({ state: "detached" });
    await page.waitForTimeout(200);
    await device("light.fenster").click();
    await page.waitForTimeout(200);
    check((await device("light.fenster").isChecked()) && !(await manualSwitch(page).isChecked()) && !(await part.isChecked()), "Ein Gerät von Hand wieder an: Schalter bleibt aus");
    await page.evaluate(() => { for (const m of window.__mock.state.groups.stube.members) m.temporary = null; });
    await patchGroup(page, "stube", {});
    check((await manualSwitch(page).isChecked()) && (await part.isChecked()), "Zeit abgelaufen: Schalter ist wieder an");

    // Ein Gerät reagiert nicht: „Zurück zur Automatik“ wirkt trotzdem sofort, nicht erst nach der Wartezeit
    await plan(true);
    await page.evaluate(() => window.__mock.stuck.add("light.balkon"));
    await manualSwitch(page).click();
    await sheet.locator("[data-timed-confirm]").click();
    await sheet.waitFor({ state: "detached" });
    await page.waitForTimeout(300);
    check(!(await manualSwitch(page).isChecked()) && !(await part.isChecked()) && (await device("light.balkon").isChecked()), "Gruppe vorübergehend aus, ein Gerät reagiert nicht: Schalter aus");
    await card(page).locator('[data-control="temporary"] [data-action="clear"]').click();
    await page.waitForTimeout(300);
    check(await manualSwitch(page).isChecked(), "Zurück zur Automatik: Schalter sofort an");

    // Ohne Automatik zählt, was die meisten Geräte tun
    await page.evaluate(() => { const g = window.__mock.state.groups.stube; for (const m of g.members) m.state = m.entity_id === "light.balkon" ? "on" : "off"; });
    await patchGroup(page, "stube", { automation: { enabled: false, paused_until: null, subgroups: {}, hold: "paused" } });
    check(!(await manualSwitch(page).isChecked()) && (await part.isChecked()), "Ohne Automatik, 1 von 4 an: Gruppe aus, Untergruppe an");
    await manualSwitch(page).click();
    await page.waitForTimeout(300);
    check((await calls(page, "command/switch")).at(-1).state === true && (await manualSwitch(page).isChecked()), "Antippen schaltet direkt alle ein");
    await page.context().close();

    // Ohne Automatik schnell aus und wieder an, die Geräte melden sich verspätet: Der Schalter springt dazwischen nicht zurück
    page = await newPage();
    await open(page, { echo: "900" });
    await page.evaluate(() => { for (const [i, m] of window.__mock.state.groups.stube.members.entries()) { m.override = null; m.state = i < 2 ? "on" : "off"; } });
    await patchGroup(page, "stube", { automation: { enabled: false, paused_until: null, subgroups: {}, hold: "paused" } });
    check(await manualSwitch(page).isChecked(), "Ohne Automatik, 2 von 4 an: an");
    await manualSwitch(page).click();
    await page.waitForTimeout(400);
    await manualSwitch(page).click();
    const seen = [];
    for (let i = 0; i < 20; i++) { seen.push(await manualSwitch(page).isChecked()); await page.waitForTimeout(80); }
    check(seen.every(Boolean) && (await calls(page, "command/switch")).map((c) => c.state).join() === "false,true", "Schnell aus und wieder an: Schalter bleibt an", seen.map(Number).join(""));
    await page.context().close();
  });
  await guard("16b. Editor: Untergruppen einklappbar, zwei klar getrennte Schalter, Geräte zuordnen", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await page.locator('ds-group-editor details[data-block="subgroups"] > summary').click();
    const sub = page.locator('ds-group-editor details[data-subgroup="balkon"]');
    check(!(await sub.evaluate((el) => el.open)) && !(await sub.locator("input").first().isVisible()), "Untergruppen sind zunächst eingeklappt");
    check(/Balkon\s+1 device · Ends early/.test(await sub.locator("summary").innerText()), "Kopfzeile fasst Geräte und Regeln zusammen", await sub.locator("summary").innerText());
    await openSub(page, "balkon");
    check(!(await sub.locator('[data-action="sub-on"], [data-action="sub-off"], [data-action="sub-temporary"]').count()) && !(await page.locator("ds-group-editor ds-timed-sheet").count()), "Schalten gibt es hier nicht mehr");
    const rules = sub.locator('[data-switch="rules"]');
    const auto = sub.locator('[data-switch="automation"]');
    for (const x of [rules, auto]) { const b = await x.boundingBox(); check(Math.round(b.width) === 52 && Math.round(b.height) === 32, "Schalter hat die richtige Form", JSON.stringify(b)); }
    const text = await sub.innerText();
    check(/Apply its own rules\s+Off: this subgroup's own rules.*switch exactly like the main group/.test(text) && /Switch devices on and off automatically\s+Off: the automation no longer switches any device/.test(text), "Beide Schalter sind beschrieben");

    // Automatik: sofort, ohne Entwurf
    await auto.click();
    await page.waitForTimeout(150);
    const cmd = await calls(page, "command/automation");
    check(cmd.length === 1 && cmd[0].subgroup_id === "balkon" && cmd[0].enabled === false && !(await auto.isChecked()) && !(await page.locator("ds-group-editor .savebar").count()), "Automatik der Geräte → command/automation, wirkt sofort", JSON.stringify(cmd[0]));
    check(/Automation off/.test(await sub.locator("summary").innerText()), "Kopfzeile zeigt „Automatik aus“");
    await auto.click();

    // Regeln: Teil des Entwurfs, gespeichert mit rules_enabled
    await rules.click();
    await page.waitForSelector("ds-group-editor .savebar");
    check(/Rules ignored/.test(await sub.locator("summary").innerText()) && (await calls(page, "command/automation")).length === 2, "Kopfzeile zeigt „Regeln ignoriert“, kein Sofortbefehl");
    await rules.click();
    await page.waitForTimeout(100);
    check(!(await page.locator("ds-group-editor .savebar").count()), "Zurückgeschaltet ist nichts mehr zu speichern");
    await rules.click();
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(300);
    const upd = await calls(page, "group/update");
    const saved = upd[0]?.group.subgroups.find((x) => x.id === "balkon");
    check(upd.length === 1 && saved.rules_enabled === false && saved.early_end.abend?.minutes === 120, "Speichern: Regeln ruhen, bleiben aber erhalten", JSON.stringify(saved));
    check(await sub.evaluate((el) => el.open), "Untergruppe bleibt nach dem Speichern aufgeklappt");

    // Neue Untergruppe: offen, mit Hinweis zum Zuordnen; Automatik erst nach dem Speichern
    await page.getByRole("button", { name: "Subgroup", exact: true }).click();
    const fresh = page.locator("ds-group-editor details.sub").last();
    check((await fresh.evaluate((el) => el.open)) && /Assign them above under/.test(await fresh.locator("[data-assign-hint]").innerText()), "Neue Untergruppe ist offen und erklärt das Zuordnen");
    check((await fresh.locator('[data-switch="automation"]').isDisabled()) && /Available once the subgroup is saved/.test(await fresh.innerText()), "Automatik erst nach dem Speichern schaltbar, mit Grund");
    await fresh.locator('[data-action="sub-assign"]').click();
    await page.waitForTimeout(200);
    const devices = page.locator('ds-group-editor details[data-block="devices"]');
    const box = await devices.boundingBox();
    check((await devices.evaluate((el) => el.open)) && box.y >= 0 && box.y < 400, "„Geräte zuordnen“ öffnet die Geräte und springt hin", JSON.stringify(box));
    await page.context().close();
  });
  await guard("16bb. Editor: Sofort-Schalter nur bei gespeicherter Zuordnung", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    const sub = await openSub(page, "balkon");
    const auto = sub.locator('[data-switch="automation"]');
    check(await auto.isEnabled(), "Gespeicherte Zuordnung: schaltbar");
    await openBlock(page, "devices");
    await page.locator('ds-group-editor [data-member="m0"] select').selectOption("balkon");
    check((await auto.isDisabled()) && /Available once the subgroup is saved/.test(await sub.innerText()), "Zuordnung geändert: erst speichern, sonst träfe er andere Geräte als angezeigt");
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(300);
    check(await auto.isEnabled(), "Nach dem Speichern wieder schaltbar");
    await page.context().close();
  });
  await guard("16bd. Editor: „Verwerfen“ setzt auch Auswahlfelder und die Vorlagen-Rückfrage zurück", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    const sub = await openSub(page, "balkon");
    const presence = sub.locator('select[aria-label="Presence of the subgroup"]');
    const early = sub.locator('select[data-early="abend"]');
    await openBlock(page, "devices");
    const assign = page.locator('ds-group-editor [data-member="m0"] select');
    await presence.selectOption("none");
    await early.selectOption("none");
    await assign.selectOption("balkon");
    await openBlock(page, "when");
    await page.locator('ds-group-editor [data-template="morning_evening"]').click();
    await page.getByRole("button", { name: "Undo", exact: true }).waitFor();
    await page.getByRole("button", { name: "Discard", exact: true }).click();
    await page.waitForTimeout(150);
    const values = await Promise.all([presence, early, assign].map((x) => x.inputValue()));
    check(values.join() === "inherit,before_end,", "Auswahlfelder zeigen wieder den gespeicherten Stand", values.join());
    check(!(await page.getByRole("button", { name: "Undo", exact: true }).count()), "„Rückgängig“ der verworfenen Vorlage ist weg");
    await page.context().close();
  });
  await guard("16bc. Anwesenheit: Fremde Änderung bei offener Auswahl trifft nie die falsche Quelle", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube", many: "1" });
    await openBlock(page, "presence");
    const block = page.locator('ds-group-editor details[data-block="presence"]');
    const picker = page.locator("ds-group-editor ds-entity-picker ds-sheet[open]");
    const remote = (sources) => page.evaluate((list) => {
      const g = window.__mock.state.groups.stube;
      g.config.presence.sources = list;
      g.revision += 1;
      for (const s of window.__mock.subs) if (s.active) s.cb({ type: "delta", revision: ++window.__mock.state.revision, groups: { stube: structuredClone(g) } });
    }, sources);
    const motion = (id) => ({ entity_id: id, kind: "motion", absent_after_min: 90 });
    await remote([motion("binary_sensor.melder_1")]);
    await block.locator('[data-source="binary_sensor.melder_1"] .pick').click();
    await picker.locator("dialog[open]").waitFor();
    await remote([motion("binary_sensor.melder_2"), motion("binary_sensor.melder_1")]);
    await page.waitForTimeout(150);
    check(await picker.locator('[data-entity="binary_sensor.melder_2"]').isDisabled(), "Inzwischen verwendete Entität ist gesperrt");
    await picker.locator('[data-entity="binary_sensor.melder_3"]').click();
    await picker.waitFor({ state: "detached" });
    const now = await block.locator("[data-source]").evaluateAll((els) => els.map((e) => e.dataset.source));
    check(now.join() === "binary_sensor.melder_2,binary_sensor.melder_3", "Ersetzt wird die gewählte Quelle, nicht die an ihrer alten Stelle", now.join());
    await page.getByRole("button", { name: "Discard", exact: true }).click();
    await block.locator('[data-source="binary_sensor.melder_1"] .pick').click();
    await picker.locator("dialog[open]").waitFor();
    await remote([motion("binary_sensor.melder_2")]);
    await picker.waitFor({ state: "detached" });
    check(!(await page.evaluate(() => history.state?.dsSheet)), "Quelle inzwischen entfernt: Auswahl schließt sauber");
    // Untergruppe wird anderswo auf „wie die Gruppe“ gestellt: Ihre Quellen sind nicht mehr sichtbar, also auch nicht wählbar
    const own = (presence) => page.evaluate((mode) => {
      const g = window.__mock.state.groups.stube;
      const sub = g.config.subgroups.find((x) => x.id === "balkon");
      Object.assign(sub, { presence: mode, presence_config: { mode: "only_when_present", early_off_at: null, sources: [{ entity_id: "binary_sensor.melder_1", kind: "motion", absent_after_min: 90 }] } });
      g.revision += 1;
      for (const s of window.__mock.subs) if (s.active) s.cb({ type: "delta", revision: ++window.__mock.state.revision, groups: { stube: structuredClone(g) } });
    }, presence);
    await own("own");
    const sub = await openSub(page, "balkon");
    await sub.locator('[data-source="binary_sensor.melder_1"] .pick').click();
    await picker.locator("dialog[open]").waitFor();
    await own("inherit");
    await picker.waitFor({ state: "detached" });
    check(!(await page.locator("ds-group-editor .savebar").count()), "Eigene Anwesenheit inzwischen abgewählt: Auswahl schließt, nichts geändert");
    await page.context().close();
  });
  await guard("16c. Anwesenheit: Entität über die Suche wählen", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube", many: "1" });
    await openBlock(page, "presence");
    const block = page.locator('ds-group-editor details[data-block="presence"]');
    const picker = page.locator("ds-group-editor ds-entity-picker ds-sheet[open]");
    check((await block.locator("select").count()) === 0 && (await block.locator('[data-source="person.alex"] .pick').innerText()).includes("Alex"), "Quelle zeigt Name statt langer Auswahlliste");
    await block.locator('[data-add-source="motion"]').click();
    await picker.locator("dialog[open]").waitFor();
    check((await picker.locator("li").count()) === 50 && /91 more matches/.test(await picker.innerText()), "Lange Liste ist begrenzt und sagt, wie viele fehlen", String(await picker.locator("li").count()));
    await page.keyboard.press("Escape");
    await picker.waitFor({ state: "detached" });
    check((await block.locator("[data-source]").count()) === 1 && !(await page.locator("ds-group-editor .savebar").count()), "Abbrechen legt keine leere Quelle an");
    await block.locator('[data-add-source="motion"]').click();
    await picker.locator('input[type="search"]').fill("stube präsenz");
    check((await picker.locator("li").count()) === 1, "Suche findet über mehrere Wörter");
    await picker.locator('[data-entity="binary_sensor.stube_praesenz"]').evaluate((b) => { b.click(); b.click(); });
    await picker.waitFor({ state: "detached" });
    const added = block.locator('[data-source="binary_sensor.stube_praesenz"]');
    check((await added.count()) === 1 && /Präsenzmelder Stube/.test(await added.innerText()), "Gewählte Entität ist als Quelle eingetragen, auch bei Doppelklick nur einmal");
    await added.locator(".pick").click();
    await picker.locator("dialog[open]").waitFor();
    check(await picker.locator('[data-entity="binary_sensor.stube_praesenz"]').isDisabled(), "Schon verwendete Entität ist nicht doppelt wählbar");
    await picker.locator('input[type="search"]').fill("gibtsnicht");
    check(/Nothing found/.test(await picker.innerText()), "Ohne Treffer: Hinweis");
    await picker.locator('input[type="search"]').fill("melder 077");
    await picker.locator("li button").click();
    await picker.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(300);
    const src = (await calls(page, "group/update"))[0]?.group.presence.sources;
    check(src?.length === 2 && src[1].entity_id === "binary_sensor.melder_77" && src[1].kind === "motion" && src[1].absent_after_min === 90, "Ausgetauscht und gespeichert", JSON.stringify(src));
    await page.context().close();
  });
  await guard("17. Gerät ersetzen (Editor je Gerät, Geräte-Blatt bei fehlendem Gerät)", async () => {
  page = await newPage();
  await open(page, { route: "/group/stube" });
  await page.locator('ds-group-editor details[data-block="devices"] summary').click();
  await page.locator('ds-group-editor [data-member="m0"] [data-action="replace"]').click();
  const picker = "ds-group-editor ds-device-picker ds-sheet[open]";
  await page.waitForSelector(`${picker} dialog[open]`);
  await page.waitForSelector(`${picker} [data-entity="light.frei"]`);
  check(/takes over the decoration name/.test(await sheetText(page, picker)), "Ersetzen: Hinweis, was übernommen wird");
  check((await page.locator(`${picker} [data-entity="light.flur"] button`).count()) === 0 && /Already in an active group/.test(await deepText(page, `${picker} [data-entity="light.flur"]`)), "Gerät aus anderer aktiver Gruppe ist zum Ersetzen gesperrt (mit Grund)");
  await page.locator(`${picker} [data-entity="light.frei"] button`).click();
  await page.waitForTimeout(500);
  const rep = await calls(page, "member/replace");
  check(rep.length === 1 && rep[0].group_id === "stube" && rep[0].member_id === "m0" && rep[0].entity_id === "light.frei", "Ersetzen → member/replace", JSON.stringify(rep[0]));
  check(!(await page.locator(picker).count()), "Auswahl schließt nach dem Ersetzen");
  check(/light\.frei/.test(await deepText(page, 'ds-group-editor [data-member="m0"]')), "Editor zeigt das neue Gerät mit altem Deko-Namen");
  check(!(await page.locator("ds-group-editor .savebar").count()), "Ersetzen hinterlässt keinen ungespeicherten Entwurf");
  await page.context().close();

  page = await newPage();
  await open(page, { missing: "1" });
  await openMissingDevice(page);
  await page.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]");
  await page.waitForSelector('ds-device-sheet [data-action="replace"]');
  check(/no longer exists/.test(await sheetText(page, "ds-device-sheet ds-sheet[open]")), "Geräte-Blatt: fehlendes Gerät mit Hinweis und „Ersetzen …“");
  await page.locator('ds-device-sheet [data-action="replace"]').click();
  const p2 = "ds-device-sheet ds-device-picker ds-sheet[open]";
  await page.waitForSelector(`${p2} [data-entity="light.frei"] button`);
  await page.locator(`${p2} [data-entity="light.frei"] button`).click();
  await page.waitForTimeout(900);
  const rep2 = await calls(page, "member/replace");
  check(rep2.length === 1 && rep2[0].member_id === "m2" && rep2[0].entity_id === "light.frei", "Geräte-Blatt: Ersetzen → member/replace", JSON.stringify(rep2[0]));
  check((await page.locator("ds-device-sheet ds-sheet[open] dialog[open]").count()) === 1 && (await calls(page, "device/explain")).some((c) => c.entity_id === "light.frei"), "Danach zeigt das Blatt das neue Gerät");
  await page.context().close();
  });
  await guard("18. Wiederherstellen: Konflikte mit Aktionen, fehlende Geräte, Vorschau", async () => {
  page = await newPage();
  await open(page, { route: "/groups", restore: "conflict" });
  await page.locator("ds-groups details.archive summary").click();
  await page.getByRole("button", { name: "Restore" }).first().click();
  const sheet = "ds-groups ds-sheet#restore[open]";
  await page.waitForSelector(`${sheet} dialog[open]`);
  const txt = await sheetText(page, sheet);
  check(/Altes Fenster is in Weihnachten Stube/.test(txt), "Konflikt nennt Gerät (Name) und Gruppe", txt.slice(0, 200));
  check(/Remove there/.test(txt) && /Move here/.test(txt), "Je Konflikt „dort entfernen“ und „hierher verschieben“");
  check(/Weg-Kette/.test(txt) && /no longer exist/.test(txt), "Fehlendes Gerät als Hinweis (blockiert nicht)");
  check(/Switches right away:.*altlast on/.test(txt), "Vorschau, was sofort schaltet (would_switch)", txt);
  check(await page.locator(`${sheet} [data-action="do-restore"]`).isDisabled(), "Gesperrt, solange ein Konflikt offen ist");
  await page.locator(`${sheet} [data-action="move-here"]`).click();
  check(!(await page.locator(`${sheet} [data-action="do-restore"]`).isDisabled()), "„Hierher verschieben“ gewählt → Wiederherstellen möglich");
  await page.locator(`${sheet} [data-action="missing-replace"]`).click();
  const picker = "ds-groups ds-device-picker ds-sheet[open]";
  await page.waitForSelector(`${picker} [data-entity="light.frei"] button`);
  await page.locator(`${picker} [data-entity="light.frei"] button`).click();
  await page.waitForTimeout(400);
  check(/replaced by frei/.test(await sheetText(page, sheet)), "Fehlendes Gerät: Ersatz gewählt");
  const n0 = await page.evaluate(() => window.__calls.length);
  await page.locator(`${sheet} [data-action="do-restore"]`).click();
  await page.waitForTimeout(900);
  const seq = (await page.evaluate((n) => window.__calls.slice(n), n0)).filter((c) => /^(member|group)\//.test(c.name));
  const sig = seq.map((c) => `${c.name}:${c.msg.group_id}:${c.msg.member_id ?? ""}:${c.msg.entity_id ?? ""}:${c.msg.turn_off ?? c.msg.dry_run ?? ""}`);
  check(sig.join(" > ") === "group/restore:alt:::false > member/replace:alt:m2:light.frei:", "Ablauf: ein atomarer Wiederherstellen-Befehl → ersetzen", sig.join(" > "));
  const rs = seq.find((c) => c.name === "group/restore");
  check(Array.isArray(rs?.msg.move) && rs.msg.move.length === 1 && (rs.msg.drop ?? []).length === 0, "„Hierher verschieben“ geht als move ans Backend (kein Zwischen-Aus)", JSON.stringify(rs?.msg));
  check((await path(page)) === "/decor-scheduler/group/alt", "Danach Editor der wiederhergestellten Gruppe", await path(page));
  await page.context().close();

  page = await newPage();
  await open(page, { route: "/groups", restore: "conflict" });
  await page.locator("ds-groups details.archive summary").click();
  await page.getByRole("button", { name: "Restore" }).first().click();
  await page.waitForSelector(`${sheet} dialog[open]`);
  await page.locator(`${sheet} [data-action="remove-there"]`).click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  check(/Turn devices off now/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "„Dort entfernen“ ist eine Abgabe mit Rückfrage „jetzt ausschalten“");
  await page.locator("ds-dialogs ds-sheet[open] .btn.danger").click();
  await page.waitForTimeout(1200);
  const rem = await calls(page, "member/remove");
  check(rem.length === 1 && rem[0].group_id === "stube" && rem[0].member_id === "m0", "Dort entfernen → member/remove in der anderen Gruppe", JSON.stringify(rem[0]));
  if (await page.locator("ds-dialogs ds-sheet[open]").count()) { await page.locator("ds-dialogs ds-sheet[open] .btn.primary").click(); await page.waitForTimeout(500); }
  check(!/is in Weihnachten Stube/.test(await sheetText(page, sheet)) && !(await page.locator(`${sheet} [data-action="do-restore"]`).isDisabled()), "Prüfung läuft neu: Konflikt gelöst, Wiederherstellen frei");
  await page.context().close();
  });
  await guard("19. Deko-Namen zurücksetzen mit Umfang und Vorschau", async () => {
  page = await newPage();
  await open(page, { route: "/group/stube", subname: "1" });
  await page.locator('ds-group-editor details[data-block="devices"] summary').click();
  await page.locator('ds-group-editor [data-action="names"]').click();
  const sheet = "ds-group-editor ds-sheet#names[open]";
  await page.waitForSelector(`${sheet} dialog[open]`);
  const count = () => page.locator(`${sheet} [data-names-count]`).evaluate((el) => el.textContent);
  check(/^4 names/.test(await count()), "Ganze Gruppe: Vorschau aller Namen", await count());
  const radio = (i) => page.locator(`${sheet} input[type=radio]`).nth(i);
  await radio(1).check();
  await page.waitForTimeout(250);
  check(/^3 names/.test(await count()) && (await calls(page, "names/reset")).at(-1).only_main === true, "Nur Hauptteil → only_main", await count());
  await radio(2).check();
  await page.waitForTimeout(250);
  check(/^1 name/.test(await count()) && (await calls(page, "names/reset")).at(-1).subgroup_id === "balkon", "Je Untergruppe → subgroup_id", await count());
  await radio(3).check();
  await page.waitForTimeout(250);
  await page.locator(`${sheet} select[data-names-member]`).selectOption("m1");
  await page.waitForTimeout(250);
  check(/Baum Stube/.test(await sheetText(page, sheet)) && /^1 name/.test(await count()), "Je Gerät → nur dieser Name in der Vorschau");
  await page.locator(`${sheet} [data-action="names-do"]`).click();
  await page.waitForTimeout(700);
  const done = (await calls(page, "names/reset")).filter((c) => !c.dry_run);
  check(done.length === 1 && done[0].member_id === "m1" && done[0].group_id === "stube" && !done[0].only_main, "Ausführung mit demselben Umfang wie die Vorschau (Fehler confirmNames behoben)", JSON.stringify(done[0]));
  check(!(await page.locator(sheet).count()) && !(await page.locator("ds-group-editor .savebar").count()), "Blatt zu, kein ungespeicherter Entwurf");
  check((await page.locator('ds-group-editor [data-member="m1"] input[type=text]').inputValue()) === "", "Name im Editor geleert");
  await openSub(page, "balkon");
  await page.locator('ds-group-editor [data-action="sub-names"]').click();
  await page.waitForSelector(`${sheet} dialog[open]`);
  check((await calls(page, "names/reset")).at(-1).subgroup_id === "balkon" && (await radio(2).isChecked()), "Untergruppen-Block: eigenes Zurücksetzen vorbelegt");
  await page.context().close();
  });
  await guard("20. Untergruppe: frühes Ende per Sonnenzeit ± min", async () => {
  page = await newPage();
  await open(page, { route: "/group/stube" });
  await openSub(page, "balkon");
  const sub = 'ds-group-editor [data-subgroup="balkon"]';
  await page.locator(`${sub} select[data-early="abend"]`).selectOption("at");
  await page.locator(`${sub} ds-edge select`).first().selectOption("sunset");
  await page.locator(`${sub} ds-edge ds-stepper button`).last().click();
  await page.waitForSelector("ds-group-editor .savebar");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await page.waitForTimeout(300);
  const upd = await calls(page, "group/update");
  const ee = upd[0]?.group.subgroups.find((x) => x.id === "balkon")?.early_end?.abend;
  check(ee && ee.type === "sun" && ee.event === "sunset" && ee.offset_min === 5, "Frühes Ende als Sonnenuntergang +5 min gespeichert", JSON.stringify(ee));
  await page.context().close();
  });
  await guard("21. Vorlagenwechsel: wegfallende Untergruppen-Abweichungen vorher zeigen, Rückgängig", async () => {
  page = await newPage();
  await open(page, { route: "/group/stube" });
  await page.locator('ds-group-editor details[data-block="when"] > summary').click();
  await page.locator('ds-group-editor [data-template="morning_evening"]').click();
  await page.waitForTimeout(200);
  check(!(await page.locator("ds-group-editor ds-sheet#template[open]").count()), "Vorlage ohne Verlust: keine Rückfrage");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.locator('ds-group-editor [data-template="all_night"]').click();
  const sheet = "ds-group-editor ds-sheet#template[open]";
  await page.waitForSelector(`${sheet} dialog[open]`);
  const txt = await sheetText(page, sheet);
  check(/Balkon: ends early in window/.test(txt) && /120\smin before the group ends/.test(txt), "Rückfrage nennt die wegfallende Abweichung (Untergruppe, Fenster, früher aus)", txt.slice(0, 300));
  await page.locator(`${sheet} [data-action="template-apply"]`).click();
  await page.waitForTimeout(500);
  check((await page.locator("ds-group-editor [data-window]").count()) === 1, "Vorlage übernommen");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(400);
  const whenBlock = page.locator('ds-group-editor details[data-block="when"]');
  if (!(await whenBlock.evaluate((el) => el.open))) await whenBlock.locator("summary").first().click();
  check((await page.locator("ds-group-editor [data-window]").count()) === 2 && !(await page.locator("ds-group-editor .savebar").count()), "Rückgängig stellt Fenster und Untergruppen-Abweichungen wieder her");
  await page.context().close();
  });
  await guard("22. „?“-Hilfen im Editor und „?“ im Kopf am Handy", async () => {
  page = await newPage();
  await open(page, { route: "/group/stube" });
  for (const b of ["devices", "when", "how", "presence", "subgroups", "preview"]) check((await page.locator(`ds-group-editor [data-help="${b}"]`).count()) === 1, `„?“ am Block ${b}`);
  await page.locator('ds-group-editor [data-help="when"]').click();
  await page.waitForTimeout(150);
  check(await page.locator('ds-group-editor [data-helptext="when"]').isVisible(), "„?“ klappt Block und Hilfetext auf");
  check(/Time windows in which/.test(await deepText(page, 'ds-group-editor [data-helptext="when"]')), "Hilfetext übersetzt");
  await page.locator('ds-group-editor [data-help="when"]').click();
  await page.waitForTimeout(150);
  check(!(await page.locator('ds-group-editor [data-helptext="when"]').count()) && !(await page.locator("ds-group-editor .savebar").count()), "Zweiter Klick schließt den Hilfetext, nichts geändert");
  const help = page.locator('header [data-action="help"]');
  check(await help.isVisible(), "„?“ im Kopf auch am Handy (360–390 px)");
  await help.click();
  await page.waitForSelector("ds-tour");
  check(/Decoration comes and goes/.test(await deepText(page, "ds-tour")), "„?“ startet Einführung/Rundgang jederzeit");
  await page.context().close();
  });
  await guard("23. Langer Rundgang: Editor-Stationen im Editor der ersten echten Gruppe, ohne Speichern", async () => {
  page = await newPage();
  await open(page, { tour: "1" });
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: /Detailed tour/ }).click();
  await page.waitForTimeout(600);
  const spots = [];
  for (let i = 0; i < 9; i++) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForTimeout(550);
    spots.push(await page.locator("ds-tour .spot").count());
  }
  check(spots.join() === "1,1,1,0,1,1,1,1,1", "Jede Station mit Anker zeigt auf ein sichtbares Element, auch die Reiter am Handy", spots.join());
  check(/Step 10 of 14/.test(await deepText(page, "ds-tour")) && /group editor/i.test(await deepText(page, "ds-tour")), "Station 10: Gruppen-Editor");
  check((await path(page)) === "/decor-scheduler/group/stube", "Editor der ersten echten Gruppe geöffnet", await path(page));
  check(!/Demo mode/.test(await deepText(page, "decor-scheduler-panel")), "Kein Vorführmodus bei echten Gruppen");
  check((await page.locator("ds-tour .spot").count()) === 1, "Hinweis zeigt auf die Editor-Blöcke (Anker gefunden)");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForTimeout(550);
  check((await path(page)) === "/decor-scheduler/group/stube", "Station 11 (Deko-Namen) bleibt im Editor");
  await page.getByRole("button", { name: "End" }).click();
  await page.waitForTimeout(300);
  check((await calls(page, "group/update")).length === 0 && !(await page.locator("ds-group-editor .savebar").count()), "Rundgang speichert nichts");
  await page.context().close();
  });
  await guard("24. Saison beenden: eigenes Fenster mit Wirkung und Datum zum eigenen Saisonzeitraum", async () => {
  page = await newPage();
  await open(page, { route: "/groups", season: "1" });
  check((await page.locator("ds-groups .season").allInnerTexts()).map((x) => x.trim()).join() === "End season,Start season", "Je Anlass nur der passende Knopf", (await page.locator("ds-groups .season").allInnerTexts()).join());
  await page.locator('ds-groups [data-action="season-end"]').click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  check(/Pauses the automation and deletes the decoration names/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "Das Fenster sagt, was „Saison beenden“ tut");
  check(/rests by itself from 01\/07 anyway/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "Hinweis „ruht ohnehin ab TT.MM.“ mit Datum (Tag nach Saisonende)", (await sheetText(page, "ds-dialogs ds-sheet[open]")).slice(0, 300));
  await page.keyboard.press("Escape");
  await page.locator("ds-dialogs ds-sheet[open]").waitFor({ state: "detached" });
  await patchGroup(page, "flur", { occasion: "weihnachten" });
  check((await page.locator("ds-groups .season").allInnerTexts()).join().replace(/\s+/g, " ").trim() === "End season Start season", "Anlass mit laufenden und pausierten Gruppen: beide Knöpfe");
  await page.locator('ds-groups [data-action="season-start"]').click();
  await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
  check(/Start season: Christmas/.test(await sheetText(page, "ds-dialogs ds-sheet[open]")), "„Saison starten“ öffnet sein eigenes Fenster");
  await page.context().close();
  });
  await guard("25. F1: Zeitfenster löschen bereinigt Untergruppen-Verweise", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await openBlock(page, "when");
    await page.locator('ds-group-editor [data-window="abend"] button[aria-label="Remove window"]').click();
    await page.waitForSelector("ds-group-editor .savebar");
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(250);
    const upd = await calls(page, "group/update");
    const sub = upd[0]?.group.subgroups.find((s) => s.id === "balkon");
    check(upd.length === 1 && !("abend" in (sub?.early_end ?? {})) && !(sub?.excluded_windows ?? []).includes("abend"), "F1: Gelöschtes Fenster aus Untergruppen-Verweisen entfernt", JSON.stringify(sub));
    await page.context().close();
  });
  await guard("26. F2: Verlaufsfilter Nur Konfigurationsänderungen", async () => {
    page = await newPage();
    await open(page, { route: "/history" });
    const [title, button] = await Promise.all([page.locator("ds-history h1"), page.locator('ds-history [data-action="filter"]')].map((l) => l.boundingBox()));
    check(button.x > title.x + title.width && Math.abs(button.y + button.height / 2 - title.y - title.height / 2) < 12 && button.x + button.width > 390 - 20, "Filter steht neben der Überschrift am rechten Rand", JSON.stringify({ title, button }));
    const sheet = await openSheet(page, "ds-history", "filter");
    const cfg = sheet.getByRole("checkbox", { name: "Only configuration changes" });
    const dev = sheet.getByRole("checkbox", { name: "Only deviations and problems" });
    await cfg.click();
    await page.waitForTimeout(200);
    const reqs = await calls(page, "history/list");
    check(reqs.at(-1)?.config_only === true && !reqs.at(-1)?.only_deviations, "F2: history/list wird mit config_only neu geladen", JSON.stringify(reqs.at(-1)));
    check(/Configuration changed/.test(await deepText(page, "ds-history")), "F2: Konfigurationsänderung wird angezeigt");
    await dev.click();
    await page.waitForTimeout(200);
    const reqs2 = await calls(page, "history/list");
    check(!(await cfg.isChecked()) && (await dev.isChecked()) && reqs2.at(-1)?.only_deviations === true && !reqs2.at(-1)?.config_only, "F2: Abweichungsfilter schaltet Konfigurationsfilter ab", JSON.stringify(reqs2.at(-1)));
    await sheet.locator("select").selectOption("stube");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    check((await calls(page, "history/list")).at(-1)?.group_id === "stube" && /Weihnachten Stube · Only deviations and problems/.test(await page.locator("ds-history .page-head + p").innerText()), "Aktive Filter stehen unter der Überschrift");
    await page.context().close();
  });
  await guard("27. F5a: Saisondatum-Monatswechsel begrenzt den Tag (31.12. → 28.02.)", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await openBlock(page, "when");
    await page.getByRole("checkbox", { name: /Only in a period of the year/ }).check();
    const endGroup = page.locator('ds-group-editor [role="group"][aria-label="Until (inclusive)"]');
    await endGroup.locator('select[aria-label="Month"]').selectOption("12"); // Vorschlag endet am 6.1.
    await endGroup.locator('select[aria-label="Day"]').selectOption("31");
    await endGroup.locator('select[aria-label="Month"]').selectOption("2");
    check((await endGroup.locator('select[aria-label="Day"]').inputValue()) === "28", "F5a: Tagesauswahl zeigt 28. Februar");
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(250);
    const upd = await calls(page, "group/update");
    check(upd[0]?.group.season?.end?.month === 2 && upd[0]?.group.season?.end?.day === 28, "F5a: Gespeichert wird 28. Februar", JSON.stringify(upd[0]?.group.season));
    await page.context().close();
  });
  await guard("28. F6: Stand wiederherstellen zeigt Warnungen, sperrt bei Fehler und prüft bei stale_revision neu", async () => {
    page = await newPage();
    await open(page);
    await page.evaluate(() => {
      let step = 0;
      window.__mock.restoreDryRun = (st) => {
        step += 1;
        if (step === 1) return { valid: true, errors: [], warnings: [], revision: st.revision, affected: [], removed_groups: ["flur"], skipped: [{ group_id: "alt", reason: "group_archived" }] };
        return { valid: false, errors: [{ path: "groups.stube", code: "member_conflict", message: "conflict" }], warnings: [], revision: st.revision, affected: [], removed_groups: ["flur"], skipped: [] };
      };
    });
    await page.locator('header [data-action="settings"]').click();
    await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
    await page.getByRole("button", { name: "Undo changes" }).click();
    await page.waitForSelector("ds-dialogs ds-sheet#history[open] dialog[open]");
    await page.locator("ds-dialogs ds-sheet#history[open] .card .btn").first().click();
    await page.waitForSelector('ds-dialogs ds-sheet#history[open] [data-restore="removed"]');
    const txt = await sheetText(page, "ds-dialogs ds-sheet#history[open]");
    check(txt.includes("Winter Flur") && txt.includes("Weihnachten 2025"), "F6: Gelöschte und übersprungene Gruppen mit Namen gezeigt", txt.slice(0, 300));
    // Server-Revision erhöhen und an das Panel senden, damit Bestätigung dennoch die Trockenlauf-Revision nutzt → stale_revision
    await page.evaluate(() => {
      window.__mock.state.revision += 1;
      for (const s of window.__mock.subs) if (s.active) s.cb({ type: "delta", revision: window.__mock.state.revision });
    });
    await page.locator("ds-dialogs ds-sheet#history[open] .btn.primary").click();
    await page.waitForSelector('ds-dialogs ds-sheet#history[open] [data-restore="errors"]');
    const errTxt = await sheetText(page, "ds-dialogs ds-sheet#history[open]");
    check(/already in another active group/.test(errTxt), "F6: Bei stale_revision bleibt Blatt offen und zeigt neuen Trockenlauf samt Fehler");
    check(await page.locator("ds-dialogs ds-sheet#history[open] .btn.primary").isDisabled(), "F6: Bei valid=false ist Wiederherstellen gesperrt");
    await page.context().close();
  });
  await guard("28b. Einstellungen → Änderungen rückgängig hinterlässt keinen Verlaufseintrag, Verwerfen-Schutz bleibt", async () => {
    page = await newPage();
    await open(page, { route: "/groups" });
    await page.locator('header [data-action="settings"]').click();
    await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
    await page.getByRole("button", { name: "Undo changes" }).click();
    await page.waitForSelector("ds-dialogs ds-sheet#history[open] dialog[open]");
    await page.goBack();
    await page.locator("ds-dialogs ds-sheet[open]").waitFor({ state: "detached" });
    check(!(await page.evaluate(() => history.state?.dsSheet)), "Nach dem Schließen kein verwaister Eintrag");
    await stube(page).locator(".group-main").click();
    await page.locator("details.identity > summary").click();
    const name = page.locator('ds-group-editor input[type="text"]').first();
    await name.fill("Geändert");
    await name.blur();
    await page.waitForSelector("ds-group-editor .savebar");
    await page.goBack();
    await page.waitForSelector("ds-dialogs ds-sheet#discard[open] dialog[open]");
    await page.getByRole("button", { name: "Keep editing" }).click();
    await page.waitForTimeout(450);
    await page.locator("details.identity > summary").click();
    check((await path(page)).endsWith("/group/stube") && (await page.locator('ds-group-editor input[type="text"]').first().inputValue()) === "Geändert", "Zurück mit ungespeicherten Änderungen fragt nach und behält den Entwurf");
    await page.context().close();
  });
  await guard("28c. Doppelklick auf „Verwerfen“ führt trotzdem ans Ziel", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await page.locator("details.identity > summary").click();
    const name = page.locator('ds-group-editor input[type="text"]').first();
    await name.fill("Geändert");
    await name.blur();
    await page.waitForSelector("ds-group-editor .savebar");
    await page.locator('nav.bottom [data-tour="nav-search"]').click();
    await page.waitForSelector("ds-dialogs ds-sheet#discard[open] dialog[open]");
    await page.locator("ds-dialogs ds-sheet#discard .btn.danger").evaluate((b) => { b.click(); b.click(); });
    await page.waitForSelector("ds-search");
    check((await path(page)) === "/decor-scheduler/search" && !(await page.locator("ds-dialogs ds-sheet[open]").count()), "Verworfen und beim gewählten Reiter");
    await page.context().close();
  });
  await guard("29. F7: Pause mit Ende (Aktion decor_scheduler.pause) zeigt Automatik-Schalter aus und beendet Pause beim Einschalten", async () => {
    page = await newPage();
    await open(page, { route: "/groups" });
    await page.evaluate(() => {
      const g = window.__mock.state.groups.stube;
      const future = new Date(Math.max(Date.now(), Date.parse(window.__mock.state.now)) + 3600_000).toISOString();
      g.status = "paused";
      g.automation = { ...g.automation, enabled: true, paused_until: future, hold: "paused_until" };
      for (const s of window.__mock.subs) if (s.active) s.cb({ type: "delta", groups: { stube: structuredClone(g) } });
    });
    await page.waitForTimeout(150);
    const cardSw = stube(page).getByRole("switch", { name: "Automation of Weihnachten Stube" });
    check(!(await cardSw.isChecked()), "F7: Gruppenkarte zeigt Automatik-Schalter bei Pause mit Ende als aus");
    check(/paused until .*\d\d:\d\d.*Automation paused/.test(await deepText(page, 'ds-groups [data-group="stube"]')), "F7: Gruppenkarte zeigt Pause mit Ende", await deepText(page, 'ds-groups [data-group="stube"]'));
    await cardSw.click();
    await page.waitForTimeout(150);
    const autoCalls = await calls(page, "command/automation");
    check(autoCalls.at(-1)?.group_id === "stube" && autoCalls.at(-1)?.enabled === true, "F7: Einschalten sendet command/automation enabled true", JSON.stringify(autoCalls.at(-1)));
    check(await cardSw.isChecked(), "F7: Danach steht der Schalter auf an");
    await page.context().close();
  });
  await guard("30. F8: Anwesenheit Gruppe und Untergruppe wählen sich nicht ab, Pfeiltasten funktionieren", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await openBlock(page, "presence");
    await openSub(page, "balkon");
    const grpRadios = page.locator('ds-group-editor details[data-block="presence"] input[type="radio"]');
    await grpRadios.nth(1).check();
    await page.locator('ds-group-editor [data-subgroup="balkon"] select[aria-label="Presence of the subgroup"]').selectOption("own");
    const subRadios = page.locator('ds-group-editor [data-subgroup="balkon"] input[type="radio"]');
    check((await grpRadios.nth(1).isChecked()) && (await subRadios.nth(1).isChecked()), "F8: Gruppe und Untergruppe bleiben beide markiert");
    await grpRadios.nth(1).focus();
    await page.keyboard.press("ArrowDown");
    check(await grpRadios.nth(2).isChecked(), "F8: Pfeiltaste wechselt zur nächsten Option innerhalb der Radiogruppe");
    check(await subRadios.nth(1).isChecked(), "F8: Auswahl der Untergruppe bleibt davon unberührt");
    await page.context().close();
  });
  await guard("31. F9: Gerät im Editor entfernen bei ungespeicherten Änderungen behält Änderungen und Revision", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await page.locator("details.identity > summary").click();
    const nameInput = page.locator('ds-group-editor input[type="text"]').first();
    await nameInput.fill("Stube nach Entfernen");
    await nameInput.blur();
    await page.waitForSelector("ds-group-editor .savebar");
    await openBlock(page, "devices");
    // Abgebrochene Rückfrage ändert nichts
    await page.locator('ds-group-editor [data-member="m0"] button[aria-label="Remove Fenstersterne"]').click();
    await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForTimeout(300);
    check((await page.locator('ds-group-editor [data-member="m0"]').count()) === 1, "F9: Abgebrochene Rückfrage lässt Gerät im Entwurf");
    // Bestätigtes Entfernen synchronisiert Basis und Revision, Namensänderung bleibt speicherbar
    await page.locator('ds-group-editor [data-member="m0"] button[aria-label="Remove Fenstersterne"]').click();
    await page.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]");
    await page.locator("ds-dialogs ds-sheet[open] .btn.danger").click();
    await page.waitForTimeout(350);
    if (await page.locator("ds-dialogs ds-sheet[open]").count()) {
      await page.locator("ds-dialogs ds-sheet[open] .btn.primary").click();
      await page.waitForTimeout(300);
    }
    check((await page.locator('ds-group-editor [data-member="m0"]').count()) === 0, "F9: Entferntes Gerät verschwindet aus dem Entwurf");
    check(!/changed elsewhere/.test(await deepText(page, "ds-group-editor")), "F9: Kein fälschliches „woanders geändert“-Banner");
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(250);
    const upd = await calls(page, "group/update");
    check(upd.length === 1 && upd[0].group.name === "Stube nach Entfernen" && upd[0].revision === 2 && !upd[0].group.members.some((m) => m.id === "m0"), "F9: Speichern nutzt neue Revision und behält übrige Änderung", JSON.stringify(upd[0]));
    await page.context().close();
  });
  await guard("32. F10: Änderung während des Speicherns bleibt ungespeichert und sofort speicherbar", async () => {
    page = await newPage();
    await open(page, { route: "/group/stube" });
    await page.evaluate(() => { window.__mock.updateMs = 350; });
    await page.locator("details.identity > summary").click();
    const nameInput = page.locator('ds-group-editor input[type="text"]').first();
    await nameInput.fill("Stand 1");
    await nameInput.blur();
    await page.waitForSelector("ds-group-editor .savebar");
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(80);
    await nameInput.fill("Stand 2");
    await nameInput.blur();
    await page.waitForTimeout(550);
    check((await nameInput.inputValue()) === "Stand 2", "F10: Spätere Eingabe bleibt im Feld stehen");
    check((await page.locator("ds-group-editor .savebar").count()) === 1, "F10: Speicherleiste bleibt für die spätere Eingabe offen");
    check(!/changed elsewhere/.test(await deepText(page, "ds-group-editor")), "F10: Eigene Deltas lösen kein „woanders geändert“ aus");
    await page.evaluate(() => { window.__mock.updateMs = 0; });
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.waitForTimeout(250);
    const upd = await calls(page, "group/update");
    check(upd.length === 2 && upd[0].group.name === "Stand 1" && upd[0].revision === 1 && upd[1].group.name === "Stand 2" && upd[1].revision === 2, "F10: Zweites Speichern sendet Stand 2 mit neuer Gruppen-Revision", JSON.stringify(upd.map((u) => [u.group.name, u.revision])));
    check(!(await page.locator("ds-group-editor .savebar").count()), "F10: Nach zweitem Speichern ist alles gesichert");
    // Echte fremde Änderung danach wird weiterhin gemeldet
    await nameInput.fill("Stand 3");
    await nameInput.blur();
    await page.evaluate(() => {
      const g = window.__mock.state.groups.stube;
      g.revision += 1;
      for (const s of window.__mock.subs) if (s.active) s.cb({ type: "delta", revision: ++window.__mock.state.revision, groups: { stube: structuredClone(g) } });
    });
    await page.waitForTimeout(150);
    check(/changed elsewhere/.test(await deepText(page, "ds-group-editor")), "F10: Echte fremde Änderung danach zeigt weiterhin das Banner");
    await page.context().close();
  });
  await guard("13. Pseudo-Sprache sichtbar", async () => {

  page = await newPage();
  await open(page, { lang: "pseudo" });
  check(/[áéíóú]/.test(await deepText(page, "ds-overview")), "Pseudo-Sprache zeigt Akzente und längere Texte");
  await page.context().close();
  });
}

// -------------------------------------------------------------------------------------------- Layout-Matrix

const WIDTHS = FAST ? [360, 1280] : [360, 390, 768, 1280];
// E2E_LANGS=all → alle Sprachdateien (Release-Prüfung, Spezifikation 9); sonst en/de/pseudo
const ALL_LANGS = readdirSync(join(here, "../src/i18n")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const LANGS =
  process.env.E2E_LANGS === "all"
    ? [...ALL_LANGS, "pseudo"]
    : process.env.E2E_LANGS
      ? process.env.E2E_LANGS.split(",")
      : FAST
        ? ["en", "pseudo"]
        : ["en", "de", "pseudo"];
const THEMES = FAST ? ["light"] : ["light", "dark"];

/** Editor-Block sicher öffnen (am PC sind die Blöcke schon offen – ein Klick auf summary würde zuklappen). */
const openBlock = (p, id) => p.evaluate((b) => window.__deepAll(`details[data-block="${b}"]`).forEach((d) => (d.open = true)), id).then(() => p.waitForTimeout(100));

const SCENES = [
  { id: "overview", params: { route: "" } },
  { id: "overview-long", params: { route: "", long: "1" } },
  { id: "overview-devices", params: { route: "" }, setup: async (p) => { for (const h of await p.locator("ds-overview ds-group-head button.head").all()) await h.click(); } },
  { id: "overview-devices-long", params: { route: "", long: "1" }, setup: async (p) => { for (const h of await p.locator("ds-overview ds-group-head button.head").all()) await h.click(); } },
  { id: "overview-temporary", params: { route: "" }, setup: async (p) => { await manualSwitch(p).click(); await p.locator("ds-overview ds-timed-sheet [data-timed-confirm]").click(); await card(p).locator('[data-control="temporary"]').waitFor(); await p.locator("ds-overview ds-timed-sheet ds-sheet[open]").waitFor({ state: "detached" }); await p.waitForTimeout(4000); } },
  { id: "overview-mixed-long", params: { route: "", long: "1" }, setup: async (p) => { const u = (h) => new Date(Date.now() + h * 3600000).toISOString(); await p.evaluate(([a, b]) => { const g = window.__mock.state.groups.stube; g.members[0].temporary = { state: true, until: a, user_id: null, restore: false }; g.members[1].temporary = { state: false, until: b, user_id: null, restore: false }; }, [u(2), u(5)]); await patchGroup(p, "stube", {}); await patchGroup(p, "flur", { automation: { enabled: true, paused_until: u(48), subgroups: {}, hold: "paused_until" } }); } },
  { id: "day-sheet", params: { route: "" }, setup: async (p) => { await openSheet(p, "ds-overview", "day"); } },
  { id: "group-temporary-sheet", params: { route: "" }, setup: async (p) => { await manualSwitch(p).click(); await p.waitForSelector("ds-overview ds-timed-sheet ds-sheet[open] dialog[open]"); } },
  { id: "groups", params: { route: "/groups" } },
  { id: "groups-long", params: { route: "/groups", long: "1" }, setup: async (p) => { await patchGroup(p, "flur", { occasion: "weihnachten" }); await patchGroup(p, "stube", { status: "paused", automation: { enabled: true, paused_until: new Date(Date.now() + 86400000).toISOString(), subgroups: {}, hold: "paused_until" } }); } },
  { id: "filter-sheet", params: { route: "/history" }, setup: async (p) => { await openSheet(p, "ds-history", "filter"); } },
  { id: "editor-more", params: { route: "/group/stube" }, setup: async (p) => { await editorMore(p); } },
  { id: "editor", params: { route: "/group/stube" }, setup: async (p) => p.evaluate(() => window.__deepAll("details.block, details.sub").forEach((d) => (d.open = true))) },
  { id: "editor-long", params: { route: "/group/stube", long: "1" }, setup: async (p) => p.evaluate(() => window.__deepAll("details.block, details.sub").forEach((d) => (d.open = true))) },
  { id: "editor-subgroups", params: { route: "/group/stube" }, setup: async (p) => { await openSub(p, "balkon"); await p.locator('ds-group-editor [data-switch="rules"]').click(); await p.locator('ds-group-editor details[data-block="subgroups"]').evaluate((e) => e.scrollIntoView()); } },
  { id: "editor-subgroup-new", params: { route: "/group/stube" }, setup: async (p) => { await openBlock(p, "subgroups"); await p.locator('ds-group-editor details[data-block="subgroups"] .inner > .btn').last().click(); await p.locator("ds-group-editor details.sub").last().evaluate((e) => e.scrollIntoView()); } },
  { id: "entity-picker", params: { route: "/group/stube", many: "1" }, setup: async (p) => { await openBlock(p, "presence"); await p.locator('ds-group-editor [data-add-source="motion"]').click(); await p.waitForSelector("ds-group-editor ds-entity-picker ds-sheet[open] dialog[open]"); } },
  { id: "overview-subgroup-off", params: { route: "" }, setup: async (p) => { await patchGroup(p, "stube", { automation: { enabled: true, paused_until: null, subgroups: { balkon: false }, hold: null } }); await card(p).locator("ds-group-head button.head").click(); await card(p).locator('[data-part="balkon"]').scrollIntoViewIfNeeded(); } },
  { id: "search", params: { route: "/search" } },
  { id: "history", params: { route: "/history" } },
  { id: "device-sheet", params: { route: "" }, setup: async (p) => { await openBaumNotice(p); await p.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]"); } },
  { id: "master-sheet", params: { route: "" }, setup: async (p) => { await p.locator('header button[data-tour="master"]').click(); await p.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]"); } },
  { id: "settings-sheet", params: { route: "" }, setup: async (p) => { await p.locator('header [data-action="settings"]').click(); await p.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]"); } },
  { id: "create-sheet", params: { route: "/groups" }, setup: async (p) => { await p.locator("ds-groups .create-group").click(); await p.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]"); } },
  { id: "season-sheet", params: { route: "/groups", season: "1" }, setup: async (p) => { await p.locator('ds-groups [data-action="season-end"]').first().click(); await p.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]"); } },
  { id: "release-sheet", params: { route: "/group/stube" }, setup: async (p) => { await (await editorMore(p)).locator(".stack > button:has(+ button.danger)").click(); await p.waitForSelector("ds-dialogs ds-sheet[open] dialog[open]"); } },
  { id: "temporary-sheet", params: { route: "" }, setup: async (p) => { await openBaumNotice(p); await p.waitForSelector("ds-device-sheet ds-sheet[open] dialog[open]"); await p.locator('ds-device-sheet [data-action="temporary"]').click(); await p.waitForSelector("ds-device-sheet ds-timed-sheet ds-sheet[open] dialog[open]"); await p.locator("ds-device-sheet ds-timed-sheet [data-until]").click(); } },
  { id: "replace-picker", params: { route: "/group/stube" }, setup: async (p) => { await openBlock(p, "devices"); await p.locator('ds-group-editor [data-member="m0"] [data-action="replace"]').click(); await p.waitForSelector('ds-group-editor ds-device-picker ds-sheet[open] [data-entity="light.frei"]'); } },
  { id: "device-missing", params: { route: "", missing: "1" }, setup: async (p) => { await openMissingDevice(p); await p.waitForSelector('ds-device-sheet [data-action="replace"]'); await p.locator('ds-device-sheet [data-action="replace"]').scrollIntoViewIfNeeded(); } },
  { id: "restore-sheet", params: { route: "/groups", restore: "conflict" }, setup: async (p) => { await p.locator("ds-groups details.archive summary").click(); await p.locator("ds-groups .arch .btn").first().click(); await p.waitForSelector("ds-groups ds-sheet#restore[open] dialog[open]"); await p.waitForTimeout(150); } },
  { id: "names-sheet", params: { route: "/group/stube", subname: "1" }, setup: async (p) => { await openBlock(p, "devices"); await p.locator('ds-group-editor [data-action="names"]').click(); await p.waitForSelector("ds-group-editor ds-sheet#names[open] dialog[open]"); } },
  { id: "editor-subgroup-sun", params: { route: "/group/stube" }, setup: async (p) => { await openSub(p, "balkon"); await p.locator('ds-group-editor [data-subgroup="balkon"] select[data-early="abend"]').selectOption("at"); await p.locator('ds-group-editor [data-subgroup="balkon"] ds-edge select').first().selectOption("sunset"); await p.locator('ds-group-editor [data-subgroup="balkon"] ds-edge').scrollIntoViewIfNeeded(); } },
  { id: "template-ask", params: { route: "/group/stube" }, setup: async (p) => { await openBlock(p, "when"); await p.locator('ds-group-editor [data-template="all_night"]').click(); await p.waitForSelector("ds-group-editor ds-sheet#template[open] dialog[open]"); } },
  { id: "editor-help", params: { route: "/group/stube" }, setup: async (p) => { for (const b of ["devices", "when", "how", "presence", "subgroups", "preview"]) await p.locator(`ds-group-editor [data-help="${b}"]`).click(); await p.locator('ds-group-editor [data-helptext="devices"]').scrollIntoViewIfNeeded(); } },
  { id: "tour-intro", params: { route: "", tour: "1" } },
  { id: "tour-station", params: { route: "", tour: "1" }, setup: async (p) => { for (let i = 0; i < 3; i++) await p.locator("ds-tour .btn.primary").click(); await p.locator("ds-tour .btn.primary").click(); await p.waitForTimeout(700); await p.locator("ds-tour .btn.primary").click(); await p.waitForTimeout(700); } },
  { id: "tour-editor", params: { route: "", tour: "1" }, setup: async (p) => { for (let i = 0; i < 3; i++) await p.locator("ds-tour .btn.primary").click(); await p.locator("ds-tour .card .btn").nth(1).click(); await p.waitForTimeout(500); for (let i = 0; i < 9; i++) { await p.locator("ds-tour .btn.primary").click(); await p.waitForTimeout(80); } await p.waitForTimeout(900); } },
  { id: "empty", params: { route: "", empty: "1" } },
];

const matrixFailures = [];
const contact = {};

async function layout() {
  let renders = 0;
  for (const width of WIDTHS) {
    const height = width < 700 ? 800 : width < 1000 ? 1024 : 800;
    const page = await newPage(width, height);
    for (const lang of LANGS) {
      for (const theme of THEMES) {
        for (const scene of SCENES.filter((x) => !ONLY_SCENES || ONLY_SCENES.includes(x.id))) {
          try {
            await open(page, { ...scene.params, lang, theme });
            if (scene.setup) await scene.setup(page);
            await page.waitForTimeout(150);
            const res = await page.evaluate((cjk) => window.__layoutCheck(undefined, { cjk }), lang.startsWith("zh"));
            renders++;
            for (const [kind, list] of Object.entries(res)) {
              if (kind === "counts" || !list.length) continue;
              for (const item of list.slice(0, 6)) matrixFailures.push(`${scene.id} ${lang} ${theme} ${width}px · ${kind}: ${item}`);
            }
            const shot = `${scene.id}-${lang}-${theme}-${width}.png`;
            if (!FAST || width === 360 || width === 1280) {
              await page.screenshot({ path: join(outDir, shot) });
              (contact[lang] ??= []).push({ shot, scene: scene.id, theme, width });
            }
          } catch (err) {
            matrixFailures.push(`${scene.id} ${lang} ${theme} ${width}px · Fehler: ${err.message.split("\n")[0]}`);
          }
        }
      }
    }
    await page.context().close();
  }
  return renders;
}

function writeContactSheets() {
  for (const [lang, items] of Object.entries(contact)) {
    const rows = items
      .map((i) => `<figure><img loading="lazy" src="${i.shot}" width="${Math.min(i.width, 420)}"><figcaption>${i.scene} · ${i.theme} · ${i.width}px</figcaption></figure>`)
      .join("\n");
    writeFileSync(join(outDir, `kontaktbogen-${lang}.html`), `<!doctype html><meta charset=utf-8><title>Kontaktbogen ${lang}</title><style>body{font:14px sans-serif;display:flex;flex-wrap:wrap;gap:12px;padding:12px}figure{margin:0}img{border:1px solid #888}</style><h1 style="width:100%">Kontaktbogen ${lang} – Prüfpunkt „auffällige Umbrüche“</h1>${rows}`);
  }
}

// ---------------------------------------------------------------------------------------------------- Ablauf

const t0 = Date.now();
if (!SKIP_FUNCTIONAL) await functional();
const renders = SKIP_LAYOUT ? 0 : await layout();
writeContactSheets();
check(consoleErrors.length === 0, "Keine Konsolenfehler oder -warnungen", consoleErrors.slice(0, 3).join(" | "));
check(matrixFailures.length === 0, `Layout-Matrix (${renders} Darstellungen) ohne Befund`, `${matrixFailures.length} Befunde`);

await browser.close();
server.close();

console.log(`\nE2E: ${passed.length} bestanden, ${failures.length} fehlgeschlagen, Layout: ${renders} Darstellungen (${Math.round((Date.now() - t0) / 1000)} s)`);
if (matrixFailures.length) {
  const uniq = [...new Set(matrixFailures.map((f) => f.replace(/^\S+ \S+ \S+ \d+px · /, "")))];
  console.log(`\nLayout-Befunde (${matrixFailures.length}, ${uniq.length} verschiedene):`);
  for (const f of matrixFailures.slice(0, 40)) console.log(" -", f);
}
for (const f of failures) console.log("FAIL:", f);
if (consoleErrors.length) console.log("Konsole:", [...new Set(consoleErrors)].slice(0, 8).join("\n  "));
writeFileSync(join(outDir, "bericht.json"), JSON.stringify({ passed, failures, matrixFailures, renders, consoleErrors }, null, 1));
process.exit(failures.length ? 1 : 0);
