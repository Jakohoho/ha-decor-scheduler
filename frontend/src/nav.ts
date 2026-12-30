/** Navigation und Seitenleiste. Undokumentiertes steckt je in einer Funktion (Spezifikation 8.6, `analyse-technik.md` 6.3). */

/** Wie HA intern: `history.pushState` + `location-changed`. Nicht öffentlich, deshalb gekapselt. */
export function panelNavigate(path: string, opts: { replace?: boolean } = {}): void {
  // Der Vermerk eines offenen Blatts gehört zum alten Eintrag, eine neue Adresse hat keins
  const state = history.state ? { ...(history.state as Record<string, unknown>) } : null;
  if (state) delete state["dsSheet"];
  if (opts.replace) history.replaceState(state, "", path);
  else history.pushState(state, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: opts.replace ?? false } }));
}

/** Seitenleiste öffnen (Companion App und Browser); Ereignisname ist nicht dokumentiert. */
export function toggleSidebar(source: EventTarget): void {
  source.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
}

export type View = "overview" | "groups" | "search" | "history" | "group" | "device";

export interface Route {
  view: View;
  id?: string;
}

/** `route.path` relativ zum Panel-Präfix: "", "/groups", "/group/<id>", "/device/<entity>". */
export function parseRoute(path: string): Route {
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const [head, id] = parts;
  switch (head) {
    case "groups":
      return { view: "groups" };
    case "search":
      return { view: "search" };
    case "history":
      return { view: "history" };
    case "group":
      return id ? { view: "group", id } : { view: "groups" };
    case "device":
      return id ? { view: "device", id } : { view: "search" };
    default:
      return { view: "overview" };
  }
}

export function routePath(prefix: string, route: Route): string {
  const base = prefix.replace(/\/$/, "");
  switch (route.view) {
    case "overview":
      return base;
    case "group":
    case "device":
      return `${base}/${route.view}/${encodeURIComponent(route.id ?? "")}`;
    default:
      return `${base}/${route.view}`;
  }
}
