import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { DEVIATIONS, historyText, historyTime } from "../history-text";
import { dayKey, fmtDateLong } from "../format";
import { shared } from "../styles";
import type { HistoryEntry } from "../types";

/** Verlauf: chronologisch, Filter „nur Abweichungen“ und je Gruppe. Getrennt vom HA-Logbuch. */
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
        gap: 14px;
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
      .daylabel {
        font-weight: 700;
        padding: 10px 14px;
        background: var(--ds-accent-soft);
        color: var(--ds-accent);
        border-radius: var(--ds-radius) var(--ds-radius) 0 0;
      }
    `,
  ];

  @state() private entries: HistoryEntry[] = [];
  @state() private onlyDev = false;
  @state() private groupId = "";
  @state() private configOnly = false;
  @state() private loaded = false;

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
    return html`<div class="page">
      <h1>${t("nav.history")}</h1>
      <details>
        <summary class="wrap" style="min-height:48px;padding:12px 0;cursor:pointer;color:var(--ds-accent)">
          ${[t("history.filter"), st.groups[this.groupId]?.name, this.onlyDev && t("history.only_deviations"), this.configOnly && t("history.config_only")].filter(Boolean).join(" · ")}
        </summary>
      <div class="seg" role="group" aria-label=${t("history.filter")}>
        <button class="btn chip" aria-pressed=${this.onlyDev} @click=${() => { this.onlyDev = !this.onlyDev; if (this.onlyDev) this.configOnly = false; void this.load(); }}>${t("history.only_deviations")}</button>
        <button class="btn chip" aria-pressed=${this.configOnly} @click=${() => { this.configOnly = !this.configOnly; if (this.configOnly) this.onlyDev = false; void this.load(); }}>${t("history.config_only")}</button>
      </div>
      <label class="field">
        ${t("history.group")}
        <select @change=${(e: Event) => { this.groupId = (e.target as HTMLSelectElement).value; void this.load(); }}>
          <option value="">${t("history.all_groups")}</option>
          ${st.group_order.map((id) => html`<option value=${id} ?selected=${this.groupId === id}>${st.groups[id]?.name}</option>`)}
        </select>
      </label>
      </details>
      ${days.map(
        (d) => html`<section class="card">
          <div class="daylabel">${fmtDateLong(`${d.day}T12:00:00Z`, { ...fmt, tz: "UTC" })}</div>
          <ul>
            ${d.items.map(
              (e) => html`<li class="entry">
                <time class="tnum"><b>${historyTime(e, fmt)}</b></time>
                <div class="wrap ${DEVIATIONS.has(e.kind) ? "dev" : ""}">
                  <b>${this.name(e)}</b>${this.name(e) ? html`<br />` : nothing}${historyText(e, t)}
                </div>
              </li>`,
            )}
          </ul>
        </section>`,
      )}
      ${this.loaded && !days.length ? html`<p class="muted">${t("history.empty")}</p>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-history": DsHistory;
  }
}
