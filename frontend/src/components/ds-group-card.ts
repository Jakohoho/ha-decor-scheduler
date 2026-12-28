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

/** Kopfzeile einer Gruppe: Anlass-Symbol, Name, Status, Zähler, nächste Schaltung. Antippen klappt die Geräte auf (`group-toggle`). */
@customElement("ds-group-head")
export class DsGroupHead extends DsBase {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      button.head {
        all: unset;
        box-sizing: border-box;
        width: 100%;
        min-height: 48px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px 16px 12px;
        cursor: pointer;
      }
      button.head:focus-visible {
        outline: 2px solid var(--ds-accent);
        outline-offset: -2px;
        border-radius: var(--ds-radius);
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
      .main {
        gap: 4px;
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .chev {
        display: grid;
        transition: transform 0.15s;
      }
      [aria-expanded="true"] .chev {
        transform: rotate(180deg);
      }
      @media (prefers-reduced-motion: reduce) {
        .chev {
          transition: none;
        }
      }
      .name {
        font-weight: 700;
        font-size: 1.0625rem;
      }
    `,
  ];

  @property({ attribute: false }) group!: GroupView;
  @property({ type: Boolean }) expanded = false;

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

    return html`<button class="head" aria-expanded=${this.expanded} @click=${() => this.dispatchEvent(new CustomEvent("group-toggle"))}>
      <span class="ic">${icon(OCCASION_ICONS[g.occasion] ?? "bulb")}</span>
      <span class="main">
        <span class="name group-accent wrap">${g.name}</span>
        <span class="small tone-${tone} wrap" data-tour="statusline"
          >${this.status()}${c.total ? html` · <span class="nb">${t("group.count_on", { on: c.on, total: c.total })}</span>` : nothing}${c.unreachable
            ? html` · ${t("group.unreachable", { n: c.unreachable })}`
            : nothing}</span
        >
        <span class="small muted wrap">${nextText}</span>
      </span>
      <span class="chev muted" aria-hidden="true">${icon("chevronDown")}</span>
    </button>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-group-head": DsGroupHead;
  }
}
