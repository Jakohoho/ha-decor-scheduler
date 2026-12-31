import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { shared } from "../styles";
import type { Translate } from "../i18n";
import type { Edge } from "../types";

/** Stepper „− | 30 min | +“ (statt Tippen, Spezifikation 8.4). */
@customElement("ds-stepper")
export class DsStepper extends LitElement {
  static styles = [
    shared,
    css`
      :host {
        display: inline-flex;
      }
      .st {
        display: inline-flex;
        align-items: center;
        border: 1px solid var(--ds-outline);
        border-radius: 24px;
        background: var(--ds-card);
      }
      .st button {
        width: 48px;
        height: 48px;
        border: 0;
        background: transparent;
        font-size: 1.25rem;
        border-radius: 50%;
      }
      .v {
        min-width: 4.5rem;
        text-align: center;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
    `,
  ];
  @property({ type: Number }) value = 0;
  @property({ type: Number }) min = 0;
  @property({ type: Number }) max = 1440;
  @property({ type: Number }) step = 5;
  @property() unit = "";
  @property({ attribute: false }) display?: (v: number) => string;
  @property() decLabel = "−";
  @property() incLabel = "+";

  private set(v: number): void {
    const next = Math.max(this.min, Math.min(this.max, v));
    if (next !== this.value) this.dispatchEvent(new CustomEvent("value-changed", { detail: next, bubbles: true, composed: true }));
  }

  protected render(): unknown {
    return html`<div class="st" role="group">
      <button type="button" aria-label=${this.decLabel} @click=${() => this.set(this.value - this.step)}>−</button>
      <span class="v">${this.display ? this.display(this.value) : `${this.value}\u00a0${this.unit}`}</span>
      <button type="button" aria-label=${this.incLabel} @click=${() => this.set(this.value + this.step)}>+</button>
    </div>`;
  }
}

/** Zeitpunkt: feste Uhrzeit oder Sonnenaufgang/-untergang ± Minuten; optional frühestens/spätestens (Erweitert). */
@customElement("ds-edge")
export class DsEdge extends LitElement {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      .grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      select {
        width: auto;
        min-width: 9rem;
      }
      input[type="time"] {
        width: auto;
      }
    `,
  ];
  @property({ attribute: false }) edge!: Edge;
  @property({ attribute: false }) t!: Translate;
  @property({ type: Boolean }) advanced = false;
  @property() label = "";

  private emit(edge: Edge): void {
    this.dispatchEvent(new CustomEvent("edge-changed", { detail: edge, bubbles: true, composed: true }));
  }

  private kind(): string {
    return this.edge.type === "sun" ? (this.edge.event ?? "sunset") : "time";
  }

  private setKind(kind: string): void {
    const keep = { not_before: this.edge.not_before ?? null, not_after: this.edge.not_after ?? null };
    if (kind === "time") this.emit({ type: "time", time: this.edge.time ?? "18:00", ...keep });
    else this.emit({ type: "sun", event: kind as "sunrise" | "sunset", offset_min: this.edge.offset_min ?? 0, ...keep });
  }

  protected render(): unknown {
    const t = this.t;
    const e = this.edge;
    return html`<div class="grid" role="group" aria-label=${this.label}>
        <select aria-label=${this.label} .value=${this.kind()} @change=${(ev: Event) => this.setKind((ev.target as HTMLSelectElement).value)}>
          <option value="time" ?selected=${this.kind() === "time"}>${t("edge.time")}</option>
          <option value="sunrise" ?selected=${this.kind() === "sunrise"}>${t("edge.sunrise")}</option>
          <option value="sunset" ?selected=${this.kind() === "sunset"}>${t("edge.sunset")}</option>
        </select>
        ${e.type === "time"
          ? html`<input type="time" aria-label=${t("edge.clock")} .value=${(e.time ?? "00:00").slice(0, 5)} @change=${(ev: Event) => this.emit({ ...e, time: (ev.target as HTMLInputElement).value })} />`
          : html`<ds-stepper
              .value=${e.offset_min ?? 0}
              .min=${-240}
              .max=${240}
              .step=${5}
              unit="min"
              decLabel=${t("common.minus5")}
              incLabel=${t("common.plus5")}
              @value-changed=${(ev: CustomEvent<number>) => this.emit({ ...e, offset_min: ev.detail })}
            ></ds-stepper>`}
      </div>
      ${this.advanced && e.type === "sun"
        ? html`<div class="grid" style="margin-top:8px">
            <label class="field">${t("edge.not_before")}<input type="time" .value=${e.not_before?.slice(0, 5) ?? ""} @change=${(ev: Event) => this.emit({ ...e, not_before: (ev.target as HTMLInputElement).value || null })} /></label>
            <label class="field">${t("edge.not_after")}<input type="time" .value=${e.not_after?.slice(0, 5) ?? ""} @change=${(ev: Event) => this.emit({ ...e, not_after: (ev.target as HTMLInputElement).value || null })} /></label>
          </div>`
        : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-stepper": DsStepper;
    "ds-edge": DsEdge;
  }
}
