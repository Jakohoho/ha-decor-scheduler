import { mdiPencilOutline } from "@mdi/js";
import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import { live } from "lit/directives/live.js";
import { repeat } from "lit/directives/repeat.js";
import "./ds-sheet";
import "./ds-timed";
import "./ds-device-picker";
import type { DevicePick } from "./ds-device-picker";
import { conflictKey, normalizeCheck, otherMember, restorePlan, type MissingAction, type RestoreCheck, type RestoreConflict } from "../restore";
import type { DsTimedSheet, TimedConfirm } from "./ds-timed";
import { byOccasion, displayName, groupCounts, isAutomationActive } from "../derive";
import { OCCASION_ICONS } from "../icons";
import { fmtDate, fmtWhen } from "../format";
import { STATUS_TONE } from "../reasons";
import { shared } from "../styles";
import type { ArchivedView, GroupView } from "../types";

/** Bereich Gruppen (Entwurf A): nach Anlass, Saison beenden/starten, Archiv, „+ Gruppe“. */
@customElement("ds-groups")
export class DsGroups extends DsBase {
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
        max-width: 960px;
        margin: 0 auto;
      }
      .occ {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        padding-top: 6px;
      }
      .occ .grow {
        min-width: 9rem;
      }
      .season {
        margin-inline-start: auto;
        color: var(--ds-text2);
        font-size: 0.875rem;
        max-width: 100%;
      }
      .season[open] {
        flex-basis: 100%;
      }
      .season-actions {
        padding-bottom: 6px;
      }
      .season-end {
        text-align: start;
        padding-block: 6px;
      }
      .occ .ic {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        background: var(--ds-accent-soft);
        color: var(--ds-accent);
        display: grid;
        place-items: center;
        flex: none;
      }
      .group-head {
        display: flex;
        align-items: center;
        gap: 8px 12px;
        padding: 10px 16px;
      }
      .group-main {
        flex: 1 1 10rem;
        min-width: 0;
        text-align: start;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        padding: 6px 0;
        background: transparent;
        border-color: transparent;
      }
      .group-accent {
        font-weight: 700;
        font-size: 1.0625rem;
      }
      .group-title {
        display: flex;
        align-items: center;
        gap: 6px;
        max-width: 100%;
      }
      .group-switch {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .group-switch.manual {
        flex-direction: column;
        flex: none;
        gap: 6px;
        font-size: 0.75rem;
        color: var(--ds-text2);
      }
      .manual .switch {
        width: 68px;
      }
      .manual .switch input {
        width: 64px;
        height: 44px;
        border-radius: 22px;
      }
      .manual .switch input::after {
        top: 6px;
        width: 32px;
        height: 32px;
        left: 6px;
      }
      .manual .switch input:checked::after {
        transform: translateX(20px);
      }
      .controls {
        border-top: 1px solid var(--ds-line);
        padding: 0 14px;
      }
      :is(.controls, .season) > summary {
        list-style: none;
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 48px;
        cursor: pointer;
        font-weight: 600;
      }
      :is(.controls, .season) > summary::-webkit-details-marker {
        display: none;
      }
      :is(.controls, .season)[open] > summary > span:last-child {
        transform: rotate(180deg);
      }
      .control-body {
        display: grid;
        gap: 8px;
        padding-bottom: 8px;
      }
      .group-actions .ghost { margin-inline-start: auto; padding: 0; width: 48px; flex: none; }
      .device-list {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .device-list button {
        width: 100%;
        justify-content: space-between;
        text-align: start;
      }
      .create-group {
        align-self: flex-start;
      }
      label.cb {
        min-height: 48px;
        gap: 12px;
      }
      details.archive summary {
        list-style: none;
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 56px;
        padding: 0 16px;
        cursor: pointer;
        font-weight: 700;
      }
      details.archive summary::-webkit-details-marker {
        display: none;
      }
      .arch {
        padding: 10px 16px;
        border-top: 1px solid var(--ds-line);
        display: flex;
        gap: 12px;
        align-items: center;
        flex-wrap: wrap;
      }
    `,
  ];

  @state() private menu: GroupView | null = null;
  @state() private timed: { group: GroupView; kind: "temporary" | "pause" } | null = null;

  private header(occasion: string, groups: GroupView[]): unknown {
    const { t } = this.ctx;
    const paused = groups.filter((g) => !g.automation.enabled).length;
    return html`<div class="occ">
      <span class="ic">${icon(OCCASION_ICONS[occasion] ?? "bulb")}</span>
      <div class="grow">
        <h2>${t(`occasion.${occasion}`)}</h2>
        <span class="small muted">${t("groups.count", { n: groups.length })}</span>
      </div>
      <details class="season">
        <summary data-tour="season"><span class="wrap">${groups.length - paused > 0 ? t("season.end") : t("season.start")}${paused > 0 && groups.length - paused > 0 ? html` · ${t("season.start")}` : nothing}</span><span aria-hidden="true">${icon("chevronDown")}</span></summary>
        <div class="seg season-actions">
          ${groups.length - paused > 0
            ? html`<button class="btn season-end" @click=${() => this.ctx.seasonDialog("end", occasion)}><span class="wrap">${t("season.end")}<br /><span class="small muted">${t("season.end_sub")}</span></span></button>`
            : nothing}
          ${paused > 0 ? html`<button class="btn season-start" @click=${() => this.ctx.seasonDialog("start", occasion)}>${t("season.start")}</button>` : nothing}
        </div>
      </details>
    </div>`;
  }

  private groupBlock(g: GroupView): unknown {
    const { t, fmt, today } = this.ctx;
    const c = groupCounts(g);
    const on = c.on > 0;
    const auto = isAutomationActive(g.automation, this.ctx.state.now);
    const next = g.next_switch ? fmtWhen(g.next_switch, today, fmt) : null;
    const status = (state: boolean): string => t(state ? "settings.state_on" : "settings.state_off");
    return html`<section class="card" aria-label=${g.name} data-group=${g.id}>
      <div class="group-head">
        <button class="btn group-main" @click=${() => this.ctx.go({ view: "group", id: g.id })} aria-label=${t("group.open", { name: g.name })}>
          <span class="group-title"><span class="group-accent wrap">${g.name}</span>${icon(mdiPencilOutline, true)}</span>
          <span class="small tone-${STATUS_TONE[g.status]} wrap">${t(`status.${g.status}`)}
            ${c.total ? html` · <span class="nb">${t("group.count_on", { on: c.on, total: c.total })}</span>` : nothing}
            ${c.unreachable ? html` · ${t("group.unreachable", { n: c.unreachable })}` : nothing}
          </span>
        </button>
        <label class="group-switch manual">
          <span class="switch"><input type="checkbox" role="switch" .checked=${live(on)}
            ?disabled=${!c.total || c.unreachable === c.total}
            aria-label=${t("group.manual_of", { name: g.name })}
            @change=${(e: Event) => void this.toggle(g.id, e, "manual")}/></span>
          <span>${t("group.manual")} <b>${status(on)}</b></span>
        </label>
      </div>
      <details class="controls">
        <summary><span class="grow wrap">${t("group.actions")}</span><span class="small muted wrap">${t("editor.devices", { n: c.total })}</span><span aria-hidden="true">${icon("chevronDown")}</span></summary>
        <div class="control-body">
          <div class="seg group-actions">
            <button class="btn" data-action="temporary" ?disabled=${!c.total || c.unreachable === c.total}
              @click=${() => (this.timed = { group: g, kind: "temporary" })}>${icon("clock")}${t("timed.temporary_btn")}</button>
            <button class="btn" data-action="pause-until" @click=${() => (this.timed = { group: g, kind: "pause" })}>${icon("pause")}${t("timed.pause_btn")}</button>
            <button class="btn ghost" @click=${() => (this.menu = g)} aria-label=${t("group.more", { name: g.name })}>${icon("more")}</button>
          </div>
          <label class="group-switch" data-tour="automation">
            <span class="switch"><input type="checkbox" role="switch" .checked=${live(auto)}
              aria-label=${t("group.automation_of", { name: g.name })}
              @change=${(e: Event) => void this.toggle(g.id, e, "automation")}/></span>
            <span class="small wrap">${t("group.automation")} · <b>${t(auto ? "group.automation_on" : "group.automation_paused")}</b></span>
          </label>
          <span class="small muted wrap">${next ? t("group.next", { when: next.date ? `${next.date}\u00a0${next.time}` : next.time }) : t("group.next_none")}</span>
          ${c.total ? html`<ul class="device-list">
            ${g.members.map((m) => html`<li><button class="btn ghost" @click=${() => this.ctx.openDevice(m.entity_id, g.id)}>
              <span class="wrap">${displayName(m)}</span>
              <span class="small muted">${!m.exists || m.state === "unavailable" ? t("group.unreachable", { n: 1 }) : m.state === "on" || m.state === "off" ? status(m.state === "on") : m.state}</span>
            </button></li>`)}
          </ul>` : html`<p class="small muted">${t("editor.no_devices")}</p>`}
        </div>
      </details>
    </section>`;
  }

  private async toggle(id: string, e: Event, kind: "manual" | "automation"): Promise<void> {
    const input = e.target as HTMLInputElement;
    const on = input.checked;
    const { api, run, t } = this.ctx;
    if (kind === "manual") await run(api.commandSwitch({ group_id: id, state: on }), t(on ? "toast.switched_on" : "toast.switched_off"));
    else await run(api.commandAutomation(id, on));
    this.requestUpdate();
  }

  private archived(): ArchivedView[] {
    return Object.values(this.ctx.state.archived);
  }

  /** Vorprüfung (dry_run) und Blatt öffnen – statt Toast: alle Konflikte, fehlende Geräte, Vorschau (4.11). */
  private async restore(a: ArchivedView): Promise<void> {
    const raw = await this.ctx.run(this.ctx.api.restore(a.id, true));
    if (raw === undefined) return;
    this.moves = new Set();
    this.missingActions = {};
    this.restoreAuto = true;
    this.restoreTarget = { a, check: normalizeCheck(raw) };
  }

  @state() private restoreTarget: { a: ArchivedView; check: RestoreCheck } | null = null;
  @state() private restoreAuto = true;
  /** Konflikte, die beim Wiederherstellen „hierher verschoben“ werden. */
  @state() private moves = new Set<string>();
  @state() private missingActions: Record<string, MissingAction> = {};
  /** Fehlendes Gerät, für das gerade ein Ersatz gewählt wird (Archiv-Mitglied). */
  @state() private replacingMissing: { memberId: string; entity: string } | null = null;
  @state() private restoring = false;
  private seenState: unknown = null;
  private recheckTimer: ReturnType<typeof setTimeout> | undefined;

  protected willUpdate(changed: PropertyValues<this>): void {
    // Ändert sich der Stand, während das Blatt offen ist (z. B. „dort entfernen“), Vorprüfung neu holen
    if (changed.has("ctx") && this.ctx?.state !== this.seenState) {
      const first = this.seenState === null;
      this.seenState = this.ctx?.state;
      if (!first && this.restoreTarget && !this.restoring) {
        clearTimeout(this.recheckTimer);
        this.recheckTimer = setTimeout(() => void this.recheck(), 300);
      }
    }
  }

  disconnectedCallback(): void {
    clearTimeout(this.recheckTimer);
    super.disconnectedCallback();
  }

  private async recheck(): Promise<void> {
    const r = this.restoreTarget;
    if (!r) return;
    const a = this.ctx.state.archived[r.a.id];
    if (!a) return;
    const raw = await this.ctx.api.restore(a.id, true).catch(() => undefined);
    if (raw === undefined || this.restoreTarget?.a.id !== a.id) return;
    const check = normalizeCheck(raw);
    const keys = new Set(check.conflicts.map(conflictKey));
    this.moves = new Set([...this.moves].filter((k) => keys.has(k)));
    this.restoreTarget = { a, check };
  }

  private deviceName(entity: string, decor?: string): string {
    return decor || ((this.ctx.hass.states[entity]?.attributes?.friendly_name as string | undefined) ?? entity);
  }

  protected render(): unknown {
    const { t, state: st, fmt } = this.ctx;
    const blocks = byOccasion(st);
    const arch = this.archived();
    const total = Object.keys(st.groups).length;
    return html`<div class="page">
      <div>
        <h1>${t("nav.groups")}</h1>
        <p class="muted small">${t("groups.subtitle", { groups: total, occasions: blocks.length })}</p>
      </div>
      ${repeat(blocks, (b) => b.occasion, (b) => html`${this.header(b.occasion, b.groups)}${repeat(b.groups, (g) => g.id, (g) => this.groupBlock(g))}`)}
      ${!blocks.length ? html`<div class="card" style="padding:24px"><p class="muted">${t("overview.empty_text")}</p></div>` : nothing}
      <button class="btn primary create-group" @click=${() => this.ctx.openSheet("create")}>${icon("plus")}${t("groups.new")}</button>
      <details class="card archive" data-tour="archive">
        <summary>${icon("archive")}<span class="grow">${t("archive.title", { n: arch.length })}</span>${icon("chevronDown")}</summary>
        ${arch.length
          ? arch.map(
              (a) => html`<div class="arch">
                <div class="grow"><b class="wrap">${a.name}</b>
                  <div class="small muted wrap">${t(`occasion.${a.occasion}`)}${a.archived_at ? html` · ${t("archive.since", { date: fmtDate(a.archived_at, fmt) })}` : nothing} · ${t("archive.devices", { n: a.members.length })}</div></div>
                <button class="btn" @click=${() => void this.restore(a)}>${icon("restore")}${t("archive.restore")}</button>
                <button class="btn danger" @click=${() => this.ctx.release({ kind: "delete", groupId: a.id, name: a.name, devicesOn: 0 })}>${icon("delete")}${t("group.delete")}</button>
              </div>`,
            )
          : html`<p class="arch muted small">${t("archive.empty")}</p>`}
      </details>
    </div>
    ${this.renderMenu()} ${this.renderRestore()}
    <ds-timed-sheet .ctx=${this.ctx} kind=${this.timed?.kind ?? "pause"} ?startUntil=${this.timed?.kind === "pause"}
      ?open=${!!this.timed} .initialState=${!this.timed?.group.members.some((m) => m.state === "on")}
      heading=${this.timed ? t(this.timed.kind === "pause" ? "timed.pause_title" : "timed.temporary_title", { name: this.timed.group.name }) : ""}
      @timed-closed=${() => (this.timed = null)} @timed-confirm=${(e: CustomEvent<TimedConfirm>) => void this.confirmTimed(e)}></ds-timed-sheet>`;
  }

  private renderMenu(): unknown {
    const { t } = this.ctx;
    const g = this.menu;
    const close = (): void => {
      this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#menu")?.close();
    };
    const act = (fn: () => void) => () => {
      close();
      setTimeout(fn, 320);
    };
    return html`<ds-sheet id="menu" ?open=${!!g} heading=${g?.name ?? ""} closeLabel=${t("common.close")} @sheet-closed=${() => (this.menu = null)}>
      ${g
        ? html`<div class="stack">
            <button class="btn" @click=${act(() => this.ctx.go({ view: "group", id: g.id }))}>${icon("cog")}${t("group.edit")}</button>
            <div class="small muted">${t("group.pause")}</div>
            <div class="seg">
              <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandPause({ group_id: g.id, until_dawn: true }), t("toast.paused")))}>${t("pause.dawn")}</button>
              <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandPause({ group_id: g.id, duration_s: 86400 }), t("toast.paused")))}>${t("pause.days", { n: 1 })}</button>
              <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandPause({ group_id: g.id, duration_s: 3 * 86400 }), t("toast.paused")))}>${t("pause.days", { n: 3 })}</button>
              <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandPause({ group_id: g.id, duration_s: 7 * 86400 }), t("toast.paused")))}>${t("pause.days", { n: 7 })}</button>
            </div>
            <button class="btn danger" @click=${act(() => this.ctx.release({ kind: "delete", groupId: g.id, name: g.name, devicesOn: g.members.filter((m) => m.state === "on").length }))}>${icon("delete")}${t("group.delete")}</button>
          </div>`
        : nothing}
    </ds-sheet>`;
  }

  private async confirmTimed(e: CustomEvent<TimedConfirm>): Promise<void> {
    const sheet = e.target as DsTimedSheet;
    const timed = this.timed;
    if (!timed) return;
    const { api, t } = this.ctx;
    const params = { group_id: timed.group.id, ...e.detail.params };
    const pause = timed.kind === "pause";
    const call = pause ? api.commandPause(params) : api.commandTemporary({ ...params, state: e.detail.state });
    const ok = await this.ctx.run(call.then(() => true), t(pause ? "toast.paused" : "toast.temporary"));
    if (ok) sheet.close();
    else sheet.failed();
  }

  private renderRestore(): unknown {
    const { t } = this.ctx;
    const r = this.restoreTarget;
    const plan = r ? restorePlan(r.a, r.check, this.moves, this.missingActions, this.ctx.state.groups) : null;
    return html`<ds-sheet id="restore" ?open=${!!r} full heading=${t("archive.restore_title", { name: r?.a.name ?? "" })} closeLabel=${t("common.close")} @sheet-closed=${(e: Event) => { if (e.target === e.currentTarget) this.restoreClosed(); }}>
      ${r && plan
        ? html`<div class="stack">
            ${r.check.conflicts.length ? this.renderConflicts(r.a, r.check.conflicts) : nothing}
            ${r.check.missing.length ? this.renderMissing(r.a, r.check.missing) : nothing}
            <label class="row cb"><input type="checkbox" .checked=${this.restoreAuto} @change=${(e: Event) => (this.restoreAuto = (e.target as HTMLInputElement).checked)} style="width:24px;height:24px" /><span>${t("archive.auto_on")}</span></label>
            ${this.restoreAuto ? this.renderWouldSwitch(r.a, r.check) : html`<p class="small muted wrap">${t("archive.preview_off")}</p>`}
            <p class="small muted wrap">${t("archive.restore_note")}</p>
          </div>
          <div slot="footer" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:flex-end">
            ${plan.open.length ? html`<span class="small tone-error wrap" style="flex:1 1 12rem;align-self:center">${t("archive.blocked_note", { n: plan.open.length })}</span>` : nothing}
            <button class="btn primary" data-action="do-restore" ?disabled=${plan.open.length > 0 || this.restoring} @click=${() => void this.doRestore(r.a)}>${t("archive.restore")}</button>
          </div>`
        : nothing}
    </ds-sheet>
    <ds-device-picker .ctx=${this.ctx} ?open=${!!this.replacingMissing} mode="replace" groupId=${r?.a.id ?? ""} replacing=${this.replacingMissing?.entity ?? ""}
      .have=${new Set(r?.a.members.map((m) => m.entity_id) ?? [])} heading=${t("replace.title", { name: this.replacingMissing ? this.deviceName(this.replacingMissing.entity) : "" })}
      @picker-closed=${() => (this.replacingMissing = null)}
      @device-picked=${(e: CustomEvent<DevicePick>) => this.pickReplacement(e)}></ds-device-picker>`;
  }

  private renderConflicts(a: ArchivedView, conflicts: RestoreConflict[]): unknown {
    const { t } = this.ctx;
    return html`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="conflicts">
      <b class="wrap">${t("archive.conflicts_title", { n: conflicts.length })}</b>
      ${conflicts.map((c) => {
        const member = a.members.find((m) => m.id === c.member_id);
        const other = otherMember(c, this.ctx.state.groups);
        const marked = this.moves.has(conflictKey(c));
        return html`<div class="stack" style="gap:6px;padding-top:8px;border-top:1px solid var(--ds-line)" data-conflict=${c.entity_id}>
          <span class="wrap">${t("archive.conflict_in", { device: this.deviceName(c.entity_id, member?.decor_name), group: c.group_name })}${c.other_entity_id !== c.entity_id ? html` <span class="small">${t("archive.conflict_via", { device: this.deviceName(c.other_entity_id) })}</span>` : nothing}</span>
          ${marked
            ? html`<div class="row" style="flex-wrap:wrap"><span class="small grow wrap">${t("archive.move_marked")}</span><button class="btn" @click=${() => this.toggleMove(c, false)}>${t("common.undo")}</button></div>`
            : html`<div class="seg">
                <button class="btn" data-action="remove-there" ?disabled=${!other} @click=${() => other && this.ctx.release({ kind: "remove-member", groupId: c.group_id, memberId: other.id, name: other.name, devicesOn: other.on ? 1 : 0 })}>${t("archive.remove_there")}</button>
                <button class="btn" data-action="move-here" ?disabled=${!other} @click=${() => this.toggleMove(c, true)}>${t("archive.move_here")}</button>
              </div>`}
        </div>`;
      })}
    </div>`;
  }

  private toggleMove(c: RestoreConflict, on: boolean): void {
    const next = new Set(this.moves);
    if (on) next.add(conflictKey(c));
    else next.delete(conflictKey(c));
    this.moves = next;
  }

  private renderMissing(a: ArchivedView, missing: string[]): unknown {
    const { t } = this.ctx;
    return html`<div class="banner" style="flex-direction:column;align-items:stretch" data-restore="missing">
      <b class="wrap">${t("archive.missing_title", { n: missing.length })}</b>
      ${missing.map((entity) => {
        const member = a.members.find((m) => m.entity_id === entity);
        if (!member) return nothing;
        const act = this.missingActions[member.id] ?? { kind: "keep" };
        const set = (x: MissingAction): void => {
          this.missingActions = { ...this.missingActions, [member.id]: x };
        };
        return html`<div class="stack" style="gap:6px;padding-top:8px;border-top:1px solid var(--ds-line)" data-missing=${entity}>
          <span class="wrap"><b>${member.decor_name || entity}</b>${member.decor_name ? html` <span class="small nb">${entity}</span>` : nothing}</span>
          <div class="seg" role="group" aria-label=${t("archive.missing_title", { n: 1 })}>
            <button class="btn chip" aria-pressed=${act.kind === "keep"} @click=${() => set({ kind: "keep" })}>${t("archive.keep")}</button>
            <button class="btn chip" data-action="missing-remove" aria-pressed=${act.kind === "remove"} @click=${() => set({ kind: "remove" })}>${t("archive.remove")}</button>
            <button class="btn chip" data-action="missing-replace" aria-pressed=${act.kind === "replace"} @click=${() => (this.replacingMissing = { memberId: member.id, entity })}>${t("replace.btn")}</button>
          </div>
          <span class="small wrap">${act.kind === "remove" ? t("archive.will_remove") : act.kind === "replace" ? t("archive.will_replace", { name: act.name }) : t("archive.will_keep")}</span>
        </div>`;
      })}
    </div>`;
  }

  private pickReplacement(e: CustomEvent<DevicePick>): void {
    const cur = this.replacingMissing;
    if (!cur) return;
    const r = e.detail.result;
    this.missingActions = { ...this.missingActions, [cur.memberId]: { kind: "replace", entity_id: r.entity_id, name: r.name ?? r.entity_id } };
    (e.target as HTMLElementTagNameMap["ds-device-picker"]).close();
  }

  private renderWouldSwitch(a: ArchivedView, check: RestoreCheck): unknown {
    const { t } = this.ctx;
    const list = check.would_switch;
    if (!list.length) return html`<p class="small muted wrap" data-restore="preview">${t("archive.preview_none")}</p>`;
    const name = (entity: string): string => this.deviceName(entity, a.members.find((m) => m.entity_id === entity)?.decor_name);
    const text = list.map((w) => `${name(w.entity_id)} ${w.state === "on" ? t("settings.state_on") : t("settings.state_off")}`).join(", ");
    return html`<p class="wrap" data-restore="preview"><b>${t("archive.preview_title")}</b> ${text}</p>`;
  }

  private openAfterRestore: string | null = null;

  private restoreClosed(): void {
    this.restoreTarget = null;
    this.restoring = false;
    const id = this.openAfterRestore;
    this.openAfterRestore = null;
    if (id) this.ctx.go({ view: "group", id }); // erst nach dem Schließen navigieren (Blatt nimmt history.back)
  }

  /** Ablauf laut Plan: ein atomarer Wiederherstellen-Befehl (übernehmen/zurücklassen), danach fehlende Geräte ersetzen. */
  private async doRestore(a: ArchivedView): Promise<void> {
    const r = this.restoreTarget;
    if (!r) return;
    const { api, t } = this.ctx;
    const plan = restorePlan(a, r.check, this.moves, this.missingActions, this.ctx.state.groups);
    if (plan.open.length) return;
    this.restoring = true;
    let restored = false;
    for (const step of plan.steps) {
      let call: Promise<unknown>;
      if (step.kind === "replace_here") call = api.memberReplace(step.group_id, step.member_id ?? "", step.entity_id ?? "");
      else call = api.restore(a.id, false, this.restoreAuto, step.move ?? [], step.drop ?? []);
      const ok = await this.ctx.run(call.then(() => true));
      if (!ok) {
        // vor dem Wiederherstellen: Blatt bleibt offen, Prüfung neu; danach: Gruppe ist zurück, Rest im Editor erledigen
        this.restoring = false;
        if (!restored) return void this.recheck();
        break;
      }
      if (step.kind === "restore") restored = true;
    }
    this.ctx.toast(t("toast.restored"));
    this.openAfterRestore = a.id;
    this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#restore")?.close();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-groups": DsGroups;
  }
}
