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
  PAUSE_DAYS,
  PAUSE_MAX_MIN,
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
}

/**
 * Blatt „Vorübergehend an/aus“ (für X min oder bis Datum/Uhrzeit) bzw. „Pause“ (bis Tagesanbruch, 1/3/7 Tage, bis Datum/Uhrzeit).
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
  @property() kind: "temporary" | "pause" = "temporary";
  @property() heading = "";
  /** Vorbelegung an/aus für „Vorübergehend“. */
  @property({ type: Boolean }) initialState = true;
  /** Mit „bis Datum/Uhrzeit“ beginnen. */
  @property({ type: Boolean }) startUntil = false;
  @state() private on = true;
  @state() private choice: TimedChoice = { kind: "for", minutes: 60 };
  @state() private custom = false;
  @state() private busy = false;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("open") && this.open) {
      this.on = this.initialState;
      this.custom = false;
      this.busy = false;
      this.choice = this.startUntil ? this.untilChoice() : this.kind === "pause" ? { kind: "dawn" } : { kind: "for", minutes: 60 };
    }
  }

  /** Nach dem Senden schließen (vom Aufrufer). */
  close(): void {
    this.busy = false;
    this.shadowRoot?.querySelector("ds-sheet")?.close();
  }

  /** Senden fehlgeschlagen: Knopf wieder freigeben. */
  failed(): void {
    this.busy = false;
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
    if (this.choice.kind === "dawn") return t("timed.ends_dawn");
    const end = timedEnd(this.choice, st.now, this.tz());
    if (!end || Number.isNaN(Date.parse(end))) return "";
    return t("timed.ends_at", { when: `${fmtDate(end, fmt)}\u00a0${fmtTime(end, fmt)}` });
  }

  private confirm(): void {
    if (this.busy) return;
    this.busy = true;
    this.dispatchEvent(new CustomEvent<TimedConfirm>("timed-confirm", { detail: { state: this.on, params: timedParams(this.choice, this.tz()) } }));
  }

  protected render(): unknown {
    const { t } = this.ctx;
    const c = this.choice;
    const max = this.kind === "pause" ? PAUSE_MAX_MIN : TEMPORARY_MAX_MIN;
    const problem = timedProblem(c, this.ctx.state.now, this.tz(), max);
    const isFor = (m: number): boolean => !this.custom && c.kind === "for" && c.minutes === m;
    return html`<ds-sheet ?open=${this.open} heading=${this.heading} closeLabel=${t("common.close")} @sheet-closed=${(e: Event) => {
      // nicht bis zu einem umgebenden Blatt durchreichen (sonst schließt z. B. das Geräte-Blatt mit)
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent("timed-closed"));
    }}>
      ${this.open
        ? html`<div class="stack">
              ${this.kind === "temporary"
                ? html`<div class="seg" role="group" aria-label=${t("timed.state")}>
                    <button class="btn chip" aria-pressed=${this.on} @click=${() => (this.on = true)}>${t("timed.on")}</button>
                    <button class="btn chip" aria-pressed=${!this.on} @click=${() => (this.on = false)}>${t("timed.off")}</button>
                  </div>`
                : nothing}
              ${this.kind === "temporary"
                ? html`<div class="small muted">${t("timed.for")}</div>
                    <div class="seg" role="group" aria-label=${t("timed.for")}>
                      ${DURATION_PRESETS_MIN.map((m) => html`<button class="btn chip" aria-pressed=${isFor(m)} @click=${() => { this.custom = false; this.choice = { kind: "for", minutes: m }; }}>${fmtMinutes(m)}</button>`)}
                      <button class="btn chip" aria-pressed=${this.custom && c.kind === "for"} @click=${() => { this.custom = true; this.choice = { kind: "for", minutes: c.kind === "for" ? c.minutes : 90 }; }}>${t("timed.custom")}</button>
                    </div>
                    ${this.custom && c.kind === "for"
                      ? html`<ds-stepper .value=${c.minutes} .min=${5} .max=${max} .step=${5} .display=${fmtMinutes} decLabel=${t("common.minus5")} incLabel=${t("common.plus5")}
                          @value-changed=${(e: CustomEvent<number>) => (this.choice = { kind: "for", minutes: e.detail })}></ds-stepper>`
                      : nothing}`
                : html`<div class="seg" role="group" aria-label=${t("group.pause")}>
                    <button class="btn chip" aria-pressed=${c.kind === "dawn"} @click=${() => (this.choice = { kind: "dawn" })}>${t("pause.dawn")}</button>
                    ${PAUSE_DAYS.map((n) => html`<button class="btn chip" aria-pressed=${c.kind === "days" && c.days === n} @click=${() => (this.choice = { kind: "days", days: n })}>${t("pause.days", { n })}</button>`)}
                  </div>`}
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
              ${this.kind === "temporary" ? html`<p class="small muted wrap">${t("timed.temporary_note")}</p>` : html`<p class="small muted wrap">${t("timed.pause_note")}</p>`}
            </div>
            <div slot="footer">
              <button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
              <button class="btn primary" data-timed-confirm ?disabled=${!!problem || this.busy} @click=${() => this.confirm()}>${t(this.kind === "pause" ? "timed.do_pause" : "timed.do_temporary")}</button>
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
