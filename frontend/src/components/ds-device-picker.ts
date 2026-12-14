import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { DsBase } from "./base";
import "./ds-sheet";
import { shared } from "../styles";
import type { SearchResult } from "../types";

export type PickAction = "add" | "move" | "replace";

export interface DevicePick {
  result: SearchResult;
  action: PickAction;
}

/** Was ein Suchtreffer im Auswahlblatt anbietet (rein, testbar). */
export function pickOffer(
  r: SearchResult,
  mode: "add" | "replace",
  groupId: string,
  have: ReadonlySet<string>,
  replacing?: string,
): { kind: "mine" | "locked" | "busy" | "move" | "add" | "replace" | "self"; group?: string } {
  const active = r.assignments.find((a) => !a.archived);
  if (mode === "replace") {
    if (r.entity_id === replacing) return { kind: "self" };
    if (r.blocked_by_groups.length) return { kind: "locked" };
    // Ersetzen: das neue Gerät darf in keiner aktiven Gruppe stecken (Backend lehnt sonst ab)
    if (active || have.has(r.entity_id)) return { kind: "busy", group: active?.group_name };
    return { kind: "replace" };
  }
  if (have.has(r.entity_id)) return { kind: "mine" };
  if (r.blocked_by_groups.length) return { kind: "locked" };
  if (active && active.group_id !== groupId) return { kind: "move", group: active.group_name };
  return { kind: "add" };
}

/** Geräteauswahl (Blatt mit Suche): Hinzufügen / „hierher verschieben“ / Ersetzen. */
@customElement("ds-device-picker")
export class DsDevicePicker extends DsBase {
  static styles = [
    shared,
    css`
      .lock {
        opacity: 0.6;
      }
      .picker-res {
        display: flex;
        gap: 10px;
        align-items: center;
        padding: 8px 0;
        border-top: 1px solid var(--ds-line);
      }
    `,
  ];

  @property({ type: Boolean }) open = false;
  @property() mode: "add" | "replace" = "add";
  @property() groupId = "";
  @property() heading = "";
  /** Entity-IDs, die schon in dieser Gruppe (Entwurf) stecken. */
  @property({ attribute: false }) have: ReadonlySet<string> = new Set();
  /** Beim Ersetzen: das bisherige Gerät. */
  @property() replacing = "";
  @state() private query = "";
  @state() private results: SearchResult[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("open") && this.open) {
      this.query = "";
      this.results = [];
      void this.search();
    }
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  close(): void {
    this.shadowRoot?.querySelector("ds-sheet")?.close();
  }

  private async search(): Promise<void> {
    const n = ++this.seq;
    const res = await this.ctx.run(this.ctx.api.search(this.query, 40));
    if (res && n === this.seq) this.results = res.results;
  }

  private pick(result: SearchResult, action: PickAction): void {
    this.dispatchEvent(new CustomEvent<DevicePick>("device-picked", { detail: { result, action } }));
  }

  protected render(): unknown {
    const { t } = this.ctx;
    return html`<ds-sheet id="picker" ?open=${this.open} heading=${this.heading} closeLabel=${t("common.close")} full @sheet-closed=${(e: Event) => {
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent("picker-closed"));
    }}>
      ${this.open
        ? html`${this.mode === "replace" ? html`<p class="small muted wrap" style="margin-bottom:10px">${t("replace.hint")}</p>` : nothing}
            <label class="field"><span class="sr">${t("search.placeholder")}</span>
              <input type="search" .value=${this.query} placeholder=${t("search.placeholder")} @input=${(e: Event) => {
                this.query = (e.target as HTMLInputElement).value;
                clearTimeout(this.timer);
                this.timer = setTimeout(() => void this.search(), 200);
              }} /></label>
            ${this.results.map((r) => this.row(r))}`
        : nothing}
    </ds-sheet>`;
  }

  private row(r: SearchResult): unknown {
    const { t } = this.ctx;
    const offer = pickOffer(r, this.mode, this.groupId, this.have, this.replacing);
    const active = r.assignments.find((a) => !a.archived);
    const dim = offer.kind === "locked" || offer.kind === "busy" || offer.kind === "self";
    return html`<div class="picker-res ${dim ? "lock" : ""}" data-entity=${r.entity_id}>
      <div class="grow"><b class="wrap">${r.name ?? r.entity_id}</b>
        <div class="small muted wrap">${[r.area ?? "", r.entity_id].filter(Boolean).join(" · ")}</div>
        ${active ? html`<div class="small wrap" style="color:var(--ds-accent)">${active.group_name}</div>` : nothing}
        ${offer.kind === "locked" ? html`<div class="small tone-warn wrap">${t("search.blocked_by_groups")}</div>` : nothing}
        ${offer.kind === "busy" ? html`<div class="small tone-warn wrap">${t("replace.busy")}</div>` : nothing}</div>
      ${offer.kind === "mine"
        ? html`<span class="pill">${t("editor.already_here")}</span>`
        : offer.kind === "self"
          ? html`<span class="pill">${t("replace.self")}</span>`
          : offer.kind === "move"
            ? html`<button class="btn" @click=${() => this.pick(r, "move")}>${t("editor.move_here")}</button>`
            : offer.kind === "add"
              ? html`<button class="btn primary" @click=${() => this.pick(r, "add")}>${t("editor.add")}</button>`
              : offer.kind === "replace"
                ? html`<button class="btn primary" @click=${() => this.pick(r, "replace")}>${t("replace.do")}</button>`
                : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-device-picker": DsDevicePicker;
  }
}
