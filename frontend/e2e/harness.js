import { createMock } from "./mock.js";

const q = new URLSearchParams(location.search);
const fixture = await (await fetch("./fixtures/backend.json")).json();
if (q.get("empty") === "1") {
  fixture.state.groups = {};
  fixture.state.group_order = [];
}
if (q.get("long") === "1") {
  // Zustände mit langen Namen und vielen Hinweisen (Layout-Prüfung)
  const longName = " mit einem außergewöhnlich langen Namen zum Testen";
  for (const g of Object.values(fixture.state.groups)) {
    g.name += longName;
    g.config.name = g.name;
    for (const m of g.members) {
      m.decor_name = (m.decor_name || "Gerät") + longName;
      m.state = m.state === "on" ? "unavailable" : m.state;
      m.execution = m.execution || "failed";
    }
  }
}
if (q.get("missing") === "1") {
  // Gerät „Lichterkette Tür“ gibt es in HA nicht mehr (Hinweis „fehlt“, Ersetzen/Entfernen)
  const m = fixture.state.groups.stube.members.find((x) => x.entity_id === "light.kette");
  m.exists = false;
  m.state = null;
  fixture.state.problems = [{ entity_id: "light.kette", kind: "missing" }];
}
if (q.get("restore") === "conflict") {
  // Archivgruppe mit einem Gerät, das in „Weihnachten Stube“ steckt, und einem, das es nicht mehr gibt
  const a = fixture.state.archived.alt;
  a.members.push({ id: "m1", entity_id: "light.fenster", decor_name: "Altes Fenster", subgroup_id: null }, { id: "m2", entity_id: "light.weg", decor_name: "Weg-Kette", subgroup_id: null });
  a.config.members = a.members.map((m, i) => ({ ...m, order: i }));
}
if (q.get("subname") === "1") fixture.state.groups.stube.members.find((x) => x.id === "m3").decor_name = "Balkonkette";
if (q.get("season") === "1") fixture.state.groups.stube.config.season = { start: { type: "fixed", month: 12, day: 1 }, end: { type: "fixed", month: 1, day: 6 } };
const mock = createMock(fixture, {
  lang: q.get("lang") || "en",
  dark: q.get("theme") === "dark",
  admin: q.get("admin") !== "0",
  tourSeen: q.get("tour") !== "1",
  fail: q.get("fail") || "",
  echoMs: Number(q.get("echo") || 0),
});
if (q.get("many") === "1") {
  // So viele Entitäten wie in einem echten Haus (Auswahl der Anwesenheitsquelle)
  for (let i = 1; i <= 140; i++) mock.hass.states[`binary_sensor.melder_${i}`] = { entity_id: `binary_sensor.melder_${i}`, state: "off", attributes: { friendly_name: `Melder ${String(i).padStart(3, "0")}` } };
}
document.body.className = q.get("theme") === "dark" ? "dark" : "light";
window.__calls = mock.calls;
window.__mock = mock;
window.__menu = 0;

await import("/bundle/decor-scheduler-panel.js");
const prefix = "/decor-scheduler";
const el = document.createElement("decor-scheduler-panel");
const route = q.get("route") || "";
history.replaceState({}, "", `${prefix}${route}?${q.toString()}`);
const sync = () => {
  el.route = { prefix, path: location.pathname.slice(prefix.length) };
};
window.addEventListener("location-changed", sync);
window.addEventListener("popstate", sync);
document.addEventListener("hass-toggle-menu", () => window.__menu++);
el.hass = mock.hass;
el.narrow = true;
sync();
// Handy wie Companion App auf dem Pixel 10 (randlos): Statusleiste oben, Gestenleiste unten
const phone = window.innerWidth < 700;
const [insetTop, insetBottom] = (q.get("inset") || (phone ? "48,24" : "0,0")).split(",");
document.documentElement.style.setProperty("--safe-area-inset-top", `${insetTop}px`);
document.documentElement.style.setProperty("--safe-area-inset-bottom", `${insetBottom}px`);
const frame = document.createElement("ha-panel-custom");
frame.appendChild(el);
document.body.appendChild(frame);
window.__panel = el;
window.__setHass = (patch) => {
  el.hass = { ...mock.hass, ...patch };
};
window.__ready = true;
