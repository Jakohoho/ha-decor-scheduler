import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import { shared } from "../styles";
import type { Route } from "../nav";

export interface TourStep {
  key: string;
  view: Route;
  /** CSS-Selektor des Ankers (durch Shadow-DOMs hindurch gesucht); ohne Anker steht die Karte in der Mitte. */
  anchor?: string;
}

export const SHORT_TOUR: TourStep[] = [
  { key: "overview", view: { view: "overview" } },
  { key: "statusline", view: { view: "overview" }, anchor: "[data-tour=statusline]" },
  { key: "automation", view: { view: "groups" }, anchor: "[data-tour=automation]" },
  { key: "search", view: { view: "overview" }, anchor: "[data-tour=nav-search]" },
  { key: "help", view: { view: "overview" }, anchor: "[data-tour=help]" },
];

export const LONG_TOUR: TourStep[] = [
  { key: "overview", view: { view: "overview" } },
  { key: "statusline", view: { view: "overview" }, anchor: "[data-tour=statusline]" },
  { key: "timebar", view: { view: "overview" }, anchor: "[data-tour=timebar]" },
  { key: "temporary", view: { view: "overview" }, anchor: "[data-tour=manual]" },
  { key: "manual", view: { view: "overview" } },
  { key: "automation", view: { view: "groups" }, anchor: "[data-tour=automation]" },
  { key: "groups", view: { view: "groups" }, anchor: "[data-tour=nav-groups]" },
  { key: "season", view: { view: "groups" }, anchor: "[data-tour=season]" },
  { key: "archive", view: { view: "groups" }, anchor: "[data-tour=archive]" },
  { key: "editor", view: { view: "group", id: "demo-group" }, anchor: "[data-tour=editor-blocks]" },
  { key: "names", view: { view: "group", id: "demo-group" } },
  { key: "search", view: { view: "overview" }, anchor: "[data-tour=nav-search]" },
  { key: "history", view: { view: "overview" }, anchor: "[data-tour=nav-history]" },
  { key: "dashboard", view: { view: "overview" }, anchor: "[data-tour=help]" },
];

/** Findet das erste sichtbare Element, das `selector` erfüllt, auch in verschachtelten Shadow-DOMs. */
export function deepQuery(root: ParentNode, selector: string): Element | null {
  // Startet die Suche an einem Element mit eigenem Shadow-DOM (z. B. dem Panel), zuerst dort suchen
  const own = (root as Element).shadowRoot;
  if (own) {
    const found = deepQuery(own, selector);
    if (found) return found;
  }
  // Reiter gibt es doppelt (oben am PC, unten am Handy), einer davon ist immer ausgeblendet
  const direct = [...root.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0);
  if (direct) return direct;
  for (const el of root.querySelectorAll("*")) {
    const sr = (el as HTMLElement).shadowRoot;
    if (sr) {
      const found = deepQuery(sr, selector);
      if (found) return found;
    }
  }
  return null;
}

/** Einführung: Idee in drei Karten, dann kurzer oder ausführlicher Rundgang mit Hinweisen auf der echten Oberfläche. */
@customElement("ds-tour")
export class DsTour extends DsBase {
  static styles = [
    shared,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 50;
        display: block;
      }
      .scrim {
        position: absolute;
        inset: 0;
        background: rgb(8 12 30 / 0.5);
      }
      .spot {
        position: absolute;
        border-radius: 12px;
        box-shadow: 0 0 0 9999px rgb(8 12 30 / 0.55);
        pointer-events: none;
        outline: 3px solid var(--ds-accent);
      }
      .card {
        position: absolute;
        background: var(--ds-card-solid);
        color: var(--ds-text);
        border-radius: var(--ds-radius);
        padding: 18px;
        width: min(420px, calc(100vw - 24px));
        box-shadow: 0 12px 40px rgb(0 0 0 / 0.35);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .center {
        inset-inline-start: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
      }
      .dots {
        display: flex;
        gap: 6px;
        justify-content: center;
      }
      .dots i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ds-line);
      }
      .dots i.on {
        background: var(--ds-accent);
      }
      .actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
    `,
  ];

  @property({ attribute: false }) host!: HTMLElement;
  /** Wird für Navigation und Beenden gesetzt. */
  @property({ attribute: false }) goTo!: (r: Route) => void;
  @property({ attribute: false }) onFinish!: () => void;
  @state() private phase: "intro" | "choose" | "tour" = "intro";
  @state() private card = 0;
  @state() private steps: TourStep[] = [];
  @state() private index = 0;
  @state() private rect: DOMRect | null = null;

  private onResize = (): void => this.measure();

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("resize", this.onResize);
  }

  disconnectedCallback(): void {
    clearTimeout(this.retry);
    window.removeEventListener("resize", this.onResize);
    super.disconnectedCallback();
  }

  private start(steps: TourStep[]): void {
    this.steps = steps;
    this.index = 0;
    this.phase = "tour";
    this.enter();
  }

  private enter(): void {
    const step = this.steps[this.index];
    if (!step) return;
    this.goTo(step.view);
    setTimeout(() => this.measure(), 450);
  }

  private retry: ReturnType<typeof setTimeout> | undefined;

  private measure(attempt = 0): void {
    clearTimeout(this.retry);
    const step = this.steps[this.index];
    if (this.phase !== "tour" || !step?.anchor) {
      this.rect = null;
      return;
    }
    const el = deepQuery(this.host, step.anchor);
    const details = el?.closest("details");
    if (details) details.open = true;
    el?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    const r = el?.getBoundingClientRect();
    this.rect = r && r.width > 0 && r.height > 0 ? r : null;
    // Ansicht (z. B. Editor) noch im Aufbau: kurz nachfassen
    if (!this.rect && attempt < 6) this.retry = setTimeout(() => this.measure(attempt + 1), 250);
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("index") || changed.has("phase")) this.measure();
  }

  private finish(): void {
    void this.ctx.api.tour(true).catch(() => undefined);
    this.onFinish();
  }

  private cardStyle(): string {
    const r = this.rect;
    if (!r) return "";
    const below = r.bottom + 12;
    const fitsBelow = below + 230 < window.innerHeight;
    const fitsAbove = r.top - 12 - 230 >= 8;
    // großer Anker (z. B. alle Editor-Blöcke): Karte unten, damit sein Anfang sichtbar bleibt
    const top = fitsBelow ? below : fitsAbove ? r.top - 12 - 230 : Math.max(8, window.innerHeight - 250);
    const left = Math.max(12, Math.min(window.innerWidth - 12 - Math.min(420, window.innerWidth - 24), r.left));
    return `top:${top}px;inset-inline-start:${left}px;`;
  }

  protected render(): unknown {
    const { t } = this.ctx;
    if (this.phase === "intro") {
      const cards = ["idea1", "idea2", "idea3"] as const;
      const key = cards[this.card] ?? "idea1";
      const last = this.card === cards.length - 1;
      return html`<div class="scrim"></div>
        <div class="card center" role="dialog" aria-modal="true" aria-label=${t("tour.title")}>
          <h2 class="wrap">${t(`tour.${key}_title`)}</h2>
          <p class="wrap">${t(`tour.${key}`)}</p>
          <div class="dots">${cards.map((_, i) => html`<i class=${i === this.card ? "on" : ""}></i>`)}</div>
          <div class="actions">
            <button class="btn ghost" @click=${() => this.finish()}>${t("tour.later")}</button>
            ${this.card > 0 ? html`<button class="btn" @click=${() => (this.card -= 1)}>${t("common.back")}</button>` : nothing}
            <button class="btn primary" @click=${() => (last ? (this.phase = "choose") : (this.card += 1))}>${t("common.next")}</button>
          </div>
        </div>`;
    }
    if (this.phase === "choose") {
      return html`<div class="scrim"></div>
        <div class="card center" role="dialog" aria-modal="true" aria-label=${t("tour.choose")}>
          <h2 class="wrap">${t("tour.choose")}</h2>
          <button class="btn primary" @click=${() => this.start(SHORT_TOUR)}>${t("tour.short")}</button>
          <button class="btn" @click=${() => this.start(LONG_TOUR)}>${t("tour.long")}</button>
          <button class="btn ghost" @click=${() => this.finish()}>${t("tour.later")}</button>
        </div>`;
    }
    const step = this.steps[this.index];
    if (!step) return nothing;
    const r = this.rect;
    const last = this.index === this.steps.length - 1;
    return html`${r
        ? html`<div class="spot" style="top:${r.top - 6}px;left:${r.left - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>`
        : html`<div class="scrim"></div>`}
      <div class="card ${r ? "" : "center"}" style=${this.cardStyle()} role="dialog" aria-modal="true" aria-label=${t("tour.title")}>
        <span class="small muted">${t("tour.step", { n: this.index + 1, total: this.steps.length })}</span>
        <h2 class="wrap">${t(`tour.s_${step.key}_title`)}</h2>
        <p class="wrap">${t(`tour.s_${step.key}`)}</p>
        <div class="actions">
          <button class="btn ghost" @click=${() => this.finish()}>${icon("close", true)}${t("tour.end")}</button>
          ${this.index > 0 ? html`<button class="btn" @click=${() => { this.index -= 1; this.enter(); }}>${t("common.back")}</button>` : nothing}
          <button class="btn primary" @click=${() => (last ? this.finish() : (this.index += 1, this.enter()))}>${last ? t("tour.done") : t("common.next")}</button>
        </div>
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-tour": DsTour;
  }
}
