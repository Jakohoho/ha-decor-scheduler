import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-sheet";
import { shared } from "../styles";
import type { Hass } from "../types";

export interface EntityHit {
  entity_id: string;
  name: string;
}

/** Anzeigename einer Entität; ohne (oder mit leerem) Namen die Entity-ID. */
export function entityName(states: Hass["states"], entityId: string): string {
  return String(states[entityId]?.attributes["friendly_name"] ?? "").trim() || entityId;
}

/** So viele Treffer stehen höchstens im Blatt, der Rest über die Suche. */
export const MAX_HITS = 50;

/** Entitäten der erlaubten Domänen nach Name; alle Suchwörter müssen in Name oder Entity-ID vorkommen (rein, testbar). */
export function findEntities(states: Hass["states"], domains: readonly string[], query: string, lang: string): EntityHit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return Object.values(states)
    .filter((x) => domains.includes(x.entity_id.split(".")[0] ?? ""))
    .map((x) => ({ entity_id: x.entity_id, name: entityName(states, x.entity_id) }))
    .filter((x) => words.every((w) => `${x.name} ${x.entity_id}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, lang) || a.entity_id.localeCompare(b.entity_id));
}

/** Entität auswählen (Blatt mit Suche), z. B. als Anwesenheitsquelle. Meldet `entity-picked` und `picker-closed`. */
@customElement("ds-entity-picker")
export class DsEntityPicker extends DsBase {
  static styles = [
    shared,
    css`
      ul {
        list-style: none;
        margin: 12px 0 0;
        padding: 0;
      }
      li + li {
        border-top: 1px solid var(--ds-line);
      }
      li button {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 56px;
        padding: 8px 4px;
        border: 0;
        background: transparent;
        text-align: start;
      }
      li button[disabled] {
        opacity: 0.6;
        cursor: default;
      }
    `,
  ];

  @property({ type: Boolean }) open = false;
  @property() heading = "";
  @property({ attribute: false }) domains: readonly string[] = [];
  /** Schon verwendet: sichtbar, aber nicht noch einmal wählbar. */
  @property({ attribute: false }) used: ReadonlySet<string> = new Set();
  @state() private query = "";

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("open") && this.open) this.query = "";
  }

  close(): void {
    this.shadowRoot?.querySelector("ds-sheet")?.close();
  }

  protected render(): unknown {
    const { t, hass, fmt } = this.ctx;
    const found = this.open ? findEntities(hass.states, this.domains, this.query, fmt.lang === "pseudo" ? "en" : fmt.lang) : [];
    const hits = [...found.filter((x) => this.used.has(x.entity_id)), ...found.filter((x) => !this.used.has(x.entity_id))]; // Gewähltes zuerst
    return html`<ds-sheet ?open=${this.open} heading=${this.heading} closeLabel=${t("common.close")} full @sheet-closed=${(e: Event) => {
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent("picker-closed"));
    }}>
      ${this.open
        ? html`<label class="field"><span class="sr">${t("presence.search")}</span>
              <input type="search" .value=${this.query} placeholder=${t("presence.search")} @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)} /></label>
            ${hits.length
              ? html`<ul>${hits.slice(0, MAX_HITS).map((x) => this.row(x))}</ul>`
              : html`<p class="muted" style="margin-top:12px" role="status">${t("search.none")}</p>`}
            ${hits.length > MAX_HITS ? html`<p class="small muted wrap" style="margin-top:12px">${t("presence.more", { n: hits.length - MAX_HITS })}</p>` : nothing}`
        : nothing}
    </ds-sheet>`;
  }

  private row(x: EntityHit): unknown {
    const used = this.used.has(x.entity_id);
    return html`<li><button data-entity=${x.entity_id} ?disabled=${used} @click=${() => this.dispatchEvent(new CustomEvent<string>("entity-picked", { detail: x.entity_id }))}>
      <span class="grow"><b class="wrap">${x.name}</b><br /><span class="small muted wrap">${x.entity_id}</span></span>
      ${used ? icon("check") : icon("plus")}
    </button></li>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-entity-picker": DsEntityPicker;
  }
}
