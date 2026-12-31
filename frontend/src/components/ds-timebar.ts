import { css, html, LitElement, svg } from "lit";
import { customElement, property } from "lit/decorators.js";
import { shared } from "../styles";

export interface Span {
  from: number; // Minuten seit 0:00
  to: number;
}

/** 24-h-Leiste: Soll als Rahmen, Ist als Füllung, „Jetzt“-Linie, Marken. Reines SVG, keine Bibliothek. */
@customElement("ds-timebar")
export class DsTimebar extends LitElement {
  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      svg.bar {
        display: block;
        width: 100%;
        height: 34px;
        overflow: visible;
      }
      .axis {
        display: flex;
        justify-content: space-between;
        font-size: 0.75rem;
        line-height: 1.2;
        color: var(--ds-text2);
        font-variant-numeric: tabular-nums;
        padding: 0 1px;
      }
      .soll {
        fill: var(--ds-light-soft);
        stroke: var(--ds-light-line);
        stroke-width: 1.5;
      }
      .ist {
        fill: var(--ds-light);
        stroke: var(--ds-light-line); /* auf Hell hebt erst der Rand das Gold vom Plan ab */
        stroke-width: 1.5;
      }
      .track {
        fill: var(--ds-surface);
      }
      /* Die Leiste wird nur in der Breite gedehnt, die Linien sollen trotzdem überall gleich dick sein */
      :is(.soll, .ist, .tick, .now, .gap) {
        vector-effect: non-scaling-stroke;
      }
      .tick {
        stroke: var(--ds-line);
        stroke-width: 1;
      }
      .now {
        stroke: var(--ds-text);
        stroke-width: 2;
      }
      .gap {
        fill: none;
        stroke: var(--ds-warn);
        stroke-width: 2;
        stroke-dasharray: 2 3;
      }
      @media (forced-colors: active) {
        svg.bar {
          forced-color-adjust: none;
        }
        :is(.track, .soll) {
          fill: Canvas;
          stroke: CanvasText;
        }
        :is(.soll, .ist) {
          stroke: Highlight;
        }
        .ist {
          fill: Highlight;
        }
        :is(.tick, .now) {
          stroke: CanvasText;
        }
        .gap {
          stroke: GrayText;
        }
      }
    `,
  ];

  @property({ attribute: false }) soll: Span[] = [];
  @property({ attribute: false }) ist: Span[] = [];
  @property({ attribute: false }) gaps: Span[] = [];
  @property({ type: Number }) now: number | null = null;
  @property() label = "";

  protected render(): unknown {
    const x = (m: number): number => (Math.max(0, Math.min(1440, m)) / 1440) * 1000;
    const rect = (s: Span, cls: string, y: number, h: number): unknown =>
      svg`<rect class=${cls} x=${x(s.from)} y=${y} width=${Math.max(4, x(s.to) - x(s.from))} height=${h} rx="5"></rect>`;
    return html`<svg class="bar" viewBox="0 0 1000 34" preserveAspectRatio="none" role="img" aria-label=${this.label}>
        <rect class="track" x="0" y="8" width="1000" height="18" rx="6"></rect>
        ${[250, 500, 750].map((v) => svg`<line class="tick" x1=${v} x2=${v} y1="8" y2="26"></line>`)}
        ${this.soll.map((s) => rect(s, "soll", 7, 20))}
        ${this.ist.map((s) => rect(s, "ist", 10, 14))}
        ${this.gaps.map((s) => svg`<line class="gap" x1=${x(s.from)} x2=${x(s.to)} y1="17" y2="17"></line>`)}
        ${this.now === null ? "" : svg`<line class="now" x1=${x(this.now)} x2=${x(this.now)} y1="2" y2="32"></line>`}
      </svg>
      <div class="axis" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-timebar": DsTimebar;
  }
}
