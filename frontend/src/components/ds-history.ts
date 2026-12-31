import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-sheet";
import { historyText, historyTime, historyTone } from "../history-text";
import { dayKey, fmtDateLong } from "../format";
import { shared } from "../styles";
import type { HistoryEntry } from "../types";

/** Verlauf: chronologisch, Filter „nur Abweichungen“ und je Gruppe in einem Blatt. Getrennt vom HA-Logbuch. */
@customElement("ds-history")
export class DsHistory extends DsBase {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      .page {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
        max-width: 760px;
        margin: 0 auto;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li.entry {
        display: grid;
        grid-template-columns: 3.4rem 1fr;
        gap: 10px;
        padding: 10px 14px;
        border-top: 1px solid var(--ds-line);
      }
      li.entry:first-child {
        border-top: 0;
      }
      .dev {
        color: var(--ds-warn);
      }
      .hand {
        color: var(--ds-accent);
      }
      :is(.dev, .hand) b {
        color: var(--ds-text);
      }
      .daylabel {
        font-weight: 700;
        padding: 10px 14px;
        background: var(--ds-surface);
        border-radius: var(--ds-radius) var(--ds-radius) 0 0;
      }
    `,
  ];

  @state() private entries: HistoryEntry[] = [];
  @state() private onlyDev = false;
  @state() private groupId = "";
  @state() private configOnly = false;
  @state() private loaded = false;
  @state() private filterOpen = false;

  private seenState: unknown = null;
  private liveTimer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  disconnectedCallback(): void {
    clearTimeout(this.liveTimer);
    super.disconnectedCallback();
  }

  /** Live (Spez. 7): neuer Backend-Stand → Liste nachladen, ohne Neuladen der Seite. */
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("ctx") && this.ctx?.state !== this.seenState) {
      const first = this.seenState === null;
      this.seenState = this.ctx?.state;
      if (!first && this.loaded) {
        clearTimeout(this.liveTimer);
        this.liveTimer = setTimeout(() => void this.load(), 800);
      }
    }
  }

  protected firstUpdated(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    const n = ++this.seq;
    const res = await this.ctx.run(
      this.ctx.api.history({
        days: this.ctx.state.settings.history_days,
        limit: 500,
        only_deviations: this.onlyDev || undefined,
        config_only: this.configOnly || undefined,
        group_id: this.groupId || undefined,
      }),
    );
    if (n !== this.seq) return;
    if (res) this.entries = res.entries;
    this.loaded = true;
  }

  private name(e: HistoryEntry): string {
    const g = this.ctx.state.groups[e.group_id];
    if (!g) return "";
    const m = g.members.find((x) => x.id === e.member_id);
    return m ? m.decor_name || m.name || m.entity_id : g.name;
  }

  private renderFilter(): unknown {
    const { t, state: st } = this.ctx;
    return html`<ds-sheet id="filter" ?open=${this.filterOpen} heading=${t("history.filter")} closeLabel=${t("common.close")} @sheet-closed=${() => (this.filterOpen = false)}>
      ${this.filterOpen
        ? html`<div class="stack">
            <label class="cb"><input type="checkbox" .checked=${live(this.onlyDev)} @change=${(e: Event) => { this.onlyDev = (e.target as HTMLInputElement).checked; if (this.onlyDev) this.configOnly = false; void this.load(); }} /><span>${t("history.only_deviations")}</span></label>
            <label class="cb"><input type="checkbox" .checked=${live(this.configOnly)} @change=${(e: Event) => { this.configOnly = (e.target as HTMLInputElement).checked; if (this.configOnly) this.onlyDev = false; void this.load(); }} /><span>${t("history.config_only")}</span></label>
            <label class="field">
              ${t("history.group")}
              <select @change=${(e: Event) => { this.groupId = (e.target as HTMLSelectElement).value; void this.load(); }}>
                <option value="">${t("history.all_groups")}</option>
                ${st.group_order.map((id) => html`<option value=${id} ?selected=${this.groupId === id}>${st.groups[id]?.name}</option>`)}
              </select>
            </label>
          </div>`
        : nothing}
    </ds-sheet>`;
  }

  protected render(): unknown {
    const { t, fmt, state: st } = this.ctx;
    const list = this.entries.filter((e) => (this.configOnly ? e.kind === "config" : e.kind !== "config"));
    const days: { day: string; items: HistoryEntry[] }[] = [];
    for (const e of list) {
      const d = dayKey(e.time, fmt);
      const last = days[days.length - 1];
      if (last?.day === d) last.items.push(e);
      else days.push({ day: d, items: [e] });
    }
    const active = [st.groups[this.groupId]?.name, this.onlyDev && t("history.only_deviations"), this.configOnly && t("history.config_only")].filter(Boolean).join(" · ");
    return html`<div class="page">
      <div>
        <div class="page-head">
          <h1>${t("nav.history")}</h1>
          <button class="btn" data-action="filter" aria-haspopup="dialog" @click=${() => (this.filterOpen = true)}>${icon("filter", true)}${t("history.filter")}</button>
        </div>
        ${active ? html`<p class="small muted wrap">${active}</p>` : nothing}
      </div>
      ${days.map(
        (d) => html`<section class="card">
          <div class="daylabel">${fmtDateLong(`${d.day}T12:00:00Z`, { ...fmt, tz: "UTC" })}</div>
          <ul>
            ${d.items.map(
              (e) => html`<li class="entry">
                <time class="tnum"><b>${historyTime(e, fmt)}</b></time>
                <div class="wrap ${historyTone(e.kind)}">
                  <b>${this.name(e)}</b>${this.name(e) ? html`<br />` : nothing}${historyText(e, t)}
                </div>
              </li>`,
            )}
          </ul>
        </section>`,
      )}
      ${this.loaded && !days.length ? html`<p class="muted">${t("history.empty")}</p>` : nothing}
    </div>
    ${this.renderFilter()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-history": DsHistory;
  }
}
