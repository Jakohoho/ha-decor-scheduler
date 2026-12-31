import { mdiPencilOutline } from "@mdi/js";
import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import { repeat } from "lit/directives/repeat.js";
import "./ds-sheet";
import "./ds-device-picker";
import type { DevicePick } from "./ds-device-picker";
import { conflictKey, normalizeCheck, otherMember, restorePlan, type MissingAction, type RestoreCheck, type RestoreConflict } from "../restore";
import { groupSwitch, occasionHead } from "./group-parts";
import { byOccasion, groupCounts, isAutomationActive } from "../derive";
import { fmtDate, fmtTime } from "../format";
import { STATUS_TONE } from "../reasons";
import { shared } from "../styles";
import type { ArchivedView, GroupView } from "../types";

/** Bereich Gruppen: nach Anlass, je Gruppe Automatik an/aus und der Weg in den Editor; Saison, Archiv, „+ Gruppe“. */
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
      .season {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-inline-start: auto;
      }
      .season .btn {
        padding: 4px 12px;
      }
      .group-head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 16px;
      }
      button.group-main {
        flex: 1 1 10rem;
        min-width: 0;
        min-height: 48px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        padding: 6px 0;
        border: 0;
        border-radius: 9px;
        background: transparent;
        text-align: start;
      }
      .group-accent {
        font-weight: 700;
        font-size: 1.0625rem;
      }
      .group-title {
        display: flex;
        align-items: center;
        gap: 4px;
        max-width: 100%;
        margin-bottom: 4px;
      }
      /* Feste Breite: Der Schalter springt nicht, wenn die Beschriftung von „an“ auf „aus“ wechselt */
      .group-switch {
        min-width: 5rem;
      }
      .create-group {
        align-self: flex-start;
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

  /** Saison beenden und starten öffnen je ein eigenes Blatt; beide Knöpfe nur, wenn es beides gibt. */
  private seasonActions(occasion: string, groups: GroupView[]): unknown {
    const { t } = this.ctx;
    const kinds = (["end", "start"] as const).filter((kind) => groups.some((g) => g.automation.enabled === (kind === "end")));
    return html`<div class="season" data-tour="season">
      ${kinds.map((kind) => html`<button class="btn" data-action="season-${kind}" aria-haspopup="dialog" @click=${() => this.ctx.seasonDialog(kind, occasion)}>${t(`season.${kind}`)}</button>`)}
    </div>`;
  }

  private groupBlock(g: GroupView): unknown {
    const { t, fmt, state: st } = this.ctx;
    const c = groupCounts(g);
    const auto = isAutomationActive(g.automation, st.now);
    const until = g.automation.enabled && !auto ? g.automation.paused_until : null;
    return html`<section class="card" aria-label=${g.name} data-group=${g.id}>
      <div class="group-head">
        <button class="group-main" @click=${() => this.ctx.go({ view: "group", id: g.id })} aria-label=${t("group.open", { name: g.name })}>
          <span class="group-title"><span class="group-accent wrap">${g.name}</span>${icon(mdiPencilOutline, true)}</span>
          <span class="status tone-${STATUS_TONE[g.status]} wrap"
            >${t(`status.${g.status}`)}${c.total ? html`\u00a0· <span class="nb">${t("group.count_on", { on: c.on, total: c.total })}</span>` : nothing}${c.unreachable
              ? html`\u00a0· <span class="unreachable">${t("group.unreachable", { n: c.unreachable })}</span>`
              : nothing}</span
          >
          ${until ? html`<span class="small muted wrap">${t("reason.not_controlled.paused_until", { until: `${fmtDate(until, fmt)}\u00a0${fmtTime(until, fmt)}` })}</span>` : nothing}
        </button>
        ${groupSwitch({
          kind: "automation",
          label: t("group.automation_of", { name: g.name }),
          text: html`${t("group.automation")} <b>${t(auto ? "group.automation_on" : until ? "group.automation_paused" : "group.automation_off")}</b>`,
          on: auto,
          change: (input) => void this.setAutomation(g.id, input.checked),
        })}
      </div>
    </section>`;
  }

  private async setAutomation(id: string, on: boolean): Promise<void> {
    await this.ctx.run(this.ctx.api.commandAutomation(id, on));
    this.requestUpdate(); // bei einem Fehler zurück auf den echten Zustand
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
      ${repeat(blocks, (b) => b.occasion, (b) => html`${occasionHead(t, b.occasion, b.groups.length, this.seasonActions(b.occasion, b.groups))}${repeat(b.groups, (g) => g.id, (g) => this.groupBlock(g))}`)}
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
    ${this.renderRestore()}`;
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
            <label class="cb"><input type="checkbox" .checked=${this.restoreAuto} @change=${(e: Event) => (this.restoreAuto = (e.target as HTMLInputElement).checked)} /><span>${t("archive.auto_on")}</span></label>
            ${this.restoreAuto ? this.renderWouldSwitch(r.a, r.check) : html`<p class="small muted wrap">${t("archive.preview_off")}</p>`}
            <p class="small muted wrap">${t("archive.restore_note")}</p>
          </div>
          <div slot="footer">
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
