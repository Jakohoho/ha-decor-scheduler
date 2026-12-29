import { css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-inputs";
import "./ds-sheet";
import { checkText } from "../codes";
import { notices, type Notice } from "../derive";
import { fmtDate, fmtTime } from "../format";
import { actionText, configSummary } from "../history-text";
import { OCCASIONS } from "../icons";
import { normalizeConfigRestore } from "../restore";
import { nextDate } from "../season";
import { shared } from "../styles";
import type { ConfigHistoryItem, ConfigRestoreReport, ReleaseResult, SeasonCandidate } from "../types";

type Release = { kind: "archive" | "delete" | "remove-member"; groupId: string; memberId?: string; name: string; devicesOn: number };

/** Alle Blätter, die nicht zu einer Ansicht gehören: Hauptschalter, Einstellungen, Anlegen, Saison, Abgabe, Hinweise. */
@customElement("ds-dialogs")
export class DsDialogs extends DsBase {
  static styles = [
    shared,
    css`
      .cb {
        display: flex;
        gap: 12px;
        align-items: center;
        min-height: 48px;
      }
      .cb input {
        width: 24px;
        height: 24px;
        flex: none;
      }
      .set {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        justify-content: space-between;
        min-height: 48px;
      }
      ul.plain {
        margin: 0;
        padding-inline-start: 20px;
      }
    `,
  ];

  @state() private sheet: "" | "master" | "settings" | "create" | "notices" | "season" | "release" | "discard" | "history" | "names" = "";
  // Erstellen
  @state() private newName = "";
  @state() private newOccasion = "weihnachten";
  @state() private newTemplate = "morning_evening";
  // Saison
  @state() private season: { kind: "end" | "start"; occasion: string; groups: SeasonCandidate[]; picked: Set<string>; turnOff: boolean } | null = null;
  // Abgabe
  @state() private release: Release | null = null;
  @state() private withDevices = true;
  @state() private turnOff = true;
  @state() private results: ReleaseResult[] | null = null;
  // Verlauf der Konfiguration
  @state() private configHistory: ConfigHistoryItem[] = [];
  @state() private userNames: Record<string, string> = {};
  @state() private restoreInfo: { item: ConfigHistoryItem; report: ConfigRestoreReport; revision: number; stale?: boolean } | null = null;
  @state() private restoring = false;
  @state() private namesAll: { entity_id: string; decor_name: string }[] | null = null;
  private discardNext: (() => void) | null = null;
  private releaseResolve: ((ok: boolean) => void) | null = null;

  disconnectedCallback(): void {
    this.cancelRelease();
    super.disconnectedCallback();
  }

  private cancelRelease(): void {
    const resolve = this.releaseResolve;
    this.releaseResolve = null;
    this.release = null;
    resolve?.(false);
  }

  open(name: "master" | "settings" | "create" | "notices"): void {
    if (name === "create") {
      this.newName = "";
      this.newOccasion = "weihnachten";
      this.newTemplate = "morning_evening";
    }
    this.sheet = name;
  }

  async openSeason(kind: "end" | "start", occasion: string): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.seasonDryRun(kind, occasion));
    if (!res) return;
    const picked = new Set(res.groups.map((g) => g.group_id));
    const on = res.groups.reduce((n, g) => n + Number(g.devices_on ?? 0), 0);
    this.season = { kind, occasion, groups: res.groups, picked, turnOff: on > 0 };
    this.sheet = "season";
  }

  openRelease(p: Release): Promise<boolean> {
    this.cancelRelease();
    this.release = { ...p };
    this.withDevices = true;
    this.turnOff = p.devicesOn > 0;
    this.results = null;
    this.sheet = "release";
    return new Promise<boolean>((resolve) => {
      this.releaseResolve = resolve;
    });
  }

  openDiscard(next: () => void): void {
    this.discardNext = next;
    this.sheet = "discard";
  }

  /** Navigation erst nach dem Schließen: das Blatt nimmt beim Schließen seinen Verlaufseintrag zurück (history.back). */
  private afterClose: (() => void) | null = null;

  private close(): void {
    this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>(`#${this.sheet}`)?.close();
  }

  private closed = (): void => {
    this.sheet = "";
    this.restoreInfo = null;
    this.restoring = false;
    this.cancelRelease();
    const next = this.afterClose;
    this.afterClose = null;
    next?.();
  };

  protected render(): unknown {
    return html`${this.master()} ${this.settings()} ${this.create()} ${this.noticesSheet()} ${this.seasonSheet()} ${this.releaseSheet()} ${this.discardSheet()} ${this.historySheet()} ${this.namesSheet()}`;
  }

  private wrap(id: string, heading: string, body: unknown, footer?: unknown, opts: { full?: boolean } = {}): unknown {
    return html`<ds-sheet id=${id} ?open=${this.sheet === id} heading=${heading} closeLabel=${this.ctx.t("common.close")} ?full=${opts.full} @sheet-closed=${this.closed}>
      ${this.sheet === id ? html`${body}${footer ? html`<div slot="footer">${footer}</div>` : nothing}` : nothing}
    </ds-sheet>`;
  }

  // ----------------------------------------------------------- Hauptschalter

  private master(): unknown {
    const { t, state: st } = this.ctx;
    const to = !st.master;
    return this.wrap(
      "master",
      t("master.title"),
      html`<p class="wrap">${to ? t("master.resume_text") : t("master.pause_text")}</p>`,
      html`<button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
        <button class="btn primary" @click=${async () => { await this.ctx.run(this.ctx.api.commandMaster(to), t(to ? "toast.master_on" : "toast.master_off")); this.close(); }}>${to ? t("master.resume") : t("master.pause")}</button>`,
    );
  }

  // ------------------------------------------------------------ Einstellungen

  private settings(): unknown {
    const { t, state: st, api } = this.ctx;
    const s = st.settings;
    const set = (p: Record<string, unknown>) => void this.ctx.run(api.settingsSet(p));
    return this.wrap(
      "settings",
      t("settings.title"),
      html`<div class="stack">
        <label class="cb"><input type="checkbox" .checked=${s.dawn_rule} @change=${(e: Event) => set({ dawn_rule: (e.target as HTMLInputElement).checked })} /><span><b>${t("settings.dawn")}</b><br /><span class="small muted">${t("settings.dawn_hint")}</span></span></label>
        <div class="set"><span>${t("settings.history_days")}</span><ds-stepper .value=${s.history_days} .min=${1} .max=${90} .step=${1} unit=${t("date.days")} @value-changed=${(e: CustomEvent<number>) => set({ history_days: e.detail })}></ds-stepper></div>
        <div class="set"><span>${t("settings.echo")}</span><ds-stepper .value=${s.echo_s} .min=${5} .max=${300} .step=${5} unit="s" @value-changed=${(e: CustomEvent<number>) => set({ echo_s: e.detail })}></ds-stepper></div>
        <div class="set"><span>${t("settings.settle")}</span><ds-stepper .value=${s.settle_s} .min=${0} .max=${600} .step=${10} unit="s" @value-changed=${(e: CustomEvent<number>) => set({ settle_s: e.detail })}></ds-stepper></div>
        <hr style="border:0;border-top:1px solid var(--ds-line);width:100%" />
        <button class="btn" @click=${() => void this.openNamesAll()}>${t("settings.names_all")}</button>
        <button class="btn" @click=${() => void this.openHistory()}>${icon("history")}${t("settings.undo")}</button>
        <button class="btn" @click=${() => { this.close(); setTimeout(() => this.ctx.openSheet("tour"), 320); }}>${icon("help")}${t("settings.tour")}</button>
        <a class="btn" href="https://github.com/Jakohoho/ha-decor-scheduler#readme" target="_blank" rel="noopener noreferrer">${t("settings.docs")}</a>
      </div>`,
    );
  }

  private async openNamesAll(): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.namesReset({ dry_run: true }));
    if (res) {
      this.namesAll = res.names;
      this.sheet = "names";
    }
  }

  private namesSheet(): unknown {
    const { t } = this.ctx;
    return this.wrap(
      "names",
      t("settings.names_all"),
      html`<p>${t("editor.names_reset_text", { n: this.namesAll?.length ?? 0 })}</p>
        <ul class="plain">${(this.namesAll ?? []).map((n) => html`<li class="wrap">${n.decor_name} <span class="muted small">(${n.entity_id})</span></li>`)}</ul>`,
      html`<button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
        <button class="btn danger" ?disabled=${!this.namesAll?.length} @click=${async () => { await this.ctx.run(this.ctx.api.namesReset({}), t("toast.names_reset")); this.close(); }}>${t("editor.names_reset_do")}</button>`,
    );
  }

  private async openHistory(): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.configHistory());
    if (res) {
      // Benutzernamen statt IDs (nur Administratoren sehen das Panel; Liste ist für sie lesbar)
      void this.ctx.hass
        .callWS<{ id: string; name: string }[]>({ type: "config/auth/list" })
        .then((users) => (this.userNames = Object.fromEntries(users.map((u) => [u.id, u.name]))))
        .catch(() => undefined);
      this.configHistory = res.entries;
      this.restoreInfo = null;
      this.sheet = "history";
    }
  }

  private historySheet(): unknown {
    const { t, fmt, hass } = this.ctx;
    const name = (id: string | null): string => (id ? (this.userNames[id] ?? t("history.unknown_user")) : t("history.unknown_user"));
    const when = (iso: string): string => `${fmtDate(iso, fmt)}\u00a0${fmtTime(iso, fmt)}`;
    const info = this.restoreInfo;
    const report = info?.report;
    const valid = report ? report.valid && report.errors.length === 0 : false;
    const affected = (): string => {
      const list = report?.affected ?? [];
      if (!list.length) return t("settings.restore_affects_none");
      const nm = (id: string): string => (hass.states[id]?.attributes?.friendly_name as string | undefined) ?? id;
      return t("settings.restore_affects", { devices: list.map((a) => `${nm(a.entity_id)} ${a.state === "on" ? t("settings.state_on") : t("settings.state_off")}`).join(", ") });
    };
    const groupName = (id: string): string | undefined => this.ctx.state.groups[id]?.name ?? this.ctx.state.archived?.[id]?.name;
    const summary = (h: ConfigHistoryItem): string => configSummary(t, h.summary, groupName);
    const errorTexts = report ? [...new Set(report.errors.map((e) => checkText(t, e.code)))] : [];
    return this.wrap(
      "history",
      t("settings.undo"),
      info && report
        ? html`<div class="stack">
            ${info.stale ? html`<div class="banner" data-restore="stale">${icon("alert")}<span class="wrap">${t("settings.restore_stale")}</span></div>` : nothing}
            <p class="wrap">${t("settings.restore_text", { time: when(info.item.time), summary: `${actionText(t, info.item.action)} – ${summary(info.item)}` })}</p>
            ${!valid
              ? html`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="errors">
                  <b class="wrap">${t("settings.restore_errors")}</b>
                  ${errorTexts.length ? html`<ul class="plain">${errorTexts.map((m) => html`<li class="wrap">${m}</li>`)}</ul>` : nothing}
                </div>`
              : nothing}
            ${report.removed_groups.length
              ? html`<div class="banner error" style="flex-direction:column;align-items:stretch" data-restore="removed">
                  <b class="wrap">${t("settings.restore_removes")}</b>
                  <ul class="plain">${report.removed_groups.map((id) => html`<li class="wrap">${groupName(id) ?? id}</li>`)}</ul>
                </div>`
              : nothing}
            ${report.skipped.length
              ? html`<div class="banner" style="flex-direction:column;align-items:stretch" data-restore="skipped">
                  <b class="wrap">${t("settings.restore_skipped")}</b>
                  <ul class="plain">${report.skipped.map((s) => html`<li class="wrap">${groupName(s.group_id) ?? s.group_id}${s.reason && s.reason !== "group_archived" ? ` (${checkText(t, s.reason)})` : ""}</li>`)}</ul>
                </div>`
              : nothing}
            ${valid ? html`<p class="wrap">${affected()}</p>` : nothing}
            <p class="small muted wrap">${t("settings.restore_runtime")}</p>
          </div>`
        : html`<div class="stack">
            ${this.configHistory.length ? nothing : html`<p class="muted">${t("settings.undo_empty")}</p>`}
            ${this.configHistory.map(
              (h) => html`<div class="card" style="padding:10px 14px"><div class="small muted">${when(h.time)} · ${name(h.user_id)}</div>
                <div class="wrap"><b>${actionText(t, h.action)}</b> · ${summary(h)}</div>
                <button class="btn" style="margin-top:8px" @click=${() => void this.prepareRestore(h)}>${t("settings.restore")}</button></div>`,
            )}
          </div>`,
      info
        ? html`<button class="btn" @click=${() => (this.restoreInfo = null)}>${t("common.back")}</button>
            <button class="btn primary" ?disabled=${!valid || this.restoring} @click=${() => void this.doRestore()}>${t("settings.restore")}</button>`
        : undefined,
      { full: true },
    );
  }

  private async prepareRestore(item: ConfigHistoryItem, stale = false): Promise<void> {
    const raw = await this.ctx.run(this.ctx.api.configRestore(item.id, this.ctx.state.revision, true));
    if (!raw) return;
    const report = normalizeConfigRestore(raw);
    const revision = report.revision ?? this.ctx.state.revision;
    this.restoreInfo = { item, report, revision, stale };
  }

  private async doRestore(): Promise<void> {
    const info = this.restoreInfo;
    if (!info || !info.report.valid || this.restoring) return;
    this.restoring = true;
    try {
      // Genau die Revision aus diesem Trockenlauf bestätigen, nicht eine inzwischen neuere
      await this.ctx.api.configRestore(info.item.id, info.revision, false);
      this.ctx.toast(this.ctx.t("toast.restored_config"));
      this.close();
    } catch (err) {
      const e = err as { code?: string };
      if (e.code === "stale_revision") {
        // Bei zwischenzeitlicher Änderung nicht schließen, sondern Trockenlauf neu holen und zeigen
        this.ctx.toast(this.ctx.t("settings.restore_stale"), "error");
        await this.prepareRestore(info.item, true);
      } else {
        const key = `error.${e.code ?? "error"}`;
        const msg = this.ctx.t(key);
        this.ctx.toast(msg === key ? this.ctx.t("error.error") : msg, "error");
      }
    } finally {
      this.restoring = false;
    }
  }

  // ----------------------------------------------------------------- Anlegen

  private create(): unknown {
    const { t, state: st } = this.ctx;
    return this.wrap(
      "create",
      t("groups.new"),
      html`<div class="stack">
        <label class="field">${t("editor.name")}<input type="text" .value=${this.newName} @input=${(e: Event) => (this.newName = (e.target as HTMLInputElement).value)} /></label>
        <label class="field">${t("editor.occasion")}
          <select @change=${(e: Event) => (this.newOccasion = (e.target as HTMLSelectElement).value)}>
            ${OCCASIONS.map((o) => html`<option value=${o} ?selected=${this.newOccasion === o}>${t(`occasion.${o}`)}</option>`)}
          </select></label>
        <label class="field">${t("create.template")}
          <select @change=${(e: Event) => (this.newTemplate = (e.target as HTMLSelectElement).value)}>
            ${st.templates.map((x) => html`<option value=${x.id} ?selected=${this.newTemplate === x.id}>${x.builtin ? t(`template.${x.id}`) : x.name}</option>`)}
          </select></label>
      </div>`,
      html`<button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
        <button class="btn primary" ?disabled=${!this.newName.trim()} @click=${() => void this.doCreate()}>${t("create.do")}</button>`,
    );
  }

  private async doCreate(): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.create({ name: this.newName.trim(), occasion: this.newOccasion, template: this.newTemplate }), this.ctx.t("toast.created"));
    this.close();
    if (res) setTimeout(() => this.ctx.go({ view: "group", id: res.group_id }), 320);
  }

  // ----------------------------------------------------------------- Hinweise

  private noticesSheet(): unknown {
    const { t, state: st } = this.ctx;
    const list: Notice[] = notices(st);
    return this.wrap(
      "notices",
      t("notice.title"),
      html`<div class="stack">
        ${list.map(
          (n) => html`<button class="banner ${n.severity === "error" ? "error" : n.severity === "info" ? "info" : ""}" style="text-align:start;border:0;min-height:48px" @click=${() => { this.close(); setTimeout(() => { if (n.entityId) this.ctx.openDevice(n.entityId, n.groupId); else if (n.groupId) this.ctx.go({ view: "group", id: n.groupId }); }, 320); }}>
            ${icon(n.severity === "info" ? "info" : "alert")}<span class="grow wrap">${t(`notice.${n.kind}`, { device: n.memberName ?? n.entityId ?? "", group: n.groupName ?? "" })}</span>${icon("chevronRight")}
          </button>`,
        )}
        ${list.length ? nothing : html`<p class="muted">${t("notice.none")}</p>`}
      </div>`,
      undefined,
      { full: true },
    );
  }

  // ------------------------------------------------------------------- Saison

  private seasonSheet(): unknown {
    const { t } = this.ctx;
    const s = this.season;
    return this.wrap(
      "season",
      s ? t(s.kind === "end" ? "season.end_title" : "season.start_title", { occasion: t(`occasion.${s.occasion}`) }) : "",
      s
        ? html`<div class="stack">
            ${s.groups.length ? nothing : html`<p class="muted">${t("season.none")}</p>`}
            ${s.groups.map(
              (g) => html`<label class="cb"><input type="checkbox" .checked=${s.picked.has(g.group_id)} @change=${(e: Event) => { const next = new Set(s.picked); if ((e.target as HTMLInputElement).checked) next.add(g.group_id); else next.delete(g.group_id); this.season = { ...s, picked: next }; }} />
                <span class="wrap"><b>${g.name}</b>${s.kind === "end" && g["has_season"] ? html`<br /><span class="small muted">${t("season.has_own_season", { date: this.restDate(g.group_id) })}</span>` : nothing}${Number(g["devices_on"] ?? 0) > 0 ? html`<br /><span class="small muted">${t("season.devices_on", { n: Number(g["devices_on"]) })}</span>` : nothing}</span></label>`,
            )}
            ${s.kind === "end"
              ? html`<p class="small muted">${t("season.end_effect")}</p>
                  <label class="cb"><input type="checkbox" .checked=${s.turnOff} @change=${(e: Event) => (this.season = { ...s, turnOff: (e.target as HTMLInputElement).checked })} /><span>${t("release.turn_off")}</span></label>
                  <p class="small muted">${t("season.paused_hold")}</p>`
              : html`<p class="small muted">${t("season.start_effect")}</p>`}
          </div>`
        : nothing,
      s
        ? html`<button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
            <button class="btn primary" ?disabled=${!s.picked.size} @click=${() => void this.doSeason()}>${t(s.kind === "end" ? "season.end" : "season.start")}</button>`
        : undefined,
    );
  }

  /** „ruht ohnehin ab TT.MM.“: Tag nach dem nächsten Saisonende der Gruppe. */
  private restDate(groupId: string): string {
    const season = this.ctx.state.groups[groupId]?.config.season;
    if (!season) return "";
    const end = nextDate(season.end, this.ctx.today);
    const lang = this.ctx.fmt.lang === "pseudo" ? "en" : this.ctx.fmt.lang;
    return new Intl.DateTimeFormat(lang, { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(Date.parse(`${end}T12:00:00Z`) + 86_400_000));
  }

  private async doSeason(): Promise<void> {
    const s = this.season;
    if (!s) return;
    const ids = [...s.picked];
    const { api, t } = this.ctx;
    await this.ctx.run(s.kind === "end" ? api.seasonEnd(s.occasion, ids, s.turnOff) : api.seasonStart(s.occasion, ids), t(s.kind === "end" ? "toast.season_ended" : "toast.season_started"));
    this.close();
  }

  // -------------------------------------------------------------------- Abgabe

  private releaseSheet(): unknown {
    const { t } = this.ctx;
    const r = this.release;
    const title = r ? t(`release.title_${r.kind}`, { name: r.name }) : "";
    return this.wrap(
      "release",
      title,
      r
        ? this.results
          ? html`<div class="stack"><p>${t("release.result")}</p>
              <ul class="plain">${this.results.map((x) => html`<li class="wrap">${x.entity_id}: ${t(`release.res_${x.result}`)}</li>`)}</ul></div>`
          : html`<div class="stack">
              <p class="wrap">${t(`release.text_${r.kind}`, { name: r.name })}</p>
              ${r.kind === "archive"
                ? html`<div class="stack" role="radiogroup" aria-label=${t("release.archive_mode")}>
                    <label class="cb"><input type="radio" name="wd" .checked=${this.withDevices} @change=${() => (this.withDevices = true)} /><span><b>${t("release.with_devices")}</b><br /><span class="small muted">${t("release.with_devices_hint")}</span></span></label>
                    <label class="cb"><input type="radio" name="wd" .checked=${!this.withDevices} @change=${() => (this.withDevices = false)} /><span><b>${t("release.without_devices")}</b><br /><span class="small muted">${t("release.without_devices_hint")}</span></span></label>
                  </div>`
                : nothing}
              <label class="cb"><input type="checkbox" .checked=${this.turnOff} @change=${(e: Event) => (this.turnOff = (e.target as HTMLInputElement).checked)} /><span><b>${t("release.turn_off")}</b><br /><span class="small muted">${t("release.turn_off_hint")}</span></span></label>
            </div>`
        : nothing,
      r
        ? this.results
          ? html`<button class="btn primary" @click=${() => this.close()}>${t("common.close")}</button>`
          : html`<button class="btn" @click=${() => this.close()}>${t("common.cancel")}</button>
              <button class="btn ${r.kind === "archive" ? "primary" : "danger"}" @click=${() => void this.doRelease()}>${t(`release.do_${r.kind}`)}</button>`
        : undefined,
    );
  }

  private async doRelease(): Promise<void> {
    const r = this.release;
    const resolve = this.releaseResolve;
    if (!r || !resolve) return;
    // Ab jetzt entscheidet die Antwort, nicht mehr das Schließen der Rückfrage.
    this.releaseResolve = null;
    const { api, t } = this.ctx;
    let res: { results: ReleaseResult[] } | undefined;
    if (r.kind === "archive") res = await this.ctx.run(api.archive(r.groupId, this.withDevices, this.turnOff), t("toast.archived"));
    else if (r.kind === "delete") res = await this.ctx.run(api.remove(r.groupId, this.turnOff), t("toast.deleted"));
    else res = await this.ctx.run(api.memberRemove(r.groupId, r.memberId ?? "", this.turnOff), t("toast.removed"));
    if (this.release !== r || this.sheet !== "release") {
      resolve(!!res);
      return;
    }
    if (!res) {
      this.releaseResolve = resolve; // Die offene Rückfrage erlaubt einen neuen Versuch.
      return;
    }
    resolve(true);
    if (r.kind !== "remove-member") this.afterClose = () => this.ctx.go({ view: "groups" });
    if (this.turnOff && res.results.length) this.results = res.results;
    else this.close();
  }

  // -------------------------------------------------------- Änderungen verwerfen

  private discardSheet(): unknown {
    const { t } = this.ctx;
    return this.wrap(
      "discard",
      t("discard.title"),
      html`<p class="wrap">${t("discard.text")}</p>`,
      html`<button class="btn" @click=${() => this.close()}>${t("discard.stay")}</button>
        <button class="btn danger" @click=${() => { const next = this.discardNext; this.discardNext = null; this.ctx.dirty.set(false); this.close(); setTimeout(() => next?.(), 320); }}>${t("discard.leave")}</button>`,
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-dialogs": DsDialogs;
  }
}
