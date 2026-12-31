import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import "./components/ds-dialogs";
import "./components/ds-device-sheet";
import "./components/ds-group-editor";
import "./components/ds-groups";
import "./components/ds-history";
import "./components/ds-overview";
import "./components/ds-search";
import "./components/ds-tour";
import { icon } from "./components/icon";
import type { DsDialogs } from "./components/ds-dialogs";
import type { DsGroupEditor } from "./components/ds-group-editor";
import type { Ctx, KeptDraft } from "./ctx";
import { demoState, tourRoute } from "./demo";
import { dayKey, fmtTime, type FormatCtx } from "./format";
import { makeTranslator, resolveLanguage } from "./i18n";
import { panelNavigate, parseRoute, routePath, toggleSidebar, type Route } from "./nav";
import { DecorStore } from "./store";
import { shared } from "./styles";
import type { Hass, PanelRoute } from "./types";

const TAG = "decor-scheduler-panel";

interface Toast {
  id: number;
  text: string;
  kind: "info" | "error";
}

/** Panel „Deko“ (Admin): Übersicht · Gruppen · Suche · Verlauf; Editor und Geräte-Detail als zweite Ebene. */
@customElement(TAG)
export class DecorSchedulerPanel extends LitElement {
  static styles = [
    shared,
    css`
      :host {
        display: block;
        /* ha-panel-custom has auto height and pads the panel by the safe area (status and gesture bar, e.g. in the
           Companion app). Subtract it, otherwise the bottom navigation sits below the screen edge.
           Keep scrolling inside main. */
        --ds-safe-y: calc(var(--safe-area-inset-top, 0px) + var(--safe-area-inset-bottom, 0px));
        height: calc(100vh - var(--ds-safe-y));
        height: calc(100dvh - var(--ds-safe-y));
        max-height: 100%;
        background: var(--ds-bg);
      }
      .shell {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        container-type: inline-size;
      }
      header.top {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 6px 8px;
        background: var(--ds-card);
        border-bottom: 1px solid var(--ds-line);
        min-height: 60px;
        flex: none;
      }
      header .title {
        font-size: 1.375rem;
        font-weight: 700;
        margin-inline-end: 4px;
        flex: 0 1 auto;
        min-width: 0;
      }
      .tabs {
        display: none;
        gap: 4px;
      }
      .tabs button {
        all: unset;
        cursor: pointer;
        min-height: 48px;
        padding: 0 14px;
        display: inline-flex;
        align-items: center;
        font-weight: 600;
        color: var(--ds-text2);
        border-bottom: 3px solid transparent;
        box-sizing: border-box;
      }
      .tabs button[aria-current="page"] {
        color: var(--ds-accent);
        border-bottom-color: var(--ds-accent);
      }
      .tabs button:focus-visible {
        outline: 2px solid var(--ds-accent);
      }
      .chip {
        min-height: 48px;
        padding: 0 12px;
        border-radius: 24px;
        border: 0;
        background: var(--ds-surface);
        color: var(--ds-text);
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
      }
      /* Schmales Handy: mit „?“ und ⋮ reicht der Platz nicht für Titel und Chip-Text – Chip zeigt nur Punkt/Symbol (Name per aria-label) */
      @container (max-width: 380px) {
        .chip .chiptext {
          display: none;
        }
        .chip {
          min-width: 48px;
          justify-content: center;
        }
      }
      /* In diesen Sprachen ist der Titel so lang, dass das auch auf breiteren Handys gilt */
      @container (max-width: 460px) {
        .chip:is(:lang(es), :lang(it), :lang(pl), :lang(pt)) {
          min-width: 48px;
          justify-content: center;
        }
        .chip:is(:lang(es), :lang(it), :lang(pl), :lang(pt)) .chiptext {
          display: none;
        }
      }
      @container (max-width: 340px) {
        header .title {
          font-size: 1.0625rem;
        }
      }
      .chip.paused {
        background: var(--ds-warn-soft);
        color: var(--ds-warn);
      }
      .chip i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--ds-ok);
      }
      @media (forced-colors: active) {
        .chip i {
          forced-color-adjust: none;
          background: ButtonText;
        }
      }
      main {
        flex: 1 1 auto;
        overflow: auto;
        min-height: 0;
        position: relative;
      }
      nav.bottom {
        display: flex;
        flex: none;
        background: var(--ds-card);
        border-top: 1px solid var(--ds-line);
      }
      nav.bottom button {
        all: unset;
        flex: 1 1 0;
        min-height: 56px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--ds-text2);
        cursor: pointer;
        box-sizing: border-box;
      }
      nav.bottom button[aria-current="page"] {
        color: var(--ds-accent);
      }
      nav.bottom button:focus-visible {
        outline: 2px solid var(--ds-accent);
        outline-offset: -4px;
      }
      nav.bottom .pillbg {
        display: grid; /* sonst zählt die Zeilenhöhe mit und die Fläche stößt oben an */
        padding: 2px 18px;
        border-radius: 14px;
      }
      nav.bottom [aria-current="page"] .pillbg {
        background: var(--ds-accent-soft);
      }
      .sun {
        display: none;
        align-items: center;
        gap: 10px;
        font-size: 0.8125rem;
        color: var(--ds-text2);
      }
      .searchfield {
        display: none;
      }
      :host([wide]) .tabs,
      :host([wide]) .sun,
      :host([wide]) .searchfield {
        display: flex;
      }
      :host([wide]) nav.bottom {
        display: none;
      }
      :host([wide]) header.top {
        padding-inline: 16px;
      }
      :host([wide]) .searchfield {
        margin-inline: 8px;
      }
      .sun {
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        gap: 14px;
        margin-inline: auto;
      }
      .searchfield button {
        all: unset;
        cursor: pointer;
        min-height: 48px;
        padding: 0 16px;
        border: 1px solid var(--ds-line);
        border-radius: 24px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--ds-text2);
        min-width: clamp(9rem, 15vw, 14rem);
        box-sizing: border-box;
      }
      .toasts {
        position: fixed;
        inset-inline: 12px;
        bottom: calc(76px + var(--safe-area-inset-bottom, 0px));
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: center;
        z-index: 60;
        pointer-events: none;
      }
      :host([wide]) .toasts {
        bottom: 24px;
      }
      .toast {
        background: var(--ds-text);
        color: var(--ds-on-text);
        padding: 12px 18px;
        border-radius: var(--ds-radius-in);
        max-width: 560px;
        box-shadow: 0 6px 20px rgb(0 0 0 / 0.3);
      }
      .toast.error {
        background: var(--ds-error);
        color: var(--ds-on-accent);
      }
      .center {
        padding: 48px 24px;
        text-align: center;
        display: flex;
        flex-direction: column;
        gap: 12px;
        align-items: center;
      }
      .demo {
        background: var(--ds-accent);
        color: var(--ds-on-accent);
        text-align: center;
        font-weight: 700;
        padding: 6px 12px;
        font-size: 0.8125rem;
      }
    `,
  ];

  @property({ attribute: false }) hass!: Hass;
  @property({ type: Boolean, reflect: true }) narrow = false;
  @property({ attribute: false }) route: PanelRoute = { prefix: "/decor-scheduler", path: "" };
  @property({ attribute: false }) panel?: { config?: Record<string, unknown> };
  @property({ type: Boolean, reflect: true }) wide = false;

  @state() private version = 0;
  @state() private toasts: Toast[] = [];
  @state() private tourOpen = false;
  @state() private deviceTarget: { entityId: string; groupId?: string } | null = null;
  @state() private demo = false;
  /** Lokale Uhr (Minuten-Takt): „jetzt“ und „heute“ laufen auch ohne Backend-Ereignis weiter. */
  @state() private clock = Date.now();
  private clockTimer: ReturnType<typeof setInterval> | undefined;
  private clocked: { base: unknown; minute: number; state: unknown } | null = null;
  @query("ds-dialogs") private dialogs!: DsDialogs;

  private store?: DecorStore;
  private unsubStore?: () => void;
  private ro?: ResizeObserver;
  private dirty = false;
  private toastId = 0;
  private wasConnected = true;
  private tourChecked = false;

  // ----------------------------------------------------------------- Lebenszyklus

  connectedCallback(): void {
    super.connectedCallback();
    this.ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? this.clientWidth;
      this.wide = w >= 1100;
    });
    this.ro.observe(this);
    window.addEventListener("beforeunload", this.beforeUnload);
    window.addEventListener("popstate", this.onPop);
    this.clockTimer = setInterval(() => (this.clock = Date.now()), 20_000);
  }

  disconnectedCallback(): void {
    clearInterval(this.clockTimer);
    this.ro?.disconnect();
    this.unsubStore?.();
    this.store?.disconnect();
    this.store = undefined;
    window.removeEventListener("beforeunload", this.beforeUnload);
    window.removeEventListener("popstate", this.onPop);
    super.disconnectedCallback();
  }

  private beforeUnload = (e: BeforeUnloadEvent): void => {
    if (this.dirty) e.preventDefault();
  };

  /** Zurück-Geste aus dem Editor mit ungespeicherten Änderungen: bleiben und rückfragen. */
  private onPop = (): void => {
    if (!(this.dirty || this.kept)) return; // ein Blatt ändert die Adresse nicht, das unterscheidet unten der Vergleich
    // this.route kommt von HA erst nach popstate – maßgeblich ist die neue Adresse
    const target = location.pathname;
    // Wir sind nach „zurück“ schon woanders: zurückspringen (Editor holt den aufbewahrten Entwurf) und fragen.
    const prev = this.pendingEditorPath || this.kept?.path || "";
    if (prev && target !== prev) {
      panelNavigate(prev);
      this.dialogs?.openDiscard(() => this.leave(() => panelNavigate(target)));
    }
  };
  private pendingEditorPath = "";
  /** Entwurf eines Editors, der durch „Zurück“ schon abgebaut wurde (HA ändert die Route vor unserem popstate). */
  private kept: (KeptDraft & { path: string }) | null = null;
  /** Nutzer hat „Verwerfen“ bestätigt: beim Abbau nichts aufbewahren. */
  private leaving = false;
  /** Adresse des Editors, in dem zuletzt ungespeicherte Änderungen entstanden. */
  private lastEditorPath = "";

  private leave(nav: () => void): void {
    this.leaving = true;
    this.kept = null;
    nav();
    setTimeout(() => {
      this.leaving = false;
      this.kept = null;
      if (!this.dirty) this.pendingEditorPath = "";
    }, 500);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("hass") && this.hass?.user?.is_admin) {
      if (!this.store) {
        this.store = new DecorStore(this.hass);
        this.unsubStore = this.store.onChange(() => (this.version += 1));
        void this.store.connect();
      } else {
        this.store.setHass(this.hass);
        const connected = this.hass.connected !== false;
        if (connected && !this.wasConnected) void this.store.connect(); // nach Reconnect (z. B. App aus dem Hintergrund) neu aufbauen
        this.wasConnected = connected;
      }
    }
  }

  /** `hass` ändert sich bei jedem Zustand in HA – wir rendern nur bei relevanten Änderungen neu. */
  protected shouldUpdate(changed: PropertyValues<this>): boolean {
    if (changed.size === 1 && changed.has("hass")) {
      const old = changed.get("hass") as Hass | undefined;
      if (!old) return true;
      return (
        old.language !== this.hass.language ||
        old.connected !== this.hass.connected ||
        old.user?.id !== this.hass.user?.id ||
        old.themes?.darkMode !== this.hass.themes?.darkMode
      );
    }
    return true;
  }

  // ----------------------------------------------------------------------- Kontext

  private fmt(): FormatCtx {
    const fmt = this.hass.locale?.time_format;
    return {
      lang: resolveLanguage(this.hass.language),
      tz: this.hass.config?.time_zone,
      hour12: fmt === "12" ? true : fmt === "24" ? false : undefined,
    };
  }

  private currentRoute(): Route {
    return parseRoute(this.route.path);
  }

  /** Backend-Stand mit lokal fortgeschriebener Zeit; gleiche Minute → gleiches Objekt (keine unnötigen Neuladungen). */
  private withClock<S extends { now: string }>(base: S): S {
    const minute = Math.floor(this.clock / 60_000);
    if (Date.parse(base.now) >= this.clock - 60_000) return base;
    if (this.clocked?.base === base && this.clocked.minute === minute) return this.clocked.state as S;
    const state = { ...base, now: new Date(this.clock).toISOString() };
    this.clocked = { base, minute, state };
    return state;
  }

  private makeCtx(): Ctx | null {
    const store = this.store;
    if (!store?.state) return null;
    const fmt = this.fmt();
    const t = makeTranslator(this.hass.language);
    const real = this.withClock(store.state);
    const state = this.demo ? demoState(real, real.now) : real;
    const api = this.demo ? demoApi(store, () => this.toast(t("tour.demo_note"))) : store.api;
    return {
      t,
      fmt,
      today: dayKey(state.now, fmt),
      hass: this.hass,
      api,
      state,
      narrow: !this.wide,
      userId: this.hass.user?.id ?? "",
      go: (route, opts) => this.go(route, opts),
      openDevice: (entityId, groupId) => (this.deviceTarget = { entityId, groupId }),
      toast: (text, kind) => this.toast(text, kind),
      run: async <T,>(p: Promise<T>, ok?: string) => {
        try {
          const res = await p;
          if (ok) this.toast(ok);
          return res;
        } catch (err) {
          const e = err as { code?: string; message?: string };
          const key = `error.${e.code ?? "error"}`;
          const text = t(key);
          // Bekannter Code: Klartext; bei Gerätekonflikt das „Gerät → Gruppe“ aus dem Backend anhängen
          const detail = e.code === "device_conflict" && e.message ? ` (${e.message})` : "";
          this.toast(text === key ? t("error.error") : text + detail, "error");
          return undefined;
        }
      },
      openSheet: (name) => (name === "tour" ? (this.tourOpen = true) : this.dialogs?.open(name)),
      seasonDialog: (kind, occasion) => void this.dialogs?.openSeason(kind, occasion),
      release: (p) => this.dialogs?.openRelease(p) ?? Promise.resolve(false),
      dirty: {
        set: (flag) => {
          this.dirty = flag;
          // nur Editor-Adressen merken (ein spätes change-Ereignis beim Abbau käme schon mit der neuen Adresse)
          if (flag && location.pathname.includes("/group/")) {
            this.pendingEditorPath = location.pathname;
            this.lastEditorPath = location.pathname;
          }
          else if (!this.kept) this.pendingEditorPath = "";
        },
        keep: (entry) => {
          if (!this.leaving && this.lastEditorPath) this.kept = { ...entry, path: this.lastEditorPath };
        },
        take: (groupId) => {
          const k = this.kept;
          if (!k || k.groupId !== groupId) return null;
          this.kept = null;
          return k;
        },
      },
    };
  }

  private toast(text: string, kind: "info" | "error" = "info"): void {
    const id = ++this.toastId;
    this.toasts = [...this.toasts, { id, text, kind }];
    setTimeout(() => (this.toasts = this.toasts.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }

  /** Geräte-Blatt geschlossen; kam es über den Deep-Link /device/<id>, zur Suche wechseln (sonst öffnet es sich neu). */
  private closeDevice(): void {
    this.deviceTarget = null;
    if (this.currentRoute().view === "device") this.go({ view: "search" }, { replace: true });
  }

  private go(route: Route, opts: { replace?: boolean } = {}): void {
    const doNav = (): void => panelNavigate(routePath(this.route.prefix || "/decor-scheduler", route), opts);
    if (this.dirty && this.currentRoute().view === "group") {
      this.dialogs?.openDiscard(() => this.leave(doNav));
      return;
    }
    doNav();
  }

  // ------------------------------------------------------------------------ Render

  protected updated(): void {
    const ctx = this.makeCtx();
    if (ctx && !this.tourChecked && !this.demo) {
      this.tourChecked = true;
      void ctx.api.tour().then((r) => { if (!r.seen) this.tourOpen = true; }).catch(() => undefined);
    }
    const route = this.currentRoute();
    const editor = this.shadowRoot?.querySelector<DsGroupEditor>("ds-group-editor");
    if (editor && route.view === "group" && route.id) editor.setGroup(route.id);
  }

  private tabs(): { view: Route["view"]; icon: string; key: string }[] {
    return [
      { view: "overview", icon: "overview", key: "nav.overview" },
      { view: "groups", icon: "group", key: "nav.groups" },
      { view: "search", icon: "search", key: "nav.search" },
      { view: "history", icon: "history", key: "nav.history" },
    ];
  }

  protected render(): unknown {
    if (!this.hass) return nothing;
    const t = makeTranslator(this.hass.language);
    const store = this.store;
    if (!this.hass.user?.is_admin) return html`<div class="center"><h2>${t("panel.admin_only")}</h2></div>`;
    if (!store || store.status === "loading") return html`<div class="center"><p class="muted">${t("common.loading")}</p></div>`;
    if (store.status === "error" || !store.state)
      return html`<div class="center"><h2>${t("panel.error")}</h2><p class="muted wrap">${store.error}</p><button class="btn primary" @click=${() => void store.connect()}>${t("panel.retry")}</button></div>`;
    const ctx = this.makeCtx();
    if (!ctx) return nothing;
    const route = this.currentRoute();
    const current = route.view === "group" ? "groups" : route.view === "device" ? "search" : route.view;
    const master = ctx.state.master;
    return html`<div class="shell" lang=${resolveLanguage(this.hass.language) === "pseudo" ? "en" : resolveLanguage(this.hass.language)}>
      ${this.demo ? html`<div class="demo">${t("tour.demo_banner")}</div>` : nothing}
      <header class="top">
        ${!this.wide ? html`<button class="icon-btn" aria-label=${t("panel.menu")} @click=${(e: Event) => toggleSidebar(e.currentTarget as HTMLElement)}>${icon("menu")}</button>` : nothing}
        <span class="title">${t("panel.title")}</span>
        <nav class="tabs" aria-label=${t("panel.title")}>
          ${this.tabs().map((x) => html`<button aria-current=${current === x.view ? "page" : "false"} data-tour=${`nav-${x.view}`} @click=${() => this.go({ view: x.view })}>${t(x.key)}</button>`)}
        </nav>
        <span class="grow" style="flex:1 1 auto"></span>
        <span class="sun">${this.sunText(t)}</span>
        <span class="searchfield"><button @click=${() => this.go({ view: "search" })}>${icon("search", true)}${t("search.short")}</button></span>
        <button class="chip ${master ? "" : "paused"}" data-tour="master" @click=${() => ctx.openSheet("master")} aria-label=${t("master.title")}>
          ${master ? html`<i></i><span class="chiptext">${t("master.running")}</span>` : html`${icon("pause", true)}<span class="chiptext">${t("master.paused")}</span>`}
        </button>
        <button class="icon-btn" data-tour="help" data-action="help" aria-label=${t("settings.tour")} @click=${() => (this.tourOpen = true)}>${icon("help")}</button>
        <button class="icon-btn" data-action="settings" data-tour="settings" aria-label=${t("settings.title")} @click=${() => ctx.openSheet("settings")}>${icon("more")}</button>
      </header>
      <main>${this.view(ctx, route)}</main>
      <nav class="bottom" aria-label=${t("panel.title")}>
        ${this.tabs().map(
          (x) => html`<button aria-current=${current === x.view ? "page" : "false"} data-tour=${`nav-${x.view}`} @click=${() => this.go({ view: x.view })}>
            <span class="pillbg">${icon(x.icon)}</span><span>${t(x.key)}</span>
          </button>`,
        )}
      </nav>
    </div>
    <ds-dialogs .ctx=${ctx}></ds-dialogs>
    <ds-device-sheet .ctx=${ctx} .target=${this.deviceTarget} @device-closed=${() => this.closeDevice()}></ds-device-sheet>
    ${this.tourOpen
      ? html`<ds-tour
          .ctx=${ctx}
          .host=${this}
          .goTo=${(r: Route) => this.tourGo(ctx, r)}
          .onFinish=${() => this.endTour()}
        ></ds-tour>`
      : nothing}
    <div class="toasts" role="status" aria-live="polite">${this.toasts.map((x) => html`<div class="toast ${x.kind}">${x.text}</div>`)}</div>`;
  }

  private view(ctx: Ctx, route: Route): unknown {
    switch (route.view) {
      case "groups":
        return html`<ds-groups .ctx=${ctx} ?wide=${this.wide}></ds-groups>`;
      case "search":
        return html`<ds-search .ctx=${ctx}></ds-search>`;
      case "history":
        return html`<ds-history .ctx=${ctx}></ds-history>`;
      case "group":
        return html`<ds-group-editor .ctx=${ctx}></ds-group-editor>`;
      case "device":
        queueMicrotask(() => {
          if (route.id && !this.deviceTarget) this.deviceTarget = { entityId: route.id };
        });
        return html`<ds-search .ctx=${ctx}></ds-search>`;
      default:
        return html`<ds-overview .ctx=${ctx}></ds-overview>`;
    }
  }

  private sunText(t: Ctx["t"]): unknown {
    const sun = this.hass.states["sun.sun"];
    const fmt = this.fmt();
    const up = sun?.attributes?.next_rising as string | undefined;
    const down = sun?.attributes?.next_setting as string | undefined;
    if (!up || !down) return "";
    return html`<span title=${t("edge.sunrise")}>☀ ↑ ${fmtTime(up, fmt)}</span>
      <span title=${t("edge.sunset")}>☀ ↓ ${fmtTime(down, fmt)}</span>`;
  }

  // ----------------------------------------------------------------------- Rundgang

  private tourGo(ctx: Ctx, r: Route): void {
    const real = this.store?.state;
    const empty = real ? Object.keys(real.groups).length === 0 : true;
    if (empty && !this.demo) this.demo = true; // Beispielgruppe im Vorführmodus (nicht gespeichert, schaltet nichts)
    const route = tourRoute(r, this.demo, real);
    panelNavigate(routePath(this.route.prefix || "/decor-scheduler", route));
    void ctx;
  }

  private endTour(): void {
    this.tourOpen = false;
    if (this.demo) {
      this.demo = false;
      panelNavigate(routePath(this.route.prefix || "/decor-scheduler", { view: "overview" }));
    }
  }
}

/** Vorführmodus: Schreibbefehle werden nicht gesendet; Lesebefehle liefern leere Antworten. */
function demoApi(store: DecorStore, note: () => void): DecorStore["api"] {
  return new Proxy(store.api, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as unknown;
      if (typeof value !== "function") return value;
      if (prop === "tour" || prop === "setHass") return value.bind(target);
      return async (): Promise<undefined> => {
        if (!["search", "explain", "deviceHistory", "history", "preview", "validate", "state"].includes(String(prop))) note();
        return undefined;
      };
    },
  });
}

declare global {
  interface HTMLElementTagNameMap {
    [TAG]: DecorSchedulerPanel;
  }
}
