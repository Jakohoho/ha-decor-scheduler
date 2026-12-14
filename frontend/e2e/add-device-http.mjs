// Regression: node frontend/e2e/add-device-http.mjs (no HA or bundle files needed).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { build } from "vite";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const fixture = JSON.parse(read("./fixtures/backend.json"));
const group = fixture.state.groups.stube;
group.name = group.config.name = "Haus A außen";
const entityId = "switch.frei_1";
fixture.search[""].push({
  entity_id: entityId, name: "Freie Steckdose", area: null, domain: "switch",
  state: "off", exists: true, assignments: [], ha_group_members: null,
  blocked_by_groups: [], line: null,
});
const bundle = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    lib: { entry: fileURLToPath(new URL("../src/panel.ts", import.meta.url)), formats: ["es"] },
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const files = {
  "/harness.html": ["text/html", read("./harness.html")],
  "/harness.js": ["text/javascript", read("./harness.js")],
  "/mock.js": ["text/javascript", read("./mock.js")],
  "/fixtures/backend.json": ["application/json", JSON.stringify(fixture)],
  "/bundle/decor-scheduler-panel.js": ["text/javascript", bundle[0].output.find((o) => o.type === "chunk").code],
};
let executablePath = process.env.CHROMIUM_PATH;
if (!executablePath) {
  const cache = join(homedir(), ".cache/ms-playwright");
  const shell = readdirSync(cache, { throwIfNoEntry: false })?.filter((d) => d.startsWith("chromium_headless_shell-")).sort().at(-1);
  if (shell) executablePath = join(cache, shell, "chrome-headless-shell-linux64/chrome-headless-shell");
}
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // An HTTP LAN-style origin, not localhost (which Chromium treats as secure).
  // Fulfil all requests in-process so the test cannot contact a real HA.
  await page.route("**/*", (route) => {
    const file = files[new URL(route.request().url()).pathname];
    return file ? route.fulfill({ contentType: file[0], body: file[1] }) : route.abort();
  });
  await page.goto("http://decor-scheduler.test/harness.html?lang=de&route=/group/stube");
  assert.equal(await page.evaluate(() => isSecureContext), false);
  assert.equal(await page.evaluate(() => typeof crypto.randomUUID), "undefined");
  const editor = page.locator("ds-group-editor");
  await editor.getByText("Haus A außen", { exact: true }).first().waitFor();
  const devices = editor.locator('details[data-block="devices"]');
  if ((await devices.getAttribute("open")) === null) await devices.locator("summary").click();
  await devices.getByRole("button", { name: /^(?:\+\s*)?Geräte?(?: hinzufügen)?$/i }).click();
  const picker = editor.locator("ds-device-picker");
  await picker.getByRole("searchbox").fill(entityId);
  const hit = picker.locator(`[data-entity="${entityId}"]`);
  await hit.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  assert.deepEqual(errors, [], "Hinzufügen darf im HTTP-Kontext nicht werfen");
  await picker.getByRole("button", { name: "Schließen", exact: true }).click();
  await picker.locator("dialog").waitFor({ state: "hidden" });
  const updates = () => page.evaluate(() => window.__calls.filter((c) => c.name === "group/update").map((c) => c.msg));
  assert.deepEqual(await updates(), [], "Hinzufügen ändert nur den Entwurf");
  await editor.locator(".savebar").getByRole("button", { name: "Speichern", exact: true }).click();
  await editor.locator(".savebar").waitFor({ state: "hidden" });
  const saved = await updates();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].group.name, "Haus A außen");
  const added = saved[0].group.members.filter((m) => m.entity_id === entityId);
  assert.equal(added.length, 1);
  assert.match(added[0].id, /^[0-9a-f]{8}$/);
  assert.deepEqual(errors, []);
  console.log("OK: switch.frei_1 in Haus A außen per HTTP hinzugefügt und im Mock gespeichert");
} finally {
  await browser.close();
}
