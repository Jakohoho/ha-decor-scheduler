import { keyed } from "lit/directives/keyed.js";
import { live } from "lit/directives/live.js";
import { repeat } from "lit/directives/repeat.js";
import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-group-card";
import "./ds-sheet";
import "./ds-timebar";
import "./ds-timed";
import type { TimedConfirm } from "./ds-timed";
import { groupSwitch, occasionHead } from "./group-parts";
import { byOccasion, displayName, groupCounts, groupParts, isHeld, isNoteworthy, notices, sameTemporary, scopeOn, temporaryLines, type GroupPart, type Notice } from "../derive";
import { addDays, fmtDate, fmtDateLong, fmtTime, minutesOfDay } from "../format";
import { groupPlanSpans, hasPresence, isOffline, isOn, overviewPreview, presenceAffects, presenceChanges } from "../overview";
import { decisionLine, executionNote } from "../reasons";
import { shared } from "../styles";
import type { GroupView, HistoryEntry, MemberView } from "../types";
import type { Span } from "./ds-timebar";

/** So lange zeigt ein Schalter das Ziel, wenn das Gerät sich nicht meldet; danach wieder den echten Zustand. */
const SWITCH_WAIT_MS = 15_000;

/**
 * Übersicht nach Anlass: je Gruppe Zeitplan und Schalter von Hand (Automatik an: mit Endzeit, sonst nur an/aus).
 * Geräte zum direkten Schalten sind aufklappbar, nach Untergruppen geordnet; auch eine Untergruppe lässt sich als Ganzes
 * schalten. Auffälligkeiten stehen darunter. Tag und Filter wählt ein Blatt.
 */
@customElement("ds-overview")
export class DsOverview extends DsBase {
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
      .notice-btn {
        width: 100%;
        text-align: start;
        border: 0;
        min-height: 48px;
      }
      .notice-btn .txt {
        flex: 1 1 auto;
        min-width: 0;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
        font-size: 0.75rem;
        color: var(--ds-text2);
      }
      .legend i {
        display: inline-block;
        width: 22px;
        height: 10px;
        border-radius: 4px;
        margin-inline-end: 6px;
        vertical-align: middle;
      }
      .legend .s {
        border: 1.5px solid var(--ds-light-line);
        background: var(--ds-light-soft);
      }
      /* Schalter und Gruppenname beginnen auf gleicher Höhe, egal wie viele Zeilen darunter stehen */
      .group-row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding-inline-end: 16px;
      }
      .group-row .group-switch {
        margin-block: 16px 12px;
      }
      /* So breit wie das längste Wort: Der Schalter schließt mit der Zeitleiste ab, der Name bekommt den Rest.
         Nur auf Deutsch, in den anderen Sprachen bräuchte die Beschriftung dadurch mehr Zeilen. */
      .group-row .group-switch:lang(de) {
        width: min-content;
      }
      .group-row ds-group-head {
        flex: 1 1 auto;
        min-width: 0;
      }
      .control {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 10px;
        margin: 0 16px 12px;
        padding: 8px 12px;
        border-radius: var(--ds-radius-in);
        font-size: 0.875rem;
        background: var(--ds-surface);
      }
      /* Von Hand geschaltet: Farbe der Bedienung */
      :is(.control.temp, .part-note) {
        background: var(--ds-accent-soft);
      }
      .control > svg {
        color: var(--ds-text2);
      }
      .control.temp > svg {
        color: var(--ds-accent);
      }
      .control > span {
        flex: 1 1 12rem;
        min-width: 0;
      }
      .control .btn {
        margin-inline-start: auto;
      }
      /* Die Zeile ist als Tippziel hoch genug, zugeklappt braucht sie keinen Rand darunter */
      .notes { border-top: 1px solid var(--ds-line); margin-bottom: -16px; }
      .notes[open] { padding-bottom: 8px; }
      .notes summary {
        cursor: pointer;
        padding: 13px 0;
        min-height: 48px;
        font-weight: 600;
      }
      .notes .notice-btn { margin-bottom: 8px; }
      .parts {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin: 0 16px 12px;
      }
      .part {
        border: 1px solid var(--ds-line);
        border-inline-start: 4px solid var(--ds-outline);
        border-radius: var(--ds-radius-in);
        overflow: hidden;
      }
      .part-head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        background: var(--ds-surface);
      }
      .part-note {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 10px;
        padding: 8px 12px;
      }
      .part-note span {
        flex: 1 1 8rem;
      }
      .part .devices {
        padding-inline: 12px;
        border-bottom: 0;
      }
      .devices {
        list-style: none;
        margin: 0;
        padding: 0;
        border-block: 1px solid var(--ds-line);
      }
      .devices li + li {
        border-top: 1px solid var(--ds-line);
      }
      .devices label {
        display: flex;
        align-items: center;
        gap: 12px;
        box-sizing: border-box;
        min-height: 56px;
        padding-block: 8px;
        cursor: pointer;
      }
      .devices label.off {
        cursor: default;
      }
      :is(.devices, .part-head) .txt {
        display: flex;
        flex-direction: column;
      }
      .no-devices {
        padding: 0 16px 12px;
      }
      .group-content {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 0 16px 16px;
      }
      /* Das SVG hat über dem Balken 7 px Luft für die Jetzt-Linie */
      .group-content ds-timebar {
        pointer-events: none; /* ragt in die Kopfzeile */
        margin-top: -8px;
      }
      .empty {
        padding: 32px 16px;
        text-align: center;
      }
    `,
  ];

  @state() private offset = 0;
  @state() private onlyNoteworthy = false;
  /** Blatt „Tag wählen“ (Tag und Filter). */
  @state() private dayOpen = false;
  /** Blatt „Vorübergehend an/aus“ für diese Gruppe oder Untergruppe, vorbelegt mit dem gewünschten Zustand. */
  @state() private timed: { id: string; part: string | null; on: boolean; devices: string } | null = null;
  @state() private history: HistoryEntry[] = [];
  @state() private plans = new Map<string, Span[] | "loading" | "error">();
  /** Aufgeklappte Gruppen (Geräteliste). */
  @state() private expanded = new Set<string>();
  /** Gerade geschaltet (Entity-ID, Gruppen-ID oder „Gruppe/Untergruppe“): gewünschter Zustand, bis er gemeldet wird. */
  @state() private switching = new Map<string, boolean>();
  /** Laufender Befehl je Gerät oder Gruppe: Nur der neueste darf die Warteanzeige beenden. */
  private waits = new Map<string, { devices: string; timer?: ReturnType<typeof setTimeout> }>();
  private loadedFor = "";
  private timer: ReturnType<typeof setInterval> | undefined;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) void this.loadHistory();
    this.timer = setInterval(() => void this.loadHistory(), 60_000);
  }

  disconnectedCallback(): void {
    clearInterval(this.timer);
    for (const id of this.waits.keys()) this.settle(id);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    // Geschaltet, während die Automatik gerade ausging: gar nicht erst öffnen
    if ((changed as Map<string, unknown>).has("timed") && this.timedObsolete()) this.timed = null;
    if (changed.has("ctx") && this.ctx) {
      const { state, fmt, today } = this.ctx;
      const sig = JSON.stringify([today, fmt.tz, state.revision, Object.values(state.groups).map((g) => [g.id, g.revision])]);
      if (sig !== this.loadedFor) {
        this.loadedFor = sig;
        this.plans = new Map();
      }
      for (const [id, on] of this.switching) {
        if (this.waits.get(id)?.devices !== this.scopeDevices(id) || this.reported(id, on)) this.settle(id);
      }
    }
  }

  /** Schlüssel für Schalter und Warteanzeige einer Gruppe oder Untergruppe (Gruppen-IDs enthalten nie „/“). */
  private scopeKey(g: GroupView, part: string | null): string {
    return part === null ? g.id : `${g.id}/${part}`;
  }

  /** Gruppe und Untergruppe zu einem Schlüssel; null bei einem einzelnen Gerät. */
  private scopeOf(key: string): { g: GroupView; part: string | null } | null {
    const cut = key.indexOf("/");
    const g = this.ctx.state.groups[cut < 0 ? key : key.slice(0, cut)];
    return g ? { g, part: cut < 0 ? null : key.slice(cut + 1) } : null;
  }

  /**
   * Zeigt der gemeldete Stand den gewünschten Zustand? Mit Automatik steht das Soll sofort fest, ein Gerät, das nicht
   * reagiert, hält Gruppe und Untergruppe also nicht auf. Ohne Automatik und bei einzelnen Geräten zählt die Rückmeldung.
   */
  private reported(key: string, on: boolean): boolean {
    const scope = this.scopeOf(key);
    const members = this.scopeMembers(key);
    if (scope && members.every((m) => !isHeld(scope.g, m.subgroup_id))) return scopeOn(scope.g, scope.part) === on;
    return members.every((m) => !m.exists || isOffline(m) || m.state === (on ? "on" : "off"));
  }

  private scopeMembers(key: string): MemberView[] {
    const { groups } = this.ctx.state;
    const scope = this.scopeOf(key);
    if (scope) return scope.part === null ? scope.g.members : scope.g.members.filter((m) => m.subgroup_id === scope.part);
    return Object.values(groups).flatMap((x) => x.members).filter((m) => m.entity_id === key);
  }

  /** Geräte eines Schalters als Kennung: Ändert sich die Zuordnung, gelten offener Dialog und Warteanzeige nicht mehr. */
  private scopeDevices(key: string): string {
    return this.scopeMembers(key).map((m) => m.entity_id).sort().join();
  }

  private toggleGroup(id: string): void {
    const next = new Set(this.expanded);
    if (!next.delete(id)) next.add(id);
    this.expanded = next;
  }

  /** Warteanzeige beenden, eine noch ausstehende Antwort zählt dann nicht mehr. */
  private settle(id: string): void {
    clearTimeout(this.waits.get(id)?.timer);
    this.waits.delete(id);
    const next = new Map(this.switching);
    next.delete(id);
    this.switching = next;
  }

  /** Befehl senden und den gewünschten Zustand zeigen, bis er gemeldet wird. `id`: siehe `switching`. */
  private async send(id: string, on: boolean, call: Promise<unknown>, ok?: string): Promise<boolean> {
    clearTimeout(this.waits.get(id)?.timer);
    const wait: { devices: string; timer?: ReturnType<typeof setTimeout> } = { devices: this.scopeDevices(id) };
    this.waits.set(id, wait);
    this.switching = new Map(this.switching).set(id, on);
    const res = await this.ctx.run(call, ok);
    if (this.waits.get(id) === wait) {
      if (res === undefined) this.settle(id); // Fehler (Toast kommt aus run) oder Vorführmodus
      else wait.timer = setTimeout(() => this.settle(id), SWITCH_WAIT_MS);
    }
    return res !== undefined;
  }

  /** Automatik an: nach der Endzeit fragen. Sonst gibt es nichts zu überschreiben, also direkt schalten. */
  private switchScope(g: GroupView, part: string | null, input: HTMLInputElement): void {
    const on = input.checked;
    const { api, t } = this.ctx;
    if (isHeld(g, part)) {
      void this.send(this.scopeKey(g, part), on, api.commandSwitch({ ...this.scope(g.id, part), state: on }), t(on ? "toast.switched_on" : "toast.switched_off"));
      return;
    }
    input.checked = !on; // bis zur Bestätigung gilt der bisherige Zustand
    this.timed = { id: g.id, part, on, devices: this.scopeDevices(this.scopeKey(g, part)) };
  }

  private scope(groupId: string, part: string | null): { group_id: string; subgroup_id?: string } {
    return { group_id: groupId, ...(part === null ? {} : { subgroup_id: part }) };
  }

  private async confirmTimed(e: CustomEvent<TimedConfirm>): Promise<void> {
    const { api, t } = this.ctx;
    const { state: on, params, done } = e.detail;
    const g = this.timed && this.ctx.state.groups[this.timed.id];
    if (!this.timed || !g || this.timedObsolete()) return done(false);
    const { part } = this.timed;
    done(await this.send(this.scopeKey(g, part), on, api.commandTemporary({ ...this.scope(g.id, part), state: on, ...params }), t("toast.temporary")));
  }

  /** (Unter-)Gruppe weg, andere Geräte darin oder Automatik inzwischen aus (z. B. an einem anderen Gerät): Dann gibt es keine Endzeit mehr zu wählen. */
  private timedObsolete(): boolean {
    if (!this.timed) return false;
    const { id, part, devices } = this.timed;
    const g = this.ctx.state.groups[id];
    return !g || isHeld(g, part) || this.scopeDevices(this.scopeKey(g, part)) !== devices;
  }

  protected firstUpdated(): void {
    void this.loadHistory();
  }

  private async loadHistory(): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.history({ days: 8, limit: 1000 }));
    if (res) this.history = res.entries;
  }

  private dayKey(): string {
    return addDays(this.ctx.today, this.offset);
  }

  private planKey(groupId: string, day: string): string {
    return JSON.stringify([groupId, day]);
  }

  private async loadPlan(g: GroupView, day: string): Promise<void> {
    const key = this.planKey(g.id, day);
    const sig = this.loadedFor;
    this.plans = new Map(this.plans).set(key, "loading");
    const { api, run, fmt } = this.ctx;
    const res = await run(api.preview({ group_id: g.id, ...overviewPreview(day) }));
    if (sig !== this.loadedFor) return;
    this.plans = new Map(this.plans).set(key, res ? groupPlanSpans(res.days, day, fmt) : "error");
  }

  protected updated(): void {
    if (this.timedObsolete()) this.shadowRoot?.querySelector("ds-timed-sheet")?.close();
    const day = this.dayKey();
    for (const g of Object.values(this.ctx.state.groups)) {
      if (!this.plans.has(this.planKey(g.id, day))) void this.loadPlan(g, day);
    }
  }

  private noticeText(n: Notice): string {
    return this.ctx.t(`notice.${n.kind}`, { device: n.memberName ?? n.entityId ?? "", group: n.groupName ?? "" });
  }

  private renderNotices(list: Notice[]): unknown {
    if (!list.length) return nothing;
    const { t, narrow } = this.ctx;
    if (narrow) {
      return html`<button class="banner notice-btn ${list[0]?.severity === "error" ? "error" : ""}" @click=${() => this.ctx.openSheet("notices")}>
        ${icon("alert")}<span class="txt">${t("notice.count", { n: list.length })}</span>${icon("chevronRight")}
      </button>`;
    }
    const shown = list.slice(0, 3);
    return html`<div class="stack" style="gap:8px">
      ${shown.map(
        (n) => html`<button class="banner notice-btn ${n.severity === "error" ? "error" : n.severity === "info" ? "info" : ""}" @click=${() => this.openNotice(n)}>
          ${icon(n.severity === "info" ? "info" : "alert")}<span class="txt wrap">${this.noticeText(n)}</span>${icon("chevronRight")}
        </button>`,
      )}
      ${list.length > shown.length
        ? html`<button class="btn ghost" @click=${() => this.ctx.openSheet("notices")}>${t("notice.more", { n: list.length - shown.length })}</button>`
        : nothing}
    </div>`;
  }

  private openNotice(n: Pick<Notice, "groupId" | "entityId">): void {
    if (n.entityId && n.groupId) this.ctx.openDevice(n.entityId, n.groupId);
    else if (n.groupId) this.ctx.go({ view: "group", id: n.groupId });
    else this.ctx.openSheet("notices");
  }

  private renderDevices(g: GroupView): unknown {
    const { t } = this.ctx;
    if (!g.members.length) return html`<p class="no-devices small muted wrap">${t("overview.no_devices")}</p>`;
    return html`<div class="parts">
      ${repeat(groupParts(g), (p) => p.id, (p) => (p.id === null ? this.deviceList(g, p.members) : this.renderPart(g, p)))}
    </div>`;
  }

  /** Untergruppe: eigener Schalter für alle ihre Geräte, darunter die Geräte. */
  private renderPart(g: GroupView, p: GroupPart): unknown {
    const { t } = this.ctx;
    const name = p.name || t("editor.subgroup_unnamed");
    const on = this.switching.get(this.scopeKey(g, p.id)) ?? scopeOn(g, p.id);
    // Hält die ganze Gruppe an, steht der Grund schon über den Geräten
    const paused = !g.automation.hold && isHeld(g, p.id);
    return html`<section class="part" data-part=${p.id} aria-label=${name}>
      <label class="part-head">
        <span class="grow txt">
          <b class="wrap">${name}</b>
          <span class="small wrap">${t("group.count_on", { on: p.members.filter(isOn).length, total: p.members.length })} · ${t("group.by_hand")}</span>
          ${paused ? html`<span class="small muted wrap" data-control="hold">${t("overview.hold", { reason: "subgroup_paused" })}</span>` : nothing}
        </span>
        <span class="switch"><input type="checkbox" role="switch" aria-label=${t("group.manual_of", { name })} .checked=${live(on)}
          ?disabled=${p.members.every((m) => !m.exists || isOffline(m))} @change=${(e: Event) => this.switchScope(g, p.id, e.target as HTMLInputElement)} /></span>
      </label>
      ${p.members.some((m) => m.override)
        ? html`<div class="part-note"><span class="small wrap">${t("overview.part_manual")}</span><button class="btn" data-action="part-clear" @click=${() => void this.ctx.run(this.ctx.api.commandClear({ group_id: g.id, subgroup_id: p.id ?? undefined }), t("toast.cleared"))}>${t("device.clear")}</button></div>`
        : nothing}
      ${this.deviceList(g, p.members)}
    </section>`;
  }

  private deviceList(g: GroupView, members: MemberView[]): unknown {
    const { t } = this.ctx;
    return html`<ul class="devices">
      ${repeat(members, (m) => m.id, (m) => {
        const usable = m.exists && !isOffline(m);
        const wanted = this.switching.get(m.entity_id);
        const on = wanted ?? isOn(m);
        const note = !usable
          ? t("exec.unavailable")
          : wanted !== undefined
            ? t("exec.pending")
            : (executionNote(m, t) ?? t(on ? "settings.state_on" : "settings.state_off"));
        return html`<li><label class=${usable ? "" : "off"} data-device=${m.entity_id}>
          <span class="grow txt"><span class="wrap">${displayName(m)}</span><span class="small muted wrap">${note}</span></span>
          <span class="switch"><input type="checkbox" role="switch" aria-label=${displayName(m)} .checked=${live(on)} ?disabled=${!usable}
            @change=${(e: Event) => {
              const state = (e.target as HTMLInputElement).checked;
              void this.send(m.entity_id, state, this.ctx.api.commandSwitch({ group_id: g.id, member_ids: [m.id], state }));
            }} /></span>
        </label></li>`;
      })}
    </ul>`;
  }

  private timedName(): string {
    const g = this.ctx.state.groups[this.timed?.id ?? ""];
    const part = g?.config.subgroups.find((s) => s.id === this.timed?.part);
    return part ? part.name || this.ctx.t("editor.subgroup_unnamed") : (g?.name ?? "");
  }

  private groupSwitch(g: GroupView): unknown {
    const { t } = this.ctx;
    const c = groupCounts(g);
    const on = this.switching.get(g.id) ?? scopeOn(g, null);
    return groupSwitch({
      kind: "manual",
      label: t("group.manual_of", { name: g.name }),
      text: html`<b>${t("group.now", { state: on ? "on" : "off" })}</b><br />${t("group.by_hand")}`,
      on,
      disabled: !c.total || g.members.every((m) => !m.exists || isOffline(m)),
      change: (input) => this.switchScope(g, null, input),
    });
  }

  /** Was der Schalter gerade überschreibt (bis wann) oder warum er nur an/aus kann. */
  private renderControl(g: GroupView): unknown {
    const { t, fmt } = this.ctx;
    const hold = g.automation.hold;
    const when = (iso: string): string => `${fmtDate(iso, fmt)}\u00a0${fmtTime(iso, fmt)}`;
    const temps = temporaryLines(g).map((x) => {
      const p = { n: x.memberIds.length, state: x.state ? "on" : "off", until: when(x.until) };
      // Ohne Automatik gibt es nichts zu überschreiben, der Zustand endet trotzdem von selbst
      const note = t("reason.temporary", p);
      const part = g.config.subgroups.find((s) => s.id === x.part);
      const name = part && (part.name || t("editor.subgroup_unnamed"));
      const text = x.held
        ? x.all ? note : t("overview.device_note", { device: name ?? t("editor.devices_n", { n: p.n }), note })
        : x.all ? t("overview.temp_all", p) : name ? t("overview.temp_part", { ...p, name }) : t("overview.temp_some", p);
      return html`<div class="control temp" data-control="temporary">${icon("clock", true)}<span class="wrap">${text}</span>
        ${x.held ? nothing : html`<button class="btn" data-action="clear" @click=${() => void this.ctx.run(this.ctx.api.commandClear({ group_id: g.id, member_ids: x.memberIds }), t("toast.cleared"))}>${t("device.clear")}</button>`}
      </div>`;
    });
    if (!hold || !g.members.length) return temps;
    const until = g.automation.paused_until;
    return html`${temps}<div class="control" data-control="hold">${icon("pause", true)}<span class="wrap">${t("overview.hold", { reason: hold, until: until ? when(until) : "" })}</span></div>`;
  }

  private isVisible(g: GroupView, day: string, list: Notice[]): boolean {
    return !this.onlyNoteworthy || (day === this.ctx.today && g.members.some((m) => m.temporary)) || this.noteCount(this.groupNotes(g, day, list)) > 0;
  }

  private groupNotes(g: GroupView, day: string, list: Notice[]) {
    const { fmt, today } = this.ctx;
    const localNotices = list.filter((n) => n.groupId === g.id);
    const changes = day <= today ? presenceChanges(this.history, g.id, day, fmt).filter((c) => g.members.some((m) => m.id === c.memberId)) : [];
    const mentioned = new Set(localNotices.map((n) => n.entityId));
    // Gilt „Vorübergehend“ für die ganze Gruppe oder eine Untergruppe, steht das schon mit Namen über dem Zeitplan
    const covered = new Set(sameTemporary(g) ? g.members.map((m) => m.id) : temporaryLines(g).flatMap((x) => (x.part === null ? [] : x.memberIds)));
    const other = g.members.filter((m) => isOffline(m) ||
      (day === today && isNoteworthy(m) && !(covered.has(m.id) && m.decision.code === "temporary" && (m.execution === "pending" || m.decision.target === (m.state === "on"))) &&
        (!mentioned.has(m.entity_id) || presenceAffects(m.decision.code))),
    );
    return { localNotices, changes, other };
  }

  private noteCount(n: { localNotices: unknown[]; changes: unknown[]; other: unknown[] }): number {
    return n.localNotices.length + n.other.length + n.changes.length;
  }

  private renderGroup(g: GroupView, day: string, date: string, list: Notice[]): unknown {
    const { fmt, state, t, today } = this.ctx;
    const todaySelected = day === today;
    const plan = this.plans.get(this.planKey(g.id, day));
    const notes = this.groupNotes(g, day, list);
    const { localNotices, changes, other } = notes;
    const count = this.noteCount(notes);
    const affected = todaySelected && g.members.some((m) => presenceAffects(m.decision.code));
    const deviceNames = new Map(g.members.map((m) => [m.id, m]));
    const namesByEntity = new Map(g.members.map((m) => [m.entity_id, displayName(m)]));
    return html`<section class="card" aria-label=${g.name} data-group=${g.id}>
      <div class="group-row">
        <ds-group-head .ctx=${this.ctx} .group=${g} .expanded=${this.expanded.has(g.id)} @group-toggle=${() => this.toggleGroup(g.id)}></ds-group-head>
        ${this.groupSwitch(g)}
      </div>
      ${this.renderControl(g)}
      ${this.expanded.has(g.id) ? this.renderDevices(g) : nothing}
      <div class="group-content">
        ${plan === "error"
          ? html`<button class="btn" @click=${() => void this.loadPlan(g, day)}>${t("overview.plan_retry")}</button>`
          : Array.isArray(plan)
            ? html`<ds-timebar data-tour="timebar" .soll=${plan}
                .now=${todaySelected ? minutesOfDay(state.now, fmt) : null}
                label=${t("overview.group_plan", { name: g.name, day: date })}></ds-timebar>`
            : html`<span class="small muted" role="status">${t("overview.plan_loading")}</span>`}
        ${hasPresence(g)
          ? html`<p class="small muted wrap">${t(day > today
              ? "overview.presence_future"
              : affected || changes.length ? "overview.presence_effect" : "overview.presence_no_effect")}</p>`
          : nothing}
        ${count ? keyed([g.id, day].join(":"), html`<details class="notes">
        <summary>${t("notice.count", { n: count })}</summary>
        ${localNotices.map((n) => this.renderAlert(n, this.noticeText({ ...n, memberName: n.memberName ?? namesByEntity.get(n.entityId ?? "") })))}
        ${other.map((m) => {
          const name = displayName(m);
          const offline = isOffline(m);
          const line = decisionLine(m.decision, { t, fmt, today }, m);
          return this.renderAlert({ groupId: g.id, entityId: m.entity_id, severity: offline ? "warn" : "info" },
            offline ? [t("overview.offline", { device: name }), todaySelected && presenceAffects(m.decision.code) ? line : ""].filter(Boolean).join(" · ")
              : t("overview.device_note", { device: name, note: line }));
        })}
        ${changes.map((change) => {
          const member = deviceNames.get(change.memberId);
          if (!member) return nothing;
          return this.renderAlert({ groupId: g.id, entityId: member.entity_id, severity: "info" },
            t(`overview.presence_${change.kind}`, { device: displayName(member), time: fmtTime(change.time, fmt) }));
        })}
        </details>`) : nothing}
      </div>
    </section>`;
  }

  private renderAlert(n: Pick<Notice, "groupId" | "entityId" | "severity">, line: string): unknown {
    return html`<button class="banner notice-btn ${n.severity === "error" ? "error" : n.severity === "info" ? "info" : ""}"
        @click=${() => this.openNotice(n)}>
      ${icon(n.severity === "info" ? "info" : "alert")}<span class="txt wrap">${line}</span>${icon("chevronRight")}
    </button>`;
  }

  private dayText(date: string): string {
    return this.ctx.t(this.offset === 0 ? "overview.sub_today" : this.offset > 0 ? "overview.sub_plan" : "overview.sub_past", { date });
  }

  private renderDaySheet(day: string): unknown {
    const { t, today } = this.ctx;
    const dayLabels: [number, string][] = [
      [-1, t("overview.yesterday")],
      [0, t("overview.today")],
      [1, t("overview.tomorrow")],
    ];
    return html`<ds-sheet id="day" ?open=${this.dayOpen} heading=${t("overview.day_choice")} closeLabel=${t("common.close")} @sheet-closed=${() => (this.dayOpen = false)}>
      ${this.dayOpen
        ? html`<div class="stack">
            <div class="seg" role="group" aria-label=${t("overview.day_choice")}>
              ${dayLabels.map(
                ([o, label]) => html`<button class="btn chip" aria-pressed=${this.offset === o} @click=${() => (this.offset = o)}>${label}</button>`,
              )}
            </div>
            <label class="field">${t("overview.pick_day")}
              <input
                type="date"
                .value=${day}
                min=${addDays(today, -7)}
                @change=${(e: Event) => {
                  const v = (e.target as HTMLInputElement).value;
                  if (v && (e.target as HTMLInputElement).validity.valid) this.offset = Math.round((Date.parse(`${v}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
                }}
              />
            </label>
            <label class="cb"><input type="checkbox" .checked=${this.onlyNoteworthy} @change=${(e: Event) => (this.onlyNoteworthy = (e.target as HTMLInputElement).checked)} /><span>${t("overview.only_noteworthy")}</span></label>
          </div>`
        : nothing}
    </ds-sheet>`;
  }

  protected render(): unknown {
    const { t, fmt, state } = this.ctx;
    const day = this.dayKey();
    const date = fmtDateLong(`${day}T12:00:00Z`, { ...fmt, tz: "UTC" });
    const list = notices(state).filter((n) => n.kind !== "offline");
    const occasions = byOccasion(state);
    const visible = occasions
      .map((o) => ({ ...o, groups: o.groups.filter((g) => this.isVisible(g, day, list)) }))
      .filter((o) => o.groups.length);
    // lang auch hier: WebKit wertet :lang() nach einem Sprachwechsel sonst nicht neu aus
    return html`<div class="page lights" lang=${fmt.lang}>
      <div>
        <div class="page-head">
          <h1>${t("nav.overview")}</h1>
          <button class="btn" data-action="day" aria-haspopup="dialog" @click=${() => (this.dayOpen = true)}>${icon("calendar", true)}<span class="wrap">${this.dayText(date)}</span></button>
        </div>
        ${this.onlyNoteworthy ? html`<p class="small muted">${t("overview.only_noteworthy")}</p>` : nothing}
      </div>
      ${this.renderNotices(list.filter((n) => !n.groupId))}
      ${!state.master
        ? html`<div class="banner"><span class="grow wrap">${t("overview.master_off")}</span><button class="btn" @click=${() => this.ctx.openSheet("master")}>${t("master.resume")}</button></div>`
        : nothing}
      <div class="legend" aria-hidden="true">
        <span><i class="s"></i>${t("legend.soll")}</span>
        ${this.offset === 0 ? html`<span>${t("legend.now", { time: fmtTime(state.now, fmt) })}</span>` : nothing}
      </div>
      ${occasions.length
        ? visible.length
          ? repeat(visible, (o) => o.occasion, (o) => html`${occasionHead(t, o.occasion, o.groups.length)}
              ${repeat(o.groups, (g) => g.id, (g) => this.renderGroup(g, day, date, list))}`)
          : html`<p class="muted">${t("notice.none")}</p>`
        : html`<div class="card empty stack" style="align-items:center">
            <h2>${t("overview.empty_title")}</h2>
            <p class="muted">${t("overview.empty_text")}</p>
            <button class="btn primary" @click=${() => this.ctx.openSheet("create")}>${icon("plus")}${t("groups.new")}</button>
          </div>`}
    </div>
    ${this.renderDaySheet(day)}
    <ds-timed-sheet .ctx=${this.ctx} ?open=${!!this.timed} .initialState=${this.timed?.on ?? true} heading=${t("timed.temporary_title", { name: this.timedName() })}
      @timed-closed=${() => (this.timed = null)} @timed-confirm=${(e: CustomEvent<TimedConfirm>) => void this.confirmTimed(e)}></ds-timed-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-overview": DsOverview;
  }
}
