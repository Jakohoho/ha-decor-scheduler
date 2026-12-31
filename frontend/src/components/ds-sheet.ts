import { css, html, LitElement, type PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { icon } from "./icon";
import { shared } from "../styles";

let counter = 0;

/**
 * Blatt: am Handy von unten (volle Breite), am PC mittig. Natives `<dialog>`.
 * Jedes Blatt bekommt einen eigenen Verlaufseintrag, damit die Zurück-Geste zuerst das Blatt schließt
 * (Spezifikation 8.4).
 */
@customElement("ds-sheet")
export class DsSheet extends LitElement {
  static styles = [
    shared,
    css`
      dialog {
        padding: 0;
        border: 0;
        background: var(--ds-card-solid);
        color: var(--ds-text);
        max-width: 100vw;
        width: min(560px, 100vw);
        max-height: min(92vh, 100dvh);
        border-radius: var(--ds-radius) var(--ds-radius) 0 0;
        margin: auto auto 0;
        overflow: hidden;
        box-shadow: 0 -8px 30px rgb(0 0 0 / 0.25);
      }
      dialog.full {
        height: min(92vh, 100dvh);
      }
      dialog::backdrop {
        background: rgb(8 12 30 / 0.45);
      }
      @media (min-width: 700px) {
        dialog {
          margin: auto;
          border-radius: var(--ds-radius);
        }
        dialog.wide {
          width: min(760px, 100vw);
        }
      }
      .box {
        display: flex;
        flex-direction: column;
        max-height: inherit;
        height: 100%;
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 8px 8px 20px;
        border-bottom: 1px solid var(--ds-line);
      }
      header h2 {
        flex: 1 1 auto;
        min-width: 0;
      }
      .body {
        overflow: auto;
        padding: 16px 20px;
        flex: 1 1 auto;
        padding-bottom: calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
      }
      footer {
        padding: 12px 20px calc(12px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
        border-top: 1px solid var(--ds-line);
      }
      /* Alle Knöpfe stecken in einer Hülle, deshalb hier statt am <footer> */
      ::slotted([slot="footer"]) {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) open = false;
  @property() heading = "";
  @property() closeLabel = "Close";
  @property({ type: Boolean }) full = false;
  @property({ type: Boolean }) wide = false;
  @state() private hasFooter = false;
  @query("dialog") private dialog!: HTMLDialogElement;

  private marker = 0;
  private closing = false;

  private onPop = (): void => {
    // Auch beim eigenen close() (closing = true) sofort fertig schließen – sonst blockiert der modale Dialog bis zum Notnagel-Timeout.
    if (this.open && history.state?.dsSheet !== this.marker && !this.stillOnStack()) this.finish();
  };

  /** Liegt über unserem Blatt noch ein Blatt, bleibt dieses offen. */
  private stillOnStack(): boolean {
    const top = history.state?.dsSheet as number | undefined;
    return top !== undefined && top > this.marker;
  }

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("popstate", this.onPop);
  }

  disconnectedCallback(): void {
    window.removeEventListener("popstate", this.onPop);
    super.disconnectedCallback();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (!changed.has("open")) return;
    if (this.open && !this.dialog.open) {
      this.marker = ++counter;
      this.closing = false;
      history.pushState({ ...history.state, dsSheet: this.marker }, "");
      this.dialog.showModal();
    } else if (!this.open && this.dialog.open) {
      this.dialog.close();
    }
  }

  /** Programmatisch schließen: Verlaufseintrag zurücknehmen. */
  close(): void {
    if (!this.open || this.closing) return;
    this.closing = true;
    if (history.state?.dsSheet === this.marker) history.back();
    else this.finish();
    // history.back löst popstate aus → finish
    const { marker } = this;
    setTimeout(() => {
      if (this.open && this.marker === marker) this.finish(); // nicht ein inzwischen neu geöffnetes Blatt
    }, 300);
  }

  private finish(): void {
    this.closing = false;
    this.open = false;
    this.dispatchEvent(new CustomEvent("sheet-closed", { bubbles: true, composed: true }));
  }

  protected render(): unknown {
    return html`<dialog
      class="${this.full ? "full" : ""} ${this.wide ? "wide" : ""}"
      aria-label=${this.heading}
      @cancel=${(e: Event) => {
        e.preventDefault();
        this.close();
      }}
      @click=${(e: MouseEvent) => {
        if (e.target === this.dialog) this.close();
      }}
    >
      <div class="box">
        <header>
          <h2 class="wrap">${this.heading}</h2>
          <button class="icon-btn" aria-label=${this.closeLabel} @click=${() => this.close()}>${icon("close")}</button>
        </header>
        <div class="body"><slot></slot></div>
        <footer part="footer" ?hidden=${!this.hasFooter}><slot name="footer" @slotchange=${(e: Event) => (this.hasFooter = (e.target as HTMLSlotElement).assignedElements().length > 0)}></slot></footer>
      </div>
    </dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-sheet": DsSheet;
  }
}
