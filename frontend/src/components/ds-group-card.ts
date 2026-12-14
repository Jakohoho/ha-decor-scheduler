import { css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import { OCCASION_ICONS } from "../icons";
import { fmtWhen } from "../format";
import { groupCounts } from "../derive";
import { STATUS_TONE } from "../reasons";
import { shared } from "../styles";
import type { GroupView } from "../types";

/** Kopfzeile einer Gruppe: Anlass-Symbol, Name, Status, Zähler, nächste Schaltung. */
@customElement("ds-group-head")
export class DsGroupHead extends DsBase {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px 16px 12px;
      }
      .ic {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        background: var(--ds-accent-soft);
        color: var(--ds-accent);
        display: grid;
        place-items: center;
        flex: none;
      }
      button.main {
        all: unset;
        gap: 4px;
        flex: 1 1 auto;
        min-width: 0;
        min-height: 48px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        cursor: pointer;
      }
      button.main:focus-visible {
        outline: 2px solid var(--ds-accent);
        outline-offset: 2px;
        border-radius: 8px;
      }
      .name {
        font-weight: 700;
        font-size: 1.0625rem;
      }
    `,
  ];

  @property({ attribute: false }) group!: GroupView;
  @property({ type: Boolean }) link = false;

  private status(): string {
    const { t } = this.ctx;
    return t(`status.${this.group.status}`);
  }

  protected render(): unknown {
    const { t, fmt, today } = this.ctx;
    const g = this.group;
    const c = groupCounts(g);
    const tone = STATUS_TONE[g.status];
    const next = g.next_switch ? fmtWhen(g.next_switch, today, fmt) : null;
    const nextText = next ? t("group.next", { when: next.date ? `${next.date}\u00a0${next.time}` : next.time }) : t("group.next_none");

    return html`<div class="head">
      <span class="ic">${icon(OCCASION_ICONS[g.occasion] ?? "bulb")}</span>
      <button
        class="main"
        @click=${() => this.ctx.go({ view: "group", id: g.id })}
        aria-label=${t("group.open", { name: g.name })}
      >
        <span class="name group-accent wrap">${g.name}</span>
        <span class="small tone-${tone} wrap" data-tour="statusline"
          >${this.status()}${c.total ? html` · <span class="nb">${t("group.count_on", { on: c.on, total: c.total })}</span>` : nothing}${c.unreachable
            ? html` · ${t("group.unreachable", { n: c.unreachable })}`
            : nothing}</span
        >
        <span class="small muted wrap">${nextText}</span>
      </button>
      <span class="muted" aria-hidden="true">${icon("chevronRight")}</span>
    </div>`;
  }

}

declare global {
  interface HTMLElementTagNameMap {
    "ds-group-head": DsGroupHead;
  }
}
