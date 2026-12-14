import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-sheet";
import { decisionLine } from "../reasons";
import { shared } from "../styles";
import type { SearchResult } from "../types";

/** Suche (Entwurf C): Gerät finden, Zuordnung sehen, Statuszeile direkt im Treffer, „Zu Gruppe …“ / „hierher verschieben“. */
@customElement("ds-search")
export class DsSearch extends DsBase {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
        max-width: 760px;
        margin: 0 auto;
      }
      .searchbox {
        position: relative;
      }
      .searchbox svg {
        position: absolute;
        inset-inline-start: 12px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--ds-text2);
      }
      .searchbox input {
        padding-inline-start: 44px;
        min-height: 56px;
        font-size: 1.125rem;
        border: 2px solid var(--ds-accent);
      }
      h3.sec {
        font-size: 0.75rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ds-text2);
        margin-top: 6px;
      }
      .hit {
        padding: 14px 16px;
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: flex-start;
      }
      button.hitmain {
        all: unset;
        flex: 1 1 12rem;
        min-width: 0;
        cursor: pointer;
        min-height: 48px;
        display: block;
      }
      button.hitmain:focus-visible {
        outline: 2px solid var(--ds-accent);
        border-radius: 8px;
      }
    `,
  ];

  @state() private query = "";
  @state() private results: SearchResult[] = [];
  @state() private searched = false;
  @state() private target: SearchResult | null = null;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected firstUpdated(): void {
    this.shadowRoot?.querySelector("input")?.focus({ preventScroll: true });
    void this.run();
  }

  private seenState: unknown = null;
  private liveTimer: ReturnType<typeof setTimeout> | undefined;

  /** Live (Spez. 7): neuer Backend-Stand → Liste nachladen, ohne Neuladen der Seite. */
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("ctx") && this.ctx?.state !== this.seenState) {
      const first = this.seenState === null;
      this.seenState = this.ctx?.state;
      if (!first && this.searched) {
        clearTimeout(this.liveTimer);
        this.liveTimer = setTimeout(() => void this.run(), 800);
      }
    }
  }

  private input(value: string): void {
    this.query = value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), 180);
  }

  private async run(): Promise<void> {
    const n = ++this.seq;
    const res = await this.ctx.run(this.ctx.api.search(this.query, 60));
    if (n !== this.seq || !res) return;
    this.results = res.results;
    this.searched = true;
  }

  private lineCtx() {
    return { t: this.ctx.t, fmt: this.ctx.fmt, today: this.ctx.today };
  }

  private hit(r: SearchResult): unknown {
    const { t } = this.ctx;
    const active = r.assignments.find((a) => !a.archived);
    const archived = r.assignments.filter((a) => a.archived);
    const name = active?.decor_name || r.name || r.entity_id;
    return html`<div class="card hit">
      <span style="color:var(--ds-accent)">${icon(r.domain === "light" ? "bulb" : "plug")}</span>
      <button class="hitmain" @click=${() => this.ctx.openDevice(r.entity_id, active?.group_id)} aria-label=${t("device.open", { name })}>
        <b class="wrap">${name}</b>
        <div class="small muted wrap">${[r.name && r.name !== name ? r.name : "", r.area ?? "", r.entity_id].filter(Boolean).join(" · ")}</div>
        ${active ? html`<div class="small wrap" style="color:var(--ds-accent)"><b>${active.group_name}</b></div>` : nothing}
        ${r.line ? html`<div class="small wrap tone-muted">${decisionLine(r.line, this.lineCtx())}</div>` : nothing}
        ${!active && archived.length ? html`<div class="small muted wrap">${t("search.only_archive", { group: archived.map((a) => a.group_name).join(", ") })}</div>` : nothing}
        ${active && archived.length ? html`<div class="small muted wrap">${t("search.also_archive", { group: archived.map((a) => a.group_name).join(", ") })}</div>` : nothing}
        ${r.blocked_by_groups.length ? html`<div class="small tone-warn wrap">${t("search.blocked_by_groups")}</div>` : nothing}
        ${!r.exists ? html`<div class="small tone-error">${t("notice.missing", { device: r.entity_id, group: "" })}</div>` : nothing}
      </button>
      ${!active && r.exists && !r.blocked_by_groups.length ? html`<button class="btn" @click=${() => (this.target = r)}>${t("search.to_group")}</button>` : nothing}
    </div>`;
  }

  protected render(): unknown {
    const { t } = this.ctx;
    const active = this.results.filter((r) => r.assignments.some((a) => !a.archived));
    const arch = this.results.filter((r) => !r.assignments.some((a) => !a.archived) && r.assignments.length);
    const free = this.results.filter((r) => !r.assignments.length);
    return html`<div class="page">
      <h1>${t("search.title")}</h1>
      <label class="searchbox">
        <span class="sr">${t("search.placeholder")}</span>
        ${icon("search")}
        <input type="search" .value=${this.query} placeholder=${t("search.placeholder")} autocomplete="off" @input=${(e: Event) => this.input((e.target as HTMLInputElement).value)} />
      </label>
      <p class="muted small">${t("search.hint")}</p>
      ${active.length ? html`<h3 class="sec">${t("search.active")}</h3>${active.map((r) => this.hit(r))}` : nothing}
      ${arch.length ? html`<h3 class="sec">${t("search.archive")}</h3>${arch.map((r) => this.hit(r))}` : nothing}
      ${free.length ? html`<h3 class="sec">${t("search.free")}</h3>${free.map((r) => this.hit(r))}` : nothing}
      ${this.searched && !this.results.length ? html`<p class="muted">${t("search.none")}</p>` : nothing}
    </div>
    ${this.renderAssign()}`;
  }

  private renderAssign(): unknown {
    const { t, state: st } = this.ctx;
    const r = this.target;
    return html`<ds-sheet id="assign" ?open=${!!r} heading=${t("search.to_group")} closeLabel=${t("common.close")} @sheet-closed=${() => (this.target = null)}>
      ${r
        ? html`<div class="stack">
            <p class="wrap">${t("search.assign_text", { device: r.name ?? r.entity_id })}</p>
            ${st.group_order.map((id) => st.groups[id]).filter((g) => !!g).map(
              (g) => html`<button class="btn" @click=${() => void this.assign(r, g?.id ?? "")}>${g?.name}</button>`,
            )}
          </div>`
        : nothing}
    </ds-sheet>`;
  }

  private async assign(r: SearchResult, groupId: string): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.memberAdd({ group_id: groupId, entity_id: r.entity_id }), this.ctx.t("toast.added"));
    this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#assign")?.close();
    if (res) void this.run();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-search": DsSearch;
  }
}
