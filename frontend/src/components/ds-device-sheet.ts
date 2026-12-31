import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-sheet";
import "./ds-timebar";
import "./ds-timed";
import "./ds-device-picker";
import type { DevicePick } from "./ds-device-picker";
import type { TimedConfirm } from "./ds-timed";
import { displayName, istSpans, sollSpans } from "../derive";
import { addDays, fmtDate, fmtDateLong, fmtWhen, minutesOfDay } from "../format";
import { historyText, historyTime, historyTone } from "../history-text";
import { isOffline, isOn } from "../overview";
import { decisionLine, decisionTone, executionNote } from "../reasons";
import { shared } from "../styles";
import type { Explain, ExplainChain, HistoryEntry, MemberView, PlanEdge } from "../types";

/** Geräte-Detail (Blatt): Zustand, „Prüfkette jetzt“, 7-Tage-Leiste, Ereignisse des gewählten Tages, Aktionen. */
@customElement("ds-device-sheet")
export class DsDeviceSheet extends DsBase {
  static styles = [
    shared,
    css`
      .chain {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .chain li {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        font-size: 0.9375rem;
      }
      .chain li > :first-child {
        display: grid;
        place-items: center;
        height: 1.4em; /* Symbol auf Höhe der ersten Textzeile, alle Zeilen gleich hoch */
      }
      .chain .applies {
        font-weight: 700;
        color: var(--ds-accent);
      }
      .chain .not_reached {
        color: var(--ds-text2);
      }
      .week {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      button.dayrow {
        all: unset;
        display: grid;
        grid-template-columns: 72px 1fr;
        gap: 8px;
        align-items: center;
        min-height: 48px;
        cursor: pointer;
        border-radius: 8px;
        padding: 0 4px;
      }
      button.dayrow[aria-pressed="true"] {
        background: var(--ds-accent-soft);
      }
      button.dayrow:focus-visible {
        outline: 2px solid var(--ds-accent);
      }
      .events {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .events li {
        display: flex;
        gap: 12px;
      }
      .events time {
        font-variant-numeric: tabular-nums;
        font-weight: 700;
        min-width: 3.2rem;
        flex: none;
      }
      .events .dev {
        color: var(--ds-warn);
      }
      .events .hand {
        color: var(--ds-accent);
      }
    `,
  ];

  @property({ attribute: false }) target: { entityId: string; groupId?: string } | null = null;
  @state() private explain: Explain | null = null;
  @state() private history: HistoryEntry[] = [];
  @state() private soll: PlanEdge[] = [];
  @state() private day = "";
  @state() private chainOpen = true;
  @state() private timedOpen = false;
  @state() private pickerOpen = false;
  private loaded = "";

  private seenState: unknown = null;
  private reloadTimer: ReturnType<typeof setTimeout> | undefined;

  protected willUpdate(changed: PropertyValues<this>): void {
    // Live (Spez. 7): ändert sich der Backend-Stand, während das Blatt offen ist, Erklärung und Verlauf nachladen
    if (changed.has("ctx") && this.ctx?.state !== this.seenState) {
      const first = this.seenState === null;
      this.seenState = this.ctx?.state;
      if (!first && this.target && this.explain) {
        clearTimeout(this.reloadTimer);
        this.reloadTimer = setTimeout(() => void this.load(), 600);
      }
    }
    if (changed.has("target") && this.target) {
      const sig = `${this.target.entityId}:${this.target.groupId ?? ""}`;
      if (sig !== this.loaded) {
        this.loaded = sig;
        this.explain = null;
        this.history = [];
        this.soll = [];
        this.day = this.ctx.today;
        void this.load();
      }
    }
    if (changed.has("target") && !this.target) this.loaded = "";
  }

  protected updated(): void {
    // Gruppe oder Gerät inzwischen weg: Blätter darüber ordentlich schließen (samt Verlaufseintrag)
    if (!this.timedOpen && !this.pickerOpen) return;
    const chain = this.chain();
    if (chain?.member && this.ctx.state.groups[chain.group_id]) return;
    this.shadowRoot?.querySelector("ds-timed-sheet")?.close();
    this.shadowRoot?.querySelector("ds-device-picker")?.close();
  }

  private async load(): Promise<void> {
    const tgt = this.target;
    if (!tgt) return;
    const [ex, hist] = await Promise.all([
      this.ctx.run(this.ctx.api.explain(tgt.entityId, tgt.groupId)),
      this.ctx.run(this.ctx.api.deviceHistory(tgt.entityId, 8)),
    ]);
    if (ex) this.explain = ex;
    if (hist) this.history = hist.entries;
    const chain = this.chain();
    if (chain) {
      const res = await this.ctx.run(this.ctx.api.preview({ group_id: chain.group_id, date: addDays(this.ctx.today, -6), days: 7 }));
      if (res) this.soll = res.days.flatMap((d) => d.commands).filter((e) => e.entity_id === tgt.entityId);
    }
  }

  private chain(): ExplainChain | undefined {
    const gid = this.target?.groupId;
    return this.explain?.chains.find((c) => !gid || c.group_id === gid) ?? this.explain?.chains[0];
  }

  private untilText(value: string | null): string {
    if (!value) return "";
    const w = fmtWhen(value, this.ctx.today, this.ctx.fmt);
    return `${w.date ?? fmtDate(value, this.ctx.fmt)}\u00a0${w.time}`;
  }

  private lineCtx() {
    return { t: this.ctx.t, fmt: this.ctx.fmt, today: this.ctx.today };
  }

  private sheet(): HTMLElementTagNameMap["ds-sheet"] | null {
    return this.shadowRoot?.querySelector("ds-sheet") ?? null;
  }

  private async act(p: Promise<unknown>, ok?: string): Promise<void> {
    const res = await this.ctx.run(p, ok);
    if (res !== undefined) void this.load();
  }

  protected render(): unknown {
    const { t, fmt, today, state: st } = this.ctx;
    const tgt = this.target;
    const chain = this.chain();
    const member = chain?.member;
    const group = chain ? st.groups[chain.group_id] : undefined;
    const name = member ? displayName(member) : (tgt?.entityId ?? "");
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
    const dayEvents = this.history
      .filter((e) => e.time && new Date(e.time).toLocaleDateString("sv", { timeZone: fmt.tz }) === this.day)
      .sort((a, b) => a.time.localeCompare(b.time));
    const failed = !!chain && decisionTone(chain.decision, member) === "error";
    return html`<ds-sheet ?open=${!!tgt} heading=${name} closeLabel=${t("common.close")} full wide @sheet-closed=${() => this.dispatchEvent(new CustomEvent("device-closed"))}>
      ${!this.explain
        ? html`<p class="muted">${t("common.loading")}</p>`
        : !chain
          ? html`<p class="muted">${t("device.unassigned")}</p>
              ${this.explain.assignments.map((a) => html`<p class="small">${t("device.in_archive", { group: a.group_name })}</p>`)}`
          : html`<div class="stack">
              <div class="small muted wrap">${member?.name ?? ""} · <span class="nb">${tgt?.entityId}</span></div>
              <div class="small wrap"><b>${chain.group_name}</b></div>
              ${member
                ? html`<div class="banner ${failed ? "error" : isOffline(member) ? "" : "info"}">
                    ${icon(failed || isOffline(member) ? "alert" : "info")}
                    <span class="wrap">${decisionLine(chain.decision, this.lineCtx(), member)}${executionNote(member, t) ? html` · <b>${executionNote(member, t)}</b>` : nothing}</span>
                  </div>`
                : nothing}
              <details ?open=${this.chainOpen} @toggle=${(e: Event) => (this.chainOpen = (e.target as HTMLDetailsElement).open)}>
                <summary style="min-height:48px;display:flex;align-items:center;font-weight:700;cursor:pointer">${t("device.chain")}</summary>
                <ol class="chain">
                  ${chain.chain.map(
                    (s) => html`<li class=${s.result}>
                      <span>${s.result === "passed" ? icon("check", true) : s.result === "applies" ? icon("chevronRight", true) : icon("other", true)}</span>
                      <span class="wrap">${t(`chain.${s.name}`)}</span>
                    </li>`,
                  )}
                </ol>
                <p class="small muted" style="margin-top:6px">${t("device.control", { value: chain.control.controlled ? t("device.controlled") : t(`reason.not_controlled.${chain.control.reason ?? "paused"}`, { until: this.untilText(chain.control.until) }) })}</p>
              </details>
              <h3>${t("device.week")}</h3>
              <div class="week">
                ${days.map((d) => {
                  const soll = sollSpans(this.soll, tgt?.entityId ?? "", d, fmt);
                  const ist = member ? istSpans(this.history, member.id, d, fmt, st.now, isOn(member)) : [];
                  return html`<button class="dayrow" aria-pressed=${d === this.day} @click=${() => (this.day = d)}>
                    <span class="small ${d === today ? "" : "muted"}"><b>${fmtDateLong(`${d}T12:00:00Z`, { ...fmt, tz: "UTC" })}</b></span>
                    <ds-timebar .soll=${soll} .ist=${ist} .now=${d === today ? minutesOfDay(st.now, fmt) : null} label=${d}></ds-timebar>
                  </button>`;
                })}
              </div>
              <h3>${t("device.events", { date: fmtDateLong(`${this.day}T12:00:00Z`, { ...fmt, tz: "UTC" }) })}</h3>
              ${dayEvents.length
                ? html`<ul class="events">
                    ${dayEvents.map(
                      (e) => html`<li><time>${historyTime(e, fmt)}</time><span class="wrap ${historyTone(e.kind)}">${historyText(e, t)}</span></li>`,
                    )}
                  </ul>`
                : html`<p class="muted small">${t("device.no_events")}</p>`}
              ${group && member ? this.actions(group.id, member.id, !!(member.override || member.temporary), isOn(member), member.exists === false) : nothing}
            </div>`}
    </ds-sheet>
    ${this.subSheets(group?.id ?? "", member)}`;
  }

  private actions(groupId: string, memberId: string, overridden: boolean, on: boolean, missing: boolean): unknown {
    const { t } = this.ctx;
    const scope = { group_id: groupId, member_ids: [memberId] };
    return html`<h3>${t("device.actions")}</h3>
      ${missing ? html`<p class="small muted wrap">${t("device.missing_hint")}</p>` : nothing}
      <div class="seg">
        ${missing ? html`<button class="btn primary" data-action="replace" @click=${() => (this.pickerOpen = true)}>${icon("swap", true)}${t("replace.btn")}</button>` : nothing}
        <button class="btn" @click=${() => void this.act(this.ctx.api.commandSwitch({ ...scope, state: !on }), t(on ? "toast.switched_off" : "toast.switched_on"))}>${on ? t("device.turn_off") : t("device.turn_on")}</button>
        <button class="btn" data-action="temporary" @click=${() => (this.timedOpen = true)}>${icon("clock", true)}${t("timed.temporary_btn")}</button>
        ${overridden ? html`<button class="btn primary" @click=${() => void this.act(this.ctx.api.commandClear(scope), t("toast.cleared"))}>${icon("hand", true)}${t("device.clear")}</button>` : nothing}
        <button class="btn danger" @click=${() => {
          this.sheet()?.close();
          setTimeout(() => this.ctx.release({ kind: "remove-member", groupId, memberId, name: this.explainName(), devicesOn: on ? 1 : 0 }), 320);
        }}>${icon("delete", true)}${t("device.remove")}</button>
      </div>`;
  }

  /** Blätter über dem Geräte-Blatt. Sie bleiben im DOM, damit sie sich auch schließen können, wenn die Gruppe verschwindet. */
  private subSheets(groupId: string, member?: MemberView): unknown {
    const { t } = this.ctx;
    const memberId = member?.id ?? "";
    const scope = { group_id: groupId, member_ids: [memberId] };
    const have = new Set((this.ctx.state.groups[groupId]?.members ?? []).map((m) => m.entity_id));
    return html`<ds-timed-sheet .ctx=${this.ctx} ?open=${this.timedOpen} .initialState=${!member || !isOn(member)} heading=${t("timed.temporary_title", { name: this.explainName() })}
        @timed-closed=${() => (this.timedOpen = false)}
        @timed-confirm=${(e: CustomEvent<TimedConfirm>) => void this.temporary(e, scope)}></ds-timed-sheet>
      <ds-device-picker .ctx=${this.ctx} ?open=${this.pickerOpen} mode="replace" groupId=${groupId} replacing=${this.target?.entityId ?? ""} .have=${have}
        heading=${t("replace.title", { name: this.explainName() })} @picker-closed=${() => (this.pickerOpen = false)}
        @device-picked=${(e: CustomEvent<DevicePick>) => void this.replace(e, groupId, memberId)}></ds-device-picker>`;
  }

  private async temporary(e: CustomEvent<TimedConfirm>, scope: { group_id: string; member_ids: string[] }): Promise<void> {
    const ok = await this.ctx.run(this.ctx.api.commandTemporary({ ...scope, state: e.detail.state, ...e.detail.params }).then(() => true), this.ctx.t("toast.temporary"));
    e.detail.done(!!ok);
    if (ok) void this.load();
  }

  /** Gerät ersetzen (4.1); danach das Blatt des neuen Geräts zeigen. */
  private async replace(e: CustomEvent<DevicePick>, groupId: string, memberId: string): Promise<void> {
    const picker = e.target as HTMLElementTagNameMap["ds-device-picker"];
    const entity = e.detail.result.entity_id;
    const ok = await this.ctx.run(this.ctx.api.memberReplace(groupId, memberId, entity).then(() => true), this.ctx.t("toast.replaced"));
    if (!ok) return;
    picker.close();
    setTimeout(() => this.ctx.openDevice(entity, groupId), 320);
  }

  private explainName(): string {
    const m = this.chain()?.member;
    return m ? displayName(m) : (this.target?.entityId ?? "");
  }

  /** Von außen schließbar. */
  close(): void {
    this.sheet()?.close();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-device-sheet": DsDeviceSheet;
  }
}
