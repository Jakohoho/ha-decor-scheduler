import { keyed } from "lit/directives/keyed.js";
import { css, html, nothing, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-group-card";
import "./ds-timebar";
import { displayName, isNoteworthy, notices, type Notice } from "../derive";
import { addDays, fmtDateLong, fmtTime, minutesOfDay } from "../format";
import { groupPlanSpans, hasPresence, isOffline, overviewPreview, presenceAffects, presenceChanges } from "../overview";
import { decisionLine } from "../reasons";
import { shared } from "../styles";
import type { GroupView, HistoryEntry } from "../types";
import type { Span } from "./ds-timebar";

/** Ein Grundzeitplan pro Gruppe; einzelne Geräte erscheinen nur bei Auffälligkeiten. */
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
        gap: 14px;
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
      .days {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
        font-size: 0.75rem;
        color: var(--ds-text2);
        padding: 0 2px;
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
        border: 1.5px solid var(--ds-accent);
      }
      .calendar summary {
        cursor: pointer;
        color: var(--ds-accent);
        min-height: 48px;
        padding: 12px 0;
      }
      .notes { border-top: 1px solid var(--ds-line); margin-bottom: -8px; }
      .notes summary {
        cursor: pointer;
        padding: 13px 0;
        min-height: 48px;
        font-weight: 600;
      }
      .notes .notice-btn { margin-bottom: 8px; }
      .group-content {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 0 16px 16px;
      }
      .empty {
        padding: 32px 16px;
        text-align: center;
      }
    `,
  ];

  @state() private offset = 0;
  @state() private onlyNoteworthy = false;
  @state() private history: HistoryEntry[] = [];
  @state() private plans = new Map<string, Span[] | "loading" | "error">();
  private loadedFor = "";
  private timer: ReturnType<typeof setInterval> | undefined;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) void this.loadHistory();
    this.timer = setInterval(() => void this.loadHistory(), 60_000);
  }

  disconnectedCallback(): void {
    clearInterval(this.timer);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("ctx") && this.ctx) {
      const { state, fmt, today } = this.ctx;
      const sig = JSON.stringify([today, fmt.tz, state.revision, Object.values(state.groups).map((g) => [g.id, g.revision])]);
      if (sig !== this.loadedFor) {
        this.loadedFor = sig;
        this.plans = new Map();
      }
    }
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

  private renderGroup(g: GroupView, day: string, date: string, list: Notice[]): unknown {
    const { fmt, state, t, today } = this.ctx;
    const todaySelected = day === today;
    const plan = this.plans.get(this.planKey(g.id, day));
    const localNotices = list.filter((n) => n.groupId === g.id);
    const changes = day <= today ? presenceChanges(this.history, g.id, day, fmt) : [];
    const affected = todaySelected && g.members.some((m) => presenceAffects(m.decision.code));
    const deviceNames = new Map(g.members.map((m) => [m.id, m]));
    const namesByEntity = new Map(g.members.map((m) => [m.entity_id, displayName(m)]));
    const mentioned = new Set(localNotices.map((n) => n.entityId));
    const other = g.members.filter((m) => isOffline(m) ||
      (todaySelected && isNoteworthy(m) && (!mentioned.has(m.entity_id) || presenceAffects(m.decision.code))),
    );
    const count = localNotices.length + other.length + changes.filter((c) => deviceNames.has(c.memberId)).length;
    if (this.onlyNoteworthy && !count) return nothing;
    return html`<section class="card" aria-label=${g.name}>
      <ds-group-head .ctx=${this.ctx} .group=${g}></ds-group-head>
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

  protected render(): unknown {
    const { t, fmt, state, today } = this.ctx;
    const day = this.dayKey();
    const date = fmtDateLong(`${day}T12:00:00Z`, { ...fmt, tz: "UTC" });
    const list = notices(state).filter((n) => n.kind !== "offline");
    const groups = state.group_order.map((id) => state.groups[id]).filter((g): g is GroupView => !!g);
    const dayLabels: [number, string][] = [
      [-1, t("overview.yesterday")],
      [0, t("overview.today")],
      [1, t("overview.tomorrow")],
    ];
    return html`<div class="page">
      <div>
        <h1>${t("nav.overview")}</h1>
        <details class="calendar"><summary class="wrap">
          ${this.offset === 0
            ? t("overview.sub_today", { date: date })
            : this.offset > 0
              ? t("overview.sub_plan", { date })
              : t("overview.sub_past", { date })}
          ${this.onlyNoteworthy ? html` · ${t("overview.only_noteworthy")}` : nothing}
        </summary>
      <div class="days" role="group" aria-label=${t("overview.day_choice")}>
        ${dayLabels.map(
          ([o, label]) => html`<button class="btn chip" aria-pressed=${this.offset === o} @click=${() => (this.offset = o)}>${label}</button>`,
        )}
        <label class="field" style="min-width:150px;flex:0 1 190px">
          <span class="sr">${t("overview.pick_day")}</span>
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
        <button class="btn chip" aria-pressed=${this.onlyNoteworthy} @click=${() => (this.onlyNoteworthy = !this.onlyNoteworthy)}>${t("overview.only_noteworthy")}</button>
      </div>
        </details>

      </div>
      ${this.renderNotices(list.filter((n) => !n.groupId))}
      ${!state.master
        ? html`<div class="banner"><span class="grow wrap">${t("overview.master_off")}</span><button class="btn" @click=${() => this.ctx.openSheet("master")}>${t("master.resume")}</button></div>`
        : nothing}
      <div class="legend" aria-hidden="true">
        <span><i class="s"></i>${t("legend.soll")}</span>
        ${this.offset === 0 ? html`<span>${t("legend.now", { time: fmtTime(state.now, fmt) })}</span>` : nothing}
      </div>
      ${groups.length
        ? groups.map((g) => this.renderGroup(g, day, date, list))
        : html`<div class="card empty stack" style="align-items:center">
            <h2>${t("overview.empty_title")}</h2>
            <p class="muted">${t("overview.empty_text")}</p>
            <button class="btn primary" @click=${() => this.ctx.openSheet("create")}>${icon("plus")}${t("groups.new")}</button>
          </div>`}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-overview": DsOverview;
  }
}
