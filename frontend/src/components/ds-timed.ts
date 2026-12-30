import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { DsBase } from "./base";
import "./ds-inputs";
import "./ds-sheet";
import { fmtDate, fmtTime } from "../format";
import { shared } from "../styles";
import {
  defaultUntil,
  DURATION_PRESETS_MIN,
  fmtMinutes,
  TEMPORARY_MAX_MIN,
  timedEnd,
  timedParams,
  timedProblem,
  type TimedChoice,
  type TimedParams,
} from "../timed";

export interface TimedConfirm {
  state: boolean;
  params: TimedParams;
  /** Nach dem Senden aufrufen: Erfolg schließt das Blatt, ein Fehler gibt den Knopf wieder frei. */
  done: (ok: boolean) => void;
}

/**
 * Blatt „Vorübergehend an/aus“: für X min oder bis Datum/Uhrzeit.
 * Zeigt das Ende immer mit Datum und Uhrzeit. Meldet `timed-confirm` mit den API-Parametern; der Aufrufer sendet.
 */
@customElement("ds-timed-sheet")
export class DsTimedSheet extends DsBase {
  static styles = [
    shared,
    css`
      .grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: flex-end;
      }
      .grid label.field {
        flex: 1 1 9rem;
      }
      .end {
        font-weight: 700;
      }
    `,
  ];

  @property({ type: Boolean }) open = false;
  @property() heading = "";
  /** Vorbelegung an/aus. */
  @property({ type: Boolean }) initialState = true;
  @state() private on = true;
  @state() private choice: TimedChoice = { kind: "for", minutes: 60 };
  @state() private custom = false;
  @state() private busy = false;
  /** Zählt die Öffnungen: Eine späte Antwort darf ein inzwischen neu geöffnetes Blatt nicht schließen. */
  private opening = 0;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("open") && this.open) {
      this.opening += 1;
      this.on = this.initialState;
      this.custom = false;
      this.busy = false;
      this.choice = { kind: "for", minutes: 60 };
    }
  }

  close(): void {
    this.shadowRoot?.querySelector("ds-sheet")?.close();
  }

  private tz(): string | undefined {
    return this.ctx.fmt.tz;
  }

  private untilChoice(): TimedChoice {
    const d = defaultUntil(this.ctx.state.now, this.tz());
    return { kind: "until", ...d };
  }

  private endText(): string {
    const { t, fmt, state: st } = this.ctx;
    const end = timedEnd(this.choice, st.now, this.tz());
    if (!end || Number.isNaN(Date.parse(end))) return "";
    return t("timed.ends_at", { when: `${fmtDate(end, fmt)}\u00a0${fmtTime(end, fmt)}` });
  }

  private confirm(): void {
    if (this.busy) return;
    this.busy = true;
    const opening = this.opening;
    const done = (ok: boolean): void => {
      if (opening !== this.opening) return;
      this.busy = false;
      if (ok) this.close();
    };
    this.dispatchEvent(new CustomEvent<TimedConfirm>("timed-confirm", { detail: { state: this.on, params: timedParams(this.choice, this.tz()), done } }));
  }

  protected render(): unknown {
    const { t } = this.ctx;
    const c = this.choice;
    const problem = timedProblem(c, this.ctx.state.now, this.tz(), TEMPORARY_MAX_MIN);
    const isFor = (m: number): boolean => !this.custom && c.kind === "for" && c.minutes === m;
    return html`<ds-sheet ?open=${this.open} heading=${this.heading} closeLabel=${t("common.close")} @sheet-closed=${(e: Event) => {
      // nicht bis zu einem umgebenden Blatt durchreichen (sonst schließt z. B. das Geräte-Blatt mit)
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent("timed-closed"));
    }}>
      ${this.open
        ? html`<div class="stack">
              <div class="seg" role="group" aria-label=${t("timed.state")}>
                <button class="btn chip" aria-pressed=${this.on} @click=${() => (this.on = true)}>${t("timed.on")}</button>
                <button class="btn chip" aria-pressed=${!this.on} @click=${() => (this.on = false)}>${t("timed.off")}</button>
              </div>
              <div class="small muted">${t("timed.for")}</div>
              <div class="seg" role="group" aria-label=${t("timed.for")}>
                ${DURATION_PRESETS_MIN.map((m) => html`<button class="btn chip" aria-pressed=${isFor(m)} @click=${() => { this.custom = false; this.choice = { kind: "for", minutes: m }; }}>${fmtMinutes(m)}</button>`)}
                <button class="btn chip" aria-pressed=${this.custom && c.kind === "for"} @click=${() => { this.custom = true; this.choice = { kind: "for", minutes: c.kind === "for" ? c.minutes : 90 }; }}>${t("timed.custom")}</button>
              </div>
              ${this.custom && c.kind === "for"
                ? html`<ds-stepper .value=${c.minutes} .min=${5} .max=${TEMPORARY_MAX_MIN} .step=${5} .display=${fmtMinutes} decLabel=${t("common.minus5")} incLabel=${t("common.plus5")}
                    @value-changed=${(e: CustomEvent<number>) => (this.choice = { kind: "for", minutes: e.detail })}></ds-stepper>`
                : nothing}
              <div class="small muted">${t("timed.until")}</div>
              <div class="seg">
                <button class="btn chip" data-until aria-pressed=${c.kind === "until"} @click=${() => { this.custom = false; this.choice = c.kind === "until" ? c : this.untilChoice(); }}>${t("timed.until_pick")}</button>
              </div>
              ${c.kind === "until"
                ? html`<div class="grid">
                    <label class="field">${t("timed.date")}<input type="date" .value=${c.date} @change=${(e: Event) => (this.choice = { ...c, date: (e.target as HTMLInputElement).value })} /></label>
                    <label class="field">${t("timed.time")}<input type="time" .value=${c.time} @change=${(e: Event) => (this.choice = { ...c, time: (e.target as HTMLInputElement).value })} /></label>
                  </div>`
                : nothing}
              <p class="end wrap" data-timed-end>${problem ? html`<span class="tone-error">${t(`timed.problem_${problem}`)}</span>` : this.endText()}</p>
              <p class="small muted wrap">${t("timed.temporary_note")}</p>
            </div>
            <div slot="footer">
              <button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
              <button class="btn primary" data-timed-confirm ?disabled=${!!problem || this.busy} @click=${() => this.confirm()}>${t("timed.do_temporary")}</button>
            </div>`
        : nothing}
    </ds-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-timed-sheet": DsTimedSheet;
  }
}
