// Gruppen-Tab gegen den lokalen Mock: node e2e/groups.mjs (kein Bundle-Build nötig).
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const cache = join(homedir(), ".cache/ms-playwright");
const executablePath = process.env.CHROMIUM_PATH || (existsSync(cache) ? readdirSync(cache).sort().reverse()
  .filter((name) => name.startsWith("chromium_headless_shell-"))
  .map((name) => join(cache, name, "chrome-headless-shell-linux64/chrome-headless-shell"))
  .find((file) => existsSync(file)) : undefined);
const server = await createServer({
  root: join(import.meta.dirname, ".."),
  configFile: false,
  esbuild: { tsconfigRaw: { compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } } },
  cacheDir: join(tmpdir(), `decor-scheduler-groups-${process.pid}`),
  server: { host: "127.0.0.1", port: 0 },
  resolve: { alias: { "/bundle/decor-scheduler-panel.js": "/src/panel.ts" } },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => { errors.push(e.message); console.error(e); });
  const port = server.httpServer.address().port;
  await page.goto(`http://127.0.0.1:${port}/e2e/harness.html?route=/groups`);
  const groups = page.locator("ds-groups");
  const stube = groups.locator('[data-group="stube"]');
  const controls = stube.locator("details.controls");
  await controls.waitFor();
  assert.equal(await stube.locator("details").count(), 1);
  assert.equal(await groups.locator("details.controls[open], details.season[open]").count(), 0);
  assert.match(await controls.locator("summary").innerText(), /Actions\s+Devices \(\d+\)/);
  assert.match(await stube.locator(".group-accent").textContent(), /Stube/);
  const member = controls.getByRole("button", { name: /Fenstersterne/ });
  assert.equal(await member.isVisible(), false);
  assert.equal(await stube.getByRole("switch").count(), 1);
  const manual = stube.getByRole("switch", { name: /Manually switch/ });
  assert.ok(await manual.isChecked());
  await controls.locator("summary").click();
  await member.waitFor();
  assert.equal(await groups.locator("details.controls[open]").count(), 1);
  await controls.locator("summary").click();
  await member.waitFor({ state: "hidden" });

  const call = (name) => page.evaluate((n) => window.__calls.filter((c) => c.name === n).map((c) => c.msg), name);
  await manual.click();
  const [sw] = await call("command/switch");
  assert.equal(sw?.group_id, "stube");
  assert.equal(sw?.state, false);
  assert.deepEqual(await call("command/automation"), []);
  await controls.locator("summary").click();
  const auto = controls.getByRole("switch");
  assert.ok(await auto.isChecked());
  await auto.click();
  const [automation] = await call("command/automation");
  assert.equal(automation?.group_id, "stube");
  assert.equal(automation?.enabled, false);

  const dialog = groups.locator("ds-timed-sheet dialog");
  await stube.locator('[data-action="temporary"]').click();
  await groups.locator("ds-timed-sheet").locator("[data-timed-confirm]").click();
  const [temporary] = await call("command/temporary");
  assert.equal(temporary?.group_id, "stube");
  assert.equal(temporary?.state, false);
  assert.equal(temporary?.duration_s, 3600);
  await dialog.waitFor({ state: "hidden" });

  await stube.locator('[data-action="pause-until"]').click();
  await groups.locator("ds-timed-sheet").locator('input[type="date"]').waitFor();
  await groups.locator("ds-timed-sheet").locator("[data-timed-confirm]").click();
  const [pause] = await call("command/pause");
  assert.equal(pause?.group_id, "stube");
  assert.ok(Number.isFinite(Date.parse(pause?.until)));
  await dialog.waitFor({ state: "hidden" });

  await stube.locator(".group-actions .ghost").click();
  const menu = groups.locator("#menu dialog");
  await menu.waitFor();
  assert.equal(await groups.locator("#menu").getByRole("button", { name: /^(Archive|Save as template|Duplicate)$/i }).count(), 0);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });

  const end = groups.locator("details.season .season-end").first();
  assert.equal(await end.isVisible(), false);
  await groups.locator("details.season").filter({ has: page.locator(".season-end") }).first().locator("summary").click();
  await end.click();
  const season = page.locator("ds-dialogs ds-sheet[open] dialog[open]");
  await season.waitFor();
  await page.keyboard.press("Escape");
  await season.waitFor({ state: "hidden" });

  const create = groups.locator(".page > .create-group");
  assert.notEqual(await create.evaluate((el) => getComputedStyle(el).position), "fixed");
  await create.click();
  const createSheet = page.locator("ds-dialogs ds-sheet[open] dialog[open]");
  await createSheet.waitFor();
  await page.keyboard.press("Escape");
  await createSheet.waitFor({ state: "hidden" });

  await stube.locator(".group-main").click();
  await page.locator("ds-group-editor").waitFor();
  assert.deepEqual(errors, []);
  console.log("Gruppentab: Aufklapper, Schalter, Zeitaktionen, Menü, Saison und Editor geprüft.");
} finally {
  await browser?.close();
  await server.close();
}
