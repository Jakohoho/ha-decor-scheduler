import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";
import { DsBase } from "./base";
import { icon } from "./icon";
import "./ds-inputs";
import "./ds-sheet";
import "./ds-timed";
import "./ds-device-picker";
import { pruneLightProfiles } from "./ds-light-profiles";
import { live } from "lit/directives/live.js";
import { repeat } from "lit/directives/repeat.js";
import type { DevicePick } from "./ds-device-picker";
import type { DsTimedSheet, TimedConfirm } from "./ds-timed";
import { displayName, isAutomationActive } from "../derive";
import { fmtOffset, fmtTime } from "../format";
import { OCCASIONS } from "../icons";
import { shared } from "../styles";
import { checkText, windowSkipText } from "../codes";
import { daysInMonth, withSeasonMonth } from "../season";
import { applyTemplateWindows, removeWindow, templateLoss, templateWindows, type TemplateLoss } from "../template";
import { namesParams, parseScopeKey, scopeKey, type NamesScope } from "../names";
import type {
  ConfigReport,
  DateSpec,
  EarlyEnd,
  Edge,
  GroupDoc,
  GroupView,
  LightPoint,
  MemberDoc,
  PlanEdge,
  PresenceDoc,
  PreviewDay,
  SearchResult,
  SourceDoc,
  StepDoc,
  SubgroupDoc,
  TemplateInfo,
  WindowDoc,
} from "../types";

type Block = "devices" | "when" | "how" | "presence" | "subgroups";
type Disclosure = Block | "identity" | "preview";
type PreviewMode = "today" | "tomorrow" | "week";

// HA may be served over plain HTTP, where randomUUID() is not available.
const rid = (): string => crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const SOURCE_DOMAINS: Record<SourceDoc["kind"], string[]> = {
  tracker: ["person", "device_tracker"],
  motion: ["binary_sensor"],
  helper: ["input_boolean", "binary_sensor", "schedule"],
};

function newWindow(): WindowDoc {
  return {
    id: rid(),
    label: "",
    start: { type: "time", time: "18:00", not_before: null, not_after: null },
    end: { type: "time", time: "23:00", not_before: null, not_after: null },
    end_next_day: false,
    weekdays: null,
  };
}

/** Gruppen-Editor (Spezifikation 8.2): eine Seite, einklappbare Blöcke, Live-Vorschau, ausdrückliches Speichern. */
@customElement("ds-group-editor")
export class DsGroupEditor extends DsBase {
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
        padding: 12px 16px 24px;
        max-width: 1100px;
        margin: 0 auto;
      }
      .top {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      @media (max-width: 640px) {
        .top { display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; gap: 4px; }
        .top h1 { font-size: 1.25rem; text-align: center; }
        .top .auto { grid-row: 2; grid-column: 2 / -1; justify-self: end; }
        .top > button:last-child { grid-column: 3; grid-row: 1; }
      }
      .summary-text { margin-top: 3px; }
      .cols {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .blocks {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      @container (min-width: 870px) {
        .cols {
          flex-direction: row;
          align-items: flex-start;
        }
        .blocks {
          flex: 1 1 60%;
        }
        .preview {
          flex: 0 0 340px;
          position: sticky;
          top: 12px;
        }
      }
      details.block {
        background: var(--ds-card);
        border: 1px solid var(--ds-line);
        border-radius: var(--ds-radius);
      }
      details.block > summary {
        list-style: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        min-height: 56px;
      }
      details.block > summary::-webkit-details-marker {
        display: none;
      }
      details.block[open] > summary {
        border-bottom: 1px solid var(--ds-line);
      }
      details.block > summary .ic {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: var(--ds-accent-soft);
        color: var(--ds-accent);
        display: grid;
        place-items: center;
        flex: none;
      }
      details.identity > summary,
      details.pv > summary {
        min-height: 48px;
        padding-block: 4px;
      }
      .block-summary {
        min-width: 0;
      }
      .summary-text {
        display: block;
        overflow-wrap: anywhere;
        white-space: normal;
      }
      .preview-errors {
        padding: 8px 14px;
      }
      .inner {
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .item {
        border: 1px solid var(--ds-line);
        border-radius: 12px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .item[data-window] {
        background: color-mix(in srgb, var(--ds-accent) 6%, var(--ds-card));
        border-color: color-mix(in srgb, var(--ds-accent) 24%, var(--ds-line));
        border-inline-start: 4px solid var(--ds-accent);
      }
      .occasion {
        position: relative;
      }
      .occasion select {
        appearance: none;
        padding-inline-end: 40px;
      }
      .occasion::after {
        content: "";
        position: absolute;
        inset-inline-end: 18px;
        bottom: 21px;
        width: 7px;
        height: 7px;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
        pointer-events: none;
      }
      @media (forced-colors: active) {
        .occasion select { appearance: auto; }
        .occasion::after { display: none; }
      }
      .wd {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .wd button {
        min-width: 48px;
        min-height: 48px;
        padding: 0 8px;
        border-radius: 24px;
      }
      .savebar {
        position: sticky;
        bottom: 0;
        z-index: 3;
        background: var(--ds-card);
        border: 1px solid var(--ds-line);
        border-radius: var(--ds-radius);
        box-shadow: 0 -4px 16px rgb(0 0 0 / 0.15);
        padding: 12px 14px calc(12px + env(safe-area-inset-bottom, 0px) * 0);
        display: flex;
        flex-wrap: wrap;
        gap: 10px 12px;
        align-items: center;
      }
      .savebar .msg {
        flex: 1 1 200px;
        min-width: 0;
      }
      .pvrow {
        display: grid;
        grid-template-columns: 3.4rem 1fr;
        gap: 10px;
        padding: 6px 0;
        border-top: 1px solid var(--ds-line);
      }
      .pvrow:first-of-type {
        border-top: 0;
      }
      .computed {
        color: var(--ds-accent);
        font-weight: 600;
        font-size: 0.8125rem;
      }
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
      .lock {
        opacity: 0.6;
      }
    `,
  ];

  @state() private draft: GroupDoc | null = null;
  @state() private base = "";
  @state() private baseRevision = 0;
  @state() private open = new Set<Disclosure>();
  @state() private advanced = false;
  @state() private helpOpen = new Set<Block | "preview">();
  /** Stand vor der letzten Vorlage (Fenster und Untergruppen) für „Rückgängig“. */
  @state() private undoWindows: { windows: WindowDoc[]; subgroups: SubgroupDoc[] } | null = null;
  /** Vorlage wartet auf Bestätigung, weil Untergruppen-Abweichungen wegfallen würden. */
  @state() private templateAsk: { name: string; windows: WindowDoc[]; loss: TemplateLoss[] } | null = null;
  @state() private preview: PreviewDay[] = [];
  @state() private previewIssues: { path: string; code: string; severity: string }[] = [];
  @state() private previewMode: PreviewMode = "today";
  @state() private report: ConfigReport | null = null;
  @state() private saving = false;
  @state() private pickerOpen = false;
  /** Gerät, das ersetzt wird (Auswahl im Modus „ersetzen“). */
  @state() private replacing: MemberDoc | null = null;
  @state() private moreOpen = false;
  @state() private namesDialog: { names: { member_id: string; entity_id: string; decor_name: string }[]; scope: NamesScope; busy: boolean } | null = null;
  @state() private textDialog = "";
  @state() private remoteChanged = false;
  /** Offenes Blatt „Vorübergehend“/„Pause“ (Gruppe oder Untergruppe). */
  @state() private timed: { kind: "temporary" | "pause"; subgroupId?: string; heading: string; initialState: boolean } | null = null;
  groupId = "";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;
  private savedAt = 0;

  setGroup(id: string): void {
    if (id === this.groupId && this.draft) return;
    this.groupId = id;
    this.savedAt = 0;
    this.draft = null;
    this.load();
  }

  private view(): GroupView | undefined {
    return this.ctx.state.groups[this.groupId];
  }

  private needsSetup(g: GroupView): boolean {
    return !g.config.members.length || !g.config.name.trim();
  }

  private load(g = this.view()): void {
    if (!g) return;
    if (!this.draft) {
      this.open = new Set<Disclosure>(this.needsSetup(g) ? ["devices", "when"] : []);
      this.helpOpen = new Set();
      this.preview = [];
      this.previewIssues = [];
      this.previewMode = "today";
    }
    const kept = this.ctx.dirty.take(this.groupId);
    if (kept) {
      // nach „Zurück“ zurückgeholt: ungespeicherten Entwurf weiterführen
      this.draft = kept.draft as GroupDoc;
      this.base = kept.base;
      this.baseRevision = kept.revision;
      this.remoteChanged = g.revision !== kept.revision;
      this.report = null;
      this.ctx.dirty.set(true);
      this.schedule();
      return;
    }
    this.draft = structuredClone(g.config);
    this.base = JSON.stringify(g.config);
    this.baseRevision = g.revision;
    this.remoteChanged = false;
    this.report = null;
    this.ctx.dirty.set(false);
    this.schedule();
  }

  private isDirty(): boolean {
    return !!this.draft && JSON.stringify(this.draft) !== this.base;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("ctx") && this.ctx) {
      const g = this.view();
      if (!this.draft && g) this.load();
      else if (!this.saving) this.checkRevision();
    }
  }

  private checkRevision(): void {
    // Bis zum eigenen Delta kann die Ansicht noch den Stand vor dem Speichern zeigen.
    if (this.ctx.state.revision < this.savedAt) return;
    const g = this.view();
    if (g && this.draft && g.revision !== this.baseRevision) {
      if (this.isDirty()) this.remoteChanged = true;
      else this.load();
    }
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    if (this.draft && this.isDirty()) {
      this.ctx?.dirty.keep({ groupId: this.groupId, draft: this.draft, base: this.base, revision: this.baseRevision });
    }
    this.ctx?.dirty.set(false);
    super.disconnectedCallback();
  }

  private mutate(fn: (d: GroupDoc) => void): void {
    if (!this.draft) return;
    const d = structuredClone(this.draft);
    fn(d);
    pruneLightProfiles(d);
    this.draft = d;
    this.ctx.dirty.set(this.isDirty());
    this.schedule();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), 350);
  }

  private async refresh(): Promise<void> {
    const d = this.draft;
    if (!d) return;
    const n = ++this.seq;
    const revision = this.baseRevision;
    const [pv, rep] = await Promise.all([
      this.ctx.api.preview({ config: d, date: this.ctx.today, days: 7 }).catch(() => null),
      this.isDirty() ? this.ctx.api.validate({ version: 1, groups: [d] }, this.ctx.state.revision).catch(() => null) : Promise.resolve(null),
    ]);
    if (n !== this.seq || d !== this.draft) return;
    if (pv) {
      this.preview = pv.days;
      this.previewIssues = pv.issues;
    }
    // Die Vorschau gehört zum Entwurf, der Prüfbericht zusätzlich zur Revision vor dem Speichern.
    if (revision === this.baseRevision) this.report = rep;
  }

  private toggleBlock(b: Disclosure, open: boolean): void {
    if (this.open.has(b) === open) return;
    const next = new Set(this.open);
    if (open) next.add(b);
    else next.delete(b);
    this.open = next;
  }

  private async save(): Promise<void> {
    if (!this.draft || this.saving) return;
    // Gesendeten Stand festhalten: Eingaben während des Wartens dürfen nicht still als gespeichert gelten
    const sent = this.draft;
    const sentJson = JSON.stringify(sent);
    this.saving = true;
    const res = await this.ctx.run(this.ctx.api.update(sent, this.baseRevision), this.ctx.t("toast.saved"));
    this.saving = false;
    if (!res) {
      this.checkRevision();
      return;
    }
    this.savedAt = res.revision;
    this.base = sentJson;
    this.baseRevision = res.group_revision ?? res.revision;
    this.remoteChanged = false;
    const dirty = this.isDirty();
    this.ctx.dirty.set(dirty);
    this.report = null;
    this.checkRevision();
    if (dirty) this.schedule();
  }

  private discard(): void {
    this.load();
  }

  // --------------------------------------------------------------------- Teile

  private block(id: Block, ic: string, title: string, summary: string, body: () => unknown): TemplateResult {
    return html`<details class="block" ?open=${this.open.has(id)} @toggle=${(e: Event) => this.toggleBlock(id, (e.currentTarget as HTMLDetailsElement).open)} data-block=${id}>
      <summary>
        <span class="ic">${icon(ic)}</span>
        <span class="grow block-summary"><b>${title}</b><span class="small muted summary-text" title=${summary}>${summary}</span></span>
        ${this.helpButton(id, title)}
        ${icon("chevronDown")}
      </summary>
      <div class="inner">${this.helpText(id)}${body()}</div>
    </details>`;
  }

  /** Kurze „?“-Hilfe je Block (8.5): klappt einen Erklärtext auf (und den Block, falls zu). */
  private helpButton(id: Block | "preview", title: string): TemplateResult {
    const { t } = this.ctx;
    const on = this.helpOpen.has(id);
    return html`<button class="icon-btn help" data-help=${id} aria-expanded=${on} aria-label=${t("editor.help_of", { name: title })} @click=${(e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      const next = new Set(this.helpOpen);
      if (on) next.delete(id);
      else next.add(id);
      this.helpOpen = next;
      if (!on) this.toggleBlock(id, true);
    }}>${icon("help")}</button>`;
  }

  private helpText(id: Block | "preview"): TemplateResult | typeof nothing {
    return this.helpOpen.has(id) ? html`<div class="banner info helptext" data-helptext=${id}><span class="wrap">${this.ctx.t(`editor.help_${id}`)}</span></div>` : nothing;
  }

  private edgeText(e: Edge): string {
    const { t } = this.ctx;
    if (e.type === "time") return (e.time ?? "").slice(0, 5);
    const base = t(e.event === "sunrise" ? "edge.sunrise" : "edge.sunset");
    return e.offset_min ? `${base} ${fmtOffset(e.offset_min)}` : base;
  }

  private shortList<T>(items: readonly T[], label: (item: T) => string): string {
    return items.slice(0, 2).map(label).join(" · ") + (items.length > 2 ? ` +${items.length - 2}` : "");
  }

  private windowSummary(d: GroupDoc): string {
    const { t } = this.ctx;
    if (!d.windows.length) return t("editor.when_none");
    const windows = this.shortList(d.windows, (w) => w.label || `${this.edgeText(w.start)}–${this.edgeText(w.end)}`);
    const season = d.season ? ` · ${t("editor.season_on")}` : "";
    return windows + season;
  }

  private computed(w: WindowDoc): string {
    const day = this.preview[0];
    const found = day?.windows.find((x) => x.window_id === w.id);
    if (!found) return "";
    if (found.skipped) return this.ctx.t("editor.window_skipped", { reason: windowSkipText(this.ctx.t, found.skipped) });
    if (!found.start || !found.end) return "";
    return this.ctx.t("editor.computed", { start: fmtTime(found.start, this.ctx.fmt), end: fmtTime(found.end, this.ctx.fmt) });
  }

  // ------------------------------------------------------------------- Geräte

  private devicesBlock(d: GroupDoc): TemplateResult {
    const { t } = this.ctx;
    const members = [...d.members].sort((a, b) => a.order - b.order);
    const view = this.view();
    const summary = members.length
      ? this.shortList(members, (m) => String(m.decor_name || this.ctx.hass.states[m.entity_id]?.attributes?.friendly_name || m.entity_id))
      : t("editor.no_devices");
    return this.block("devices", "bulb", t("editor.devices", { n: members.length }), summary, () => html`
      ${members.map((m, i) => this.memberRow(d, m, i, members.length, view))}
      <button class="btn" @click=${() => this.openPicker()}>${icon("plus")}${t("editor.add_devices")}</button>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn ghost" data-action="names" @click=${() => void this.resetNames({ kind: "group" })}>${t("editor.names_reset")}</button>
      </div>`);
  }

  private memberRow(d: GroupDoc, m: MemberDoc, i: number, total: number, view?: GroupView): TemplateResult {
    const { t } = this.ctx;
    const hass = this.ctx.hass.states[m.entity_id];
    const live = view?.members.find((x) => x.id === m.id);
    const ha = (hass?.attributes?.friendly_name as string | undefined) ?? live?.name ?? m.entity_id;
    return html`<div class="item" data-member=${m.id}>
      <label class="field">${t("editor.decor_name")}
        <input type="text" .value=${m.decor_name} placeholder=${ha} @change=${(e: Event) => this.mutate((x) => { const t0 = x.members.find((y) => y.id === m.id); if (t0) t0.decor_name = (e.target as HTMLInputElement).value.trim(); })} />
      </label>
      <div class="small muted wrap">${ha} · <span class="nb">${m.entity_id}</span>${hass ? nothing : html` · <b class="tone-error">${t("editor.device_missing")}</b>`}</div>
      <div class="row" style="flex-wrap:wrap">
        ${d.subgroups.length
          ? html`<label class="field grow" style="min-width:150px">${t("editor.subgroup")}
              <select @change=${(e: Event) => this.mutate((x) => { const t0 = x.members.find((y) => y.id === m.id); if (t0) t0.subgroup_id = (e.target as HTMLSelectElement).value || null; })}>
                <option value="" ?selected=${!m.subgroup_id}>${t("editor.main_part")}</option>
                ${d.subgroups.map((s) => html`<option value=${s.id} ?selected=${m.subgroup_id === s.id}>${s.name || t("editor.subgroup_unnamed")}</option>`)}
              </select></label>`
          : nothing}
        <button class="icon-btn" aria-label=${t("editor.move_up")} ?disabled=${i === 0} @click=${() => this.moveMember(m.id, -1)}>${icon("up")}</button>
        <button class="icon-btn" aria-label=${t("editor.move_down")} ?disabled=${i === total - 1} @click=${() => this.moveMember(m.id, 1)}>${icon("down")}</button>
        ${live ? html`<button class="icon-btn" data-action="replace" aria-label=${t("replace.btn_of", { name: m.decor_name || ha })} @click=${() => this.openPicker(m)}>${icon("swap")}</button>` : nothing}
        <button class="icon-btn" aria-label=${t("editor.remove_device", { name: m.decor_name || ha })} @click=${() => void this.removeMember(m)}>${icon("delete")}</button>
      </div>
    </div>`;
  }

  private moveMember(id: string, delta: number): void {
    this.mutate((x) => {
      const sorted = [...x.members].sort((a, b) => a.order - b.order);
      const i = sorted.findIndex((m) => m.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= sorted.length) return;
      const a = sorted[i];
      const b = sorted[j];
      if (!a || !b) return;
      sorted[i] = b;
      sorted[j] = a;
      sorted.forEach((m, k) => (m.order = k));
      x.members = sorted;
    });
  }

  private async removeMember(m: MemberDoc): Promise<void> {
    const live = this.view()?.members.find((x) => x.id === m.id);
    if (live) {
      // gespeichertes Gerät: Abgabe mit Rückfrage „jetzt ausschalten?“
      const before = this.beforeImmediate();
      const ok = await this.ctx.release({ kind: "remove-member", groupId: this.groupId, memberId: m.id, name: displayName(live), devicesOn: live.state === "on" ? 1 : 0 });
      if (!ok) return;
      await this.syncSaved(
        (doc) => {
          doc.members = doc.members.filter((y) => y.id !== m.id);
        },
        before,
      );
    } else {
      this.mutate((x) => (x.members = x.members.filter((y) => y.id !== m.id)));
    }
  }

  private openPicker(replacing: MemberDoc | null = null): void {
    this.replacing = replacing;
    this.pickerOpen = true;
  }

  private onPick(e: CustomEvent<DevicePick>): void {
    const { result, action } = e.detail;
    if (action === "add") this.addToDraft(result);
    else if (action === "move") void this.moveHere(result);
    else if (this.replacing) void this.replaceMember(this.replacing, result);
  }

  /** Gerät ersetzen (4.1): sofort per member/replace; Deko-Name, Untergruppe und Position bleiben. */
  private async replaceMember(m: MemberDoc, r: SearchResult): Promise<void> {
    const picker = this.shadowRoot?.querySelector("ds-device-picker");
    const before = this.beforeImmediate();
    const ok = await this.ctx.run(this.ctx.api.memberReplace(this.groupId, m.id, r.entity_id).then(() => true), this.ctx.t("toast.replaced"));
    if (!ok) return;
    picker?.close();
    await this.syncSaved(
      (doc) => {
        const t0 = doc.members.find((x) => x.id === m.id);
        if (t0) t0.entity_id = r.entity_id;
      },
      before,
    );
  }

  private beforeImmediate() {
    return { remote: this.remoteChanged, expected: this.baseRevision + 1 };
  }

  /**
   * Nach einem sofort wirksamen Befehl (entfernen, ersetzen, verschieben, Namen löschen): dieselbe Änderung in Entwurf und
   * gespeichertem Stand nachziehen und die neue Gruppen-Revision übernehmen – ungespeicherte Änderungen bleiben.
   */
  private async syncSaved(fn: (doc: GroupDoc) => void, before: { remote: boolean; expected: number }): Promise<void> {
    if (!this.draft) return;
    const fresh = await this.ctx.api.state().catch(() => null);
    const g = fresh?.groups[this.groupId];
    if (!g || !this.draft) return;
    if (!this.isDirty()) {
      // Nichts Eigenes zu schützen: Der gespeicherte Stand gilt, auch mit fremden Änderungen seit Beginn der Aktion.
      this.savedAt = fresh.revision;
      this.load(g);
      return;
    }
    const d = structuredClone(this.draft);
    fn(d);
    pruneLightProfiles(d);
    this.draft = d;
    const b = JSON.parse(this.base) as GroupDoc;
    fn(b);
    pruneLightProfiles(b);
    this.base = JSON.stringify(b);
    // Nur die eigene Änderung ist in der Basis nachgezogen, keine dazwischenliegende fremde.
    this.remoteChanged = before.remote || g.revision !== before.expected;
    if (!this.remoteChanged && fresh) {
      this.baseRevision = g.revision;
      this.savedAt = fresh.revision;
    }
    this.ctx.dirty.set(this.isDirty());
    this.schedule();
  }

  private addToDraft(r: SearchResult): void {
    this.mutate((x) => {
      if (x.members.some((m) => m.entity_id === r.entity_id)) return;
      x.members.push({ id: rid(), entity_id: r.entity_id, decor_name: "", subgroup_id: null, order: x.members.length });
    });
    this.ctx.toast(this.ctx.t("toast.device_added_draft"));
  }

  private async moveHere(r: SearchResult): Promise<void> {
    const before = this.beforeImmediate();
    const res = await this.ctx.run(this.ctx.api.memberAdd({ group_id: this.groupId, entity_id: r.entity_id, move: true }), this.ctx.t("toast.moved"));
    if (!res || !this.draft) return;
    const fresh = await this.ctx.api.state().catch(() => null);
    const m = fresh?.groups[this.groupId]?.config.members.find((x) => x.id === res.member_id);
    if (m) await this.syncSaved((doc) => { if (!doc.members.some((x) => x.id === m.id)) doc.members.push({ ...m }); }, before);
  }

  // --------------------------------------------------------------------- Wann

  private whenBlock(d: GroupDoc): TemplateResult {
    const { t, state: st } = this.ctx;
    const preset = st.occasions.find((o) => o.id === d.occasion)?.season ?? null;
    return this.block("when", "clock", t("editor.when"), this.windowSummary(d), () => html`
      <div>
        <div class="small muted" style="margin-bottom:6px">${t("editor.templates")}</div>
        <div class="seg">
          ${st.templates
            .map((tpl) => ({ tpl, windows: templateWindows(tpl) }))
            .filter((x): x is { tpl: TemplateInfo; windows: WindowDoc[] } => x.windows !== null)
            .map(
              ({ tpl, windows }) => html`<button class="btn chip" data-template=${tpl.id} @click=${() => this.applyTemplate(windows, tpl.builtin ? t(`template.${tpl.id}`) : tpl.name)}>${tpl.builtin ? t(`template.${tpl.id}`) : tpl.name}</button>`,
            )}
        </div>
        ${this.undoWindows ? html`<div class="banner info" style="margin-top:8px"><span class="grow wrap">${t("toast.template_applied")}</span><button class="btn" @click=${() => this.undoTemplate()}>${t("common.undo")}</button></div>` : nothing}
      </div>
      ${repeat(d.windows, (w) => w.id, (w) => this.windowItem(d, w))}
      <button class="btn" @click=${() => this.mutate((x) => x.windows.push(newWindow()))}>${icon("plus")}${t("editor.add_window")}</button>
      <div class="item">
        <label class="cb"><input type="checkbox" .checked=${!!d.season} @change=${(e: Event) => this.toggleSeason((e.target as HTMLInputElement).checked, preset)} /><span><b>${t("editor.season")}</b><br /><span class="small muted">${t("editor.season_hint")}</span></span></label>
        ${d.season
          ? html`${this.dateSpec(t("editor.season_from"), d.season.start, (s) => this.mutate((x) => x.season && (x.season.start = s)))}
              ${this.dateSpec(t("editor.season_to"), d.season.end, (s) => this.mutate((x) => x.season && (x.season.end = s)))}
              ${preset ? html`<button class="btn ghost" @click=${() => this.mutate((x) => (x.season = structuredClone(preset)))}>${t("editor.season_suggest")}</button>` : nothing}`
          : nothing}
      </div>
      <label class="cb"><input type="checkbox" .checked=${this.advanced} @change=${(e: Event) => (this.advanced = (e.target as HTMLInputElement).checked)} /><span>${t("editor.advanced")}</span></label>`);
  }

  private applyTemplate(windows: WindowDoc[], name: string): void {
    if (!this.draft) return;
    const loss = templateLoss(this.draft, windows);
    if (loss.length) {
      this.templateAsk = { name, windows, loss };
      return;
    }
    this.doApplyTemplate(windows);
  }

  private doApplyTemplate(windows: WindowDoc[]): void {
    const before = { windows: structuredClone(this.draft?.windows ?? []), subgroups: structuredClone(this.draft?.subgroups ?? []) };
    this.mutate((x) => applyTemplateWindows(x, windows, rid));
    this.undoWindows = before;
  }

  private undoTemplate(): void {
    const before = this.undoWindows;
    if (!before) return;
    this.mutate((x) => {
      x.windows = before.windows;
      x.subgroups = before.subgroups;
    });
    this.undoWindows = null;
  }

  private lossText(l: TemplateLoss): string {
    const { t } = this.ctx;
    const w = this.draft?.windows.find((x) => x.id === l.window_id);
    const win = w ? `${w.label || t("editor.window_unnamed")} (${this.edgeText(w.start)}–${this.edgeText(w.end)})` : t("editor.window_unnamed");
    const sub = l.subgroup || t("editor.subgroup_unnamed");
    if (l.kind === "excluded") return t("template.loss_excluded", { subgroup: sub, window: win });
    const e = l.early;
    const what =
      e?.type === "before_end"
        ? t("template.early_before", { n: e.minutes ?? 0 })
        : e?.type === "sun"
          ? `${t(e.event === "sunrise" ? "edge.sunrise" : "edge.sunset")}${e.offset_min ? ` ${fmtOffset(e.offset_min)}` : ""}`
          : (e?.time ?? "").slice(0, 5);
    return t("template.loss_early", { subgroup: sub, window: win, what });
  }

  private renderTemplateAsk(): unknown {
    const { t } = this.ctx;
    const ask = this.templateAsk;
    const close = (): void => this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#template")?.close();
    return html`<ds-sheet id="template" ?open=${!!ask} heading=${t("template.ask_title", { name: ask?.name ?? "" })} closeLabel=${t("common.close")} @sheet-closed=${() => (this.templateAsk = null)}>
      ${ask
        ? html`<p class="wrap">${t("template.ask_text", { n: ask.loss.length })}</p>
            <ul data-template-loss>${ask.loss.map((l) => html`<li class="wrap">${this.lossText(l)}</li>`)}</ul>
            <p class="small muted wrap">${t("template.ask_undo")}</p>
            <div slot="footer"><button class="btn" @click=${close}>${t("common.cancel")}</button>
              <button class="btn primary" data-action="template-apply" @click=${() => { this.doApplyTemplate(ask.windows); close(); }}>${t("template.apply")}</button></div>`
        : nothing}
    </ds-sheet>`;
  }

  private toggleSeason(on: boolean, preset: GroupDoc["season"]): void {
    this.mutate((x) => {
      x.season = on ? (structuredClone(preset) ?? { start: { type: "fixed", month: 12, day: 1 }, end: { type: "fixed", month: 12, day: 31 } }) : null;
    });
  }

  private windowItem(d: GroupDoc, w: WindowDoc): TemplateResult {
    const { t, hass } = this.ctx;
    const upd = (fn: (x: WindowDoc) => void): void => this.mutate((g) => { const t0 = g.windows.find((y) => y.id === w.id); if (t0) fn(t0); });
    const days = weekdayNames(hass.language);
    const set = new Set(w.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);
    return html`<div class="item" data-window=${w.id}>
      <div class="row">
        <label class="field grow">${t("editor.window_name")}<input type="text" .value=${w.label} @change=${(e: Event) => upd((x) => (x.label = (e.target as HTMLInputElement).value))} /></label>
        <button class="icon-btn" aria-label=${t("editor.remove_window")} @click=${() => this.mutate((g) => removeWindow(g, w.id))}>${icon("delete")}</button>
      </div>
      <div><span class="small muted">${t("editor.start")}</span>
        <ds-edge .t=${t} .edge=${w.start} ?advanced=${this.advanced} label=${t("editor.start")} @edge-changed=${(e: CustomEvent<Edge>) => upd((x) => (x.start = e.detail))}></ds-edge></div>
      <div><span class="small muted">${t("editor.end")}</span>
        <ds-edge .t=${t} .edge=${w.end} ?advanced=${this.advanced} label=${t("editor.end")} @edge-changed=${(e: CustomEvent<Edge>) => upd((x) => (x.end = e.detail))}></ds-edge></div>
      <label class="cb"><input type="checkbox" .checked=${w.end_next_day} @change=${(e: Event) => upd((x) => (x.end_next_day = (e.target as HTMLInputElement).checked))} /><span>${t("editor.end_next_day")}</span></label>
      <div class="wd" role="group" aria-label=${t("editor.weekdays")}>
        ${days.map(
          (name, i) => html`<button class="btn chip" aria-pressed=${set.has(i)} @click=${() => upd((x) => {
            const cur = new Set(x.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);
            if (cur.has(i)) cur.delete(i); else cur.add(i);
            x.weekdays = cur.size === 7 ? null : [...cur].sort();
          })}>${name}</button>`,
        )}
      </div>
      <div class="computed">${this.computed(w)}</div>
      <ds-light-profiles .t=${t} .profiles=${w.light_profiles ?? {}}
        .lights=${d.members.filter((m) => m.entity_id.startsWith("light.")).map((m) => ({
          id: m.id,
          name: m.decor_name || (hass.states[m.entity_id]?.attributes?.friendly_name as string | undefined) || m.entity_id,
        }))}
        @light-profile-changed=${(e: CustomEvent<{ id: string; points: LightPoint[] }>) => upd((x) => {
          const { id, points } = e.detail;
          if (points.length) x.light_profiles = { ...x.light_profiles, [id]: points };
          else if (x.light_profiles) delete x.light_profiles[id];
        })}></ds-light-profiles>
    </div>`;
  }

  private dateSpec(label: string, spec: DateSpec, onChange: (s: DateSpec) => void): TemplateResult {
    const { t, hass } = this.ctx;
    const kind = spec.type === "fixed" ? "fixed" : spec.anchor;
    const monthName = (m: number): string => new Intl.DateTimeFormat(hass.language, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2025, m - 1, 1)));
    return html`<div class="stack" style="gap:6px" role="group" aria-label=${label}>
      <span class="small muted">${label}</span>
      <div class="row" style="flex-wrap:wrap">
        <select style="width:auto;min-width:9rem" aria-label=${label} @change=${(e: Event) => {
          const v = (e.target as HTMLSelectElement).value;
          onChange(v === "fixed" ? { type: "fixed", month: 12, day: 1 } : { type: "movable", anchor: v as "advent_1" | "easter_sunday", offset_days: 0 });
        }}>
          <option value="fixed" ?selected=${kind === "fixed"}>${t("date.fixed")}</option>
          <option value="advent_1" ?selected=${kind === "advent_1"}>${t("date.advent_1")}</option>
          <option value="easter_sunday" ?selected=${kind === "easter_sunday"}>${t("date.easter_sunday")}</option>
        </select>
        ${spec.type === "fixed"
          ? html`<select style="width:auto" aria-label=${t("date.day")} .value=${live(String(spec.day))} @change=${(e: Event) => onChange({ ...spec, day: Number((e.target as HTMLSelectElement).value) })}>
                ${Array.from({ length: daysInMonth(spec.month) }, (_, i) => i + 1).map((n) => html`<option value=${n} ?selected=${spec.day === n}>${n}.</option>`)}
              </select>
              <select style="width:auto" aria-label=${t("date.month")} .value=${live(String(spec.month))} @change=${(e: Event) => onChange(withSeasonMonth(spec, Number((e.target as HTMLSelectElement).value)))}>
                ${MONTHS.map((m) => html`<option value=${m} ?selected=${spec.month === m}>${monthName(m)}</option>`)}
              </select>`
          : html`<ds-stepper .value=${spec.offset_days} .min=${-200} .max=${200} .step=${1} unit=${t("date.days")} decLabel=${t("common.minus1")} incLabel=${t("common.plus1")}
              @value-changed=${(e: CustomEvent<number>) => onChange({ ...spec, offset_days: e.detail })}></ds-stepper>`}
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------------- Wie

  private howBlock(d: GroupDoc): TemplateResult {
    const { t } = this.ctx;
    const modeText = (s: StepDoc): string => t(`pattern.${s.mode}`);
    const summary = `${t("editor.on")}: ${modeText(d.pattern.on)} · ${t("editor.off")}: ${d.pattern.off.like_on ? t("pattern.like_on") : modeText(d.pattern.off)}`;
    return this.block("how", "list", t("editor.how"), summary, () => html`
      ${this.stepEditor(t("editor.on"), d.pattern.on, (fn) => this.mutate((x) => fn(x.pattern.on)), false)}
      <label class="cb"><input type="checkbox" .checked=${!!d.pattern.off.like_on} @change=${(e: Event) => this.mutate((x) => (x.pattern.off.like_on = (e.target as HTMLInputElement).checked))} /><span>${t("pattern.off_like_on")}</span></label>
      ${d.pattern.off.like_on ? nothing : this.stepEditor(t("editor.off"), d.pattern.off, (fn) => this.mutate((x) => fn(x.pattern.off)), true)}
      ${this.advanced
        ? html`<label class="cb"><input type="checkbox" .checked=${!!d.pattern.off.reverse} @change=${(e: Event) => this.mutate((x) => (x.pattern.off.reverse = (e.target as HTMLInputElement).checked))} /><span>${t("pattern.reverse")}</span></label>`
        : nothing}`);
  }

  private stepEditor(title: string, s: StepDoc, edit: (fn: (x: StepDoc) => void) => void, off: boolean): TemplateResult {
    const { t } = this.ctx;
    const fmtS = (v: number): string => (v >= 60 && v % 60 === 0 ? `${v / 60}\u00a0min` : `${v}\u00a0s`);
    const iv = s.interval ?? { type: "fixed" as const, seconds: 30 };
    return html`<div class="item">
      <b>${title}</b>
      <div class="seg" role="group" aria-label=${title}>
        ${(["simultaneous", "sequential", "random"] as const).map(
          (m) => html`<button class="btn chip" aria-pressed=${s.mode === m} @click=${() => edit((x) => { x.mode = m; if (m !== "simultaneous" && !x.interval) x.interval = { type: "fixed", seconds: 30 }; })}>${t(`pattern.${m}`)}</button>`,
        )}
      </div>
      ${s.mode !== "simultaneous"
        ? html`<div class="seg" role="group" aria-label=${t("pattern.interval")}>
              <button class="btn chip" aria-pressed=${iv.type === "fixed"} @click=${() => edit((x) => (x.interval = { type: "fixed", seconds: iv.seconds ?? 30 }))}>${t("pattern.fixed")}</button>
              <button class="btn chip" aria-pressed=${iv.type === "random"} @click=${() => edit((x) => (x.interval = { type: "random", min_s: 60, max_s: 300 }))}>${t("pattern.random_interval")}</button>
            </div>
            ${iv.type === "fixed"
              ? html`<ds-stepper .value=${iv.seconds ?? 30} .min=${0} .max=${3600} .step=${30} .display=${fmtS} decLabel=${t("common.minus30s")} incLabel=${t("common.plus30s")} @value-changed=${(e: CustomEvent<number>) => edit((x) => (x.interval = { type: "fixed", seconds: e.detail }))}></ds-stepper>`
              : html`<div class="row" style="flex-wrap:wrap"><span class="small muted">${t("pattern.between")}</span>
                  <ds-stepper .value=${iv.min_s ?? 60} .min=${0} .max=${3600} .step=${30} .display=${fmtS} @value-changed=${(e: CustomEvent<number>) => edit((x) => (x.interval = { type: "random", min_s: e.detail, max_s: Math.max(e.detail, iv.max_s ?? 300) }))}></ds-stepper>
                  <span class="small muted">${t("pattern.and")}</span>
                  <ds-stepper .value=${iv.max_s ?? 300} .min=${0} .max=${3600} .step=${30} .display=${fmtS} @value-changed=${(e: CustomEvent<number>) => edit((x) => (x.interval = { type: "random", min_s: Math.min(iv.min_s ?? 60, e.detail), max_s: e.detail }))}></ds-stepper></div>`}`
        : nothing}
      ${this.advanced && !off
        ? html`<div class="row" style="flex-wrap:wrap"><span class="small muted">${t("pattern.jitter")}</span>
            <ds-stepper .value=${s.jitter_min} .min=${0} .max=${120} .step=${5} unit="min" @value-changed=${(e: CustomEvent<number>) => edit((x) => (x.jitter_min = e.detail))}></ds-stepper></div>`
        : nothing}
    </div>`;
  }

  // -------------------------------------------------------------- Anwesenheit

  private presenceSummary(p: PresenceDoc): string {
    const { t } = this.ctx;
    if (p.mode === "none") return t("presence.none_summary");
    const src = this.shortList(p.sources, (s) => String(this.ctx.hass.states[s.entity_id]?.attributes?.friendly_name ?? s.entity_id));
    return `${t(`presence.${p.mode}`)}${src ? ` · ${src}` : ""}`;
  }

  private presenceBlock(d: GroupDoc): TemplateResult {
    const { t } = this.ctx;
    return this.block("presence", "walk", t("editor.presence"), this.presenceSummary(d.presence), () =>
      this.presenceEditor(d.presence, "presence:group", (fn) => this.mutate((x) => fn(x.presence))),
    );
  }

  private presenceEditor(p: PresenceDoc, radioName: string, edit: (fn: (x: PresenceDoc) => void) => void): TemplateResult {
    const { t } = this.ctx;
    return html`
      <div class="stack" role="radiogroup" aria-label=${t("editor.presence")}>
        ${(["none", "only_when_present", "early_off_when_present"] as const).map(
          (m) => html`<label class="cb"><input type="radio" name=${radioName} .checked=${live(p.mode === m)} @change=${() => edit((x) => { x.mode = m; if (m === "early_off_when_present" && !x.early_off_at) x.early_off_at = { type: "time", time: "22:30", not_before: null, not_after: null }; })} /><span><b>${t(`presence.${m}`)}</b><br /><span class="small muted">${t(`presence.${m}_hint`)}</span></span></label>`,
        )}
      </div>
      ${p.mode === "early_off_when_present"
        ? html`<div><span class="small muted">${t("presence.early_off_at")}</span>
            <ds-edge .t=${t} .edge=${p.early_off_at ?? { type: "time", time: "22:30" }} label=${t("presence.early_off_at")} @edge-changed=${(e: CustomEvent<Edge>) => edit((x) => (x.early_off_at = e.detail))}></ds-edge></div>`
        : nothing}
      ${p.mode !== "none"
        ? html`<div class="stack">
              <b>${t("presence.sources")}</b>
              ${p.sources.map((s, i) => this.sourceRow(s, i, edit))}
              <div class="seg">
                ${(["tracker", "motion", "helper"] as const).map((k) => html`<button class="btn" @click=${() => edit((x) => x.sources.push({ entity_id: "", kind: k, ...(k === "motion" ? { absent_after_min: 90 } : {}), ...(k === "helper" ? { present_when_on: true } : {}) }))}>${icon("plus", true)}${t(`presence.add_${k}`)}</button>`)}
              </div>
              ${!p.sources.length ? html`<p class="small tone-warn">${t("presence.need_source")}</p>` : nothing}
              <p class="small muted">${t("presence.bedroom_hint")}</p>
            </div>`
        : nothing}`;
  }

  private sourceRow(s: SourceDoc, i: number, edit: (fn: (x: PresenceDoc) => void) => void): TemplateResult {
    const { t, hass } = this.ctx;
    const domains = SOURCE_DOMAINS[s.kind];
    const options = Object.values(hass.states).filter((x) => domains.includes(x.entity_id.split(".")[0] ?? "")).sort((a, b) => a.entity_id.localeCompare(b.entity_id));
    const upd = (fn: (x: SourceDoc) => void): void => edit((p) => { const t0 = p.sources[i]; if (t0) fn(t0); });
    return html`<div class="item">
      <div class="row"><b class="grow">${t(`presence.kind_${s.kind}`)}</b>
        <button class="icon-btn" aria-label=${t("presence.remove_source")} @click=${() => edit((p) => p.sources.splice(i, 1))}>${icon("delete")}</button></div>
      <label class="field">${t("presence.entity")}
        <select @change=${(e: Event) => upd((x) => (x.entity_id = (e.target as HTMLSelectElement).value))}>
          <option value="" ?selected=${!s.entity_id}>${t("presence.choose")}</option>
          ${options.map((o) => html`<option value=${o.entity_id} ?selected=${o.entity_id === s.entity_id}>${(o.attributes.friendly_name as string | undefined) ?? o.entity_id}</option>`)}
        </select></label>
      ${s.kind === "motion"
        ? html`<div class="row" style="flex-wrap:wrap"><span class="small muted">${t("presence.absent_after")}</span>
            <ds-stepper .value=${s.absent_after_min ?? 90} .min=${5} .max=${720} .step=${5} unit="min" @value-changed=${(e: CustomEvent<number>) => upd((x) => (x.absent_after_min = e.detail))}></ds-stepper></div>`
        : nothing}
      ${s.kind === "helper"
        ? html`<label class="field">${t("presence.present_when")}
            <select @change=${(e: Event) => upd((x) => (x.present_when_on = (e.target as HTMLSelectElement).value === "on"))}>
              <option value="on" ?selected=${s.present_when_on !== false}>${t("presence.when_on")}</option>
              <option value="off" ?selected=${s.present_when_on === false}>${t("presence.when_off")}</option>
            </select></label>`
        : nothing}
      ${s.kind === "tracker" ? html`<p class="small muted">${t("presence.tracker_note")}</p>` : nothing}
    </div>`;
  }

  // ------------------------------------------------------------ Untergruppen

  private subgroupsBlock(d: GroupDoc): TemplateResult {
    const { t } = this.ctx;
    const summary = d.subgroups.length ? this.shortList(d.subgroups, (s) => s.name || t("editor.subgroup_unnamed")) : t("editor.subgroups_empty_short");
    return this.block("subgroups", "group", t("editor.subgroups", { n: d.subgroups.length }), summary, () => html`
      ${!d.subgroups.length ? html`<p class="muted">${t("editor.subgroups_explain")}</p>` : nothing}
      ${d.subgroups.map((s) => this.subgroupItem(d, s))}
      <button class="btn" @click=${() => this.mutate((x) => x.subgroups.push({ id: rid(), name: "", excluded_windows: [], early_end: {}, presence: "inherit", presence_config: null }))}>${icon("plus")}${t("editor.add_subgroup")}</button>`);
  }

  private subgroupItem(d: GroupDoc, s: SubgroupDoc): TemplateResult {
    const { t } = this.ctx;
    const view = this.view();
    const upd = (fn: (x: SubgroupDoc) => void): void => this.mutate((g) => { const t0 = g.subgroups.find((y) => y.id === s.id); if (t0) fn(t0); });
    const saved = !!view?.config.subgroups.some((x) => x.id === s.id);
    const auto = view?.automation.subgroups[s.id] ?? true;
    const count = d.members.filter((m) => m.subgroup_id === s.id).length;
    return html`<div class="item" data-subgroup=${s.id}>
      <div class="row">
        <label class="field grow">${t("editor.subgroup_name")}<input type="text" .value=${s.name} @change=${(e: Event) => upd((x) => (x.name = (e.target as HTMLInputElement).value))} /></label>
        <button class="icon-btn" aria-label=${t("editor.remove_subgroup")} @click=${() => this.mutate((g) => { g.subgroups = g.subgroups.filter((y) => y.id !== s.id); g.members.forEach((m) => { if (m.subgroup_id === s.id) m.subgroup_id = null; }); })}>${icon("delete")}</button>
      </div>
      <p class="small muted">${t("editor.subgroup_devices", { n: count })}</p>
      ${saved && count ? html`<button class="btn ghost" data-action="sub-names" @click=${() => void this.resetNames({ kind: "subgroup", id: s.id })}>${t("names.reset_subgroup")}</button>` : nothing}
      ${saved
        ? html`<label class="cb"><span class="switch"><input type="checkbox" role="switch" .checked=${live(auto)} @change=${async (e: Event) => { await this.ctx.run(this.ctx.api.commandAutomation(this.groupId, (e.target as HTMLInputElement).checked, s.id)); this.requestUpdate(); }} /></span><span>${t("editor.subgroup_automation")}</span></label>
            ${this.subgroupSwitch(s)}`
        : nothing}
      ${d.windows.length
        ? html`<div class="stack" style="gap:4px"><b class="small">${t("editor.subgroup_windows")}</b>
            ${d.windows.map((w) => {
              const excluded = s.excluded_windows.includes(w.id);
              const early = s.early_end[w.id];
              return html`<div class="stack" style="gap:6px">
                <label class="cb"><input type="checkbox" .checked=${!excluded} @change=${(e: Event) => upd((x) => { const on = (e.target as HTMLInputElement).checked; x.excluded_windows = on ? x.excluded_windows.filter((i) => i !== w.id) : [...x.excluded_windows, w.id]; })} /><span class="wrap">${w.label || t("editor.window_unnamed")} (${this.edgeText(w.start)}–${this.edgeText(w.end)})</span></label>
                ${excluded
                  ? nothing
                  : html`<div class="row" style="flex-wrap:wrap;padding-inline-start:36px"><span class="small muted">${t("editor.early_end")}</span>
                      <select style="width:auto" aria-label=${t("editor.early_end")} data-early=${w.id} @change=${(e: Event) => upd((x) => { const v = (e.target as HTMLSelectElement).value; if (v === "none") delete x.early_end[w.id]; else if (v === "before_end") x.early_end[w.id] = { type: "before_end", minutes: 60 }; else x.early_end[w.id] = { type: "time", time: "22:00" }; })}>
                        <option value="none" ?selected=${!early}>${t("editor.early_none")}</option>
                        <option value="before_end" ?selected=${early?.type === "before_end"}>${t("editor.early_before_end")}</option>
                        <option value="at" ?selected=${early?.type === "time" || early?.type === "sun"}>${t("editor.early_at")}</option>
                      </select>
                      ${early?.type === "before_end" ? html`<ds-stepper .value=${early.minutes ?? 0} .min=${0} .max=${600} .step=${15} unit="min" @value-changed=${(e: CustomEvent<number>) => upd((x) => (x.early_end[w.id] = { type: "before_end", minutes: e.detail }))}></ds-stepper>` : nothing}
                      ${early && early.type !== "before_end"
                        ? html`<ds-edge .t=${t} .edge=${early as Edge} label=${t("editor.early_end")} @edge-changed=${(e: CustomEvent<Edge>) => upd((x) => (x.early_end[w.id] = earlyFromEdge(e.detail)))}></ds-edge>`
                        : nothing}
                    </div>`}
              </div>`;
            })}</div>`
        : nothing}
      <label class="field">${t("editor.subgroup_presence")}
        <select @change=${(e: Event) => upd((x) => { const v = (e.target as HTMLSelectElement).value as SubgroupDoc["presence"]; x.presence = v; if (v === "own" && !x.presence_config) x.presence_config = { mode: "only_when_present", early_off_at: null, sources: [] }; })}>
          <option value="inherit" ?selected=${s.presence === "inherit"}>${t("editor.presence_inherit")}</option>
          <option value="own" ?selected=${s.presence === "own"}>${t("editor.presence_own")}</option>
          <option value="none" ?selected=${s.presence === "none"}>${t("editor.presence_none")}</option>
        </select></label>
      ${s.presence === "own" && s.presence_config ? this.presenceEditor(s.presence_config, `presence:sub:${s.id}`, (fn) => upd((x) => x.presence_config && fn(x.presence_config))) : nothing}
    </div>`;
  }

  /** Schalten nur für die Geräte dieser Untergruppe (4.7): an/aus, vorübergehend, zurück zur Automatik. */
  private subgroupSwitch(s: SubgroupDoc): TemplateResult | typeof nothing {
    const { t, api } = this.ctx;
    const live = (this.view()?.members ?? []).filter((m) => m.subgroup_id === s.id);
    if (!live.length) return nothing;
    const scope = { group_id: this.groupId, subgroup_id: s.id };
    const name = s.name || t("editor.subgroup_unnamed");
    const on = live.filter((m) => m.state === "on").length;
    return html`<div class="stack" style="gap:6px" data-subgroup-switch=${s.id}>
      <span class="small muted wrap">${t("editor.subgroup_switch", { on, total: live.length })}</span>
      <div class="seg">
        <button class="btn chip" data-action="sub-on" @click=${() => void this.ctx.run(api.commandSwitch({ ...scope, state: true }), t("toast.switched_on"))}>${t("device.turn_on")}</button>
        <button class="btn chip" data-action="sub-off" @click=${() => void this.ctx.run(api.commandSwitch({ ...scope, state: false }), t("toast.switched_off"))}>${t("device.turn_off")}</button>
        <button class="btn chip" data-action="sub-temporary" @click=${() => (this.timed = { kind: "temporary", subgroupId: s.id, heading: t("timed.temporary_title", { name }), initialState: on === 0 })}>${t("timed.temporary_btn")}</button>
        ${live.some((m) => m.override || m.temporary)
          ? html`<button class="btn chip" data-action="sub-clear" @click=${() => void this.ctx.run(api.commandClear(scope), t("toast.cleared"))}>${icon("hand", true)}${t("device.clear")}</button>`
          : nothing}
      </div>
    </div>`;
  }

  // ----------------------------------------------------------------- Vorschau

  private previewBlock(): TemplateResult {
    const { t, fmt } = this.ctx;
    const days = this.previewMode === "today" ? this.preview.slice(0, 1) : this.previewMode === "tomorrow" ? this.preview.slice(1, 2) : this.preview;
    const label = (d: PreviewDay): string => new Intl.DateTimeFormat(fmt.lang === "pseudo" ? "en" : fmt.lang, { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${d.date}T12:00:00Z`));
    const first = this.preview[0]?.commands ?? [];
    const sum = first.length ? t("editor.preview_sticky", { on: first.find((e) => e.state === "on") ? fmtTime(first.find((e) => e.state === "on")?.time ?? "", fmt) : "–", off: [...first].reverse().find((e) => e.state === "off") ? fmtTime([...first].reverse().find((e) => e.state === "off")?.time ?? "", fmt) : "–" }) : t("editor.preview_none");
    const errors = [...new Set(this.previewIssues.filter((i) => i.severity === "error").map((i) => i.code))];
    return html`<details class="block pv" ?open=${this.open.has("preview")} @toggle=${(e: Event) => this.toggleBlock("preview", (e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span class="ic">${icon("calendar")}</span><span class="grow block-summary"><b>${t("editor.preview")}</b><span class="small muted summary-text" title=${sum}>${sum}</span></span>${this.helpButton("preview", t("editor.preview"))}${icon("chevronDown")}</summary>
      <div class="inner">${this.helpText("preview")}
        <div class="seg" role="group" aria-label=${t("editor.preview")}>
          ${(["today", "tomorrow", "week"] as const).map((m) => html`<button class="btn chip" aria-pressed=${this.previewMode === m} @click=${() => (this.previewMode = m)}>${t(`editor.preview_${m}`)}</button>`)}
        </div>
        ${days.map((day) => html`<div>
          ${this.previewMode === "week" ? html`<b class="small">${label(day)}</b>` : nothing}
          ${this.previewRows(day.commands).length ? this.previewRows(day.commands) : html`<p class="small muted">${t("editor.preview_day_none")}</p>`}
          ${day.windows.filter((w) => w.skipped).map((w) => html`<p class="small tone-warn wrap">${t("editor.window_skipped", { reason: windowSkipText(t, w.skipped ?? "") })}</p>`)}
        </div>`)}
        ${this.previewIssues.filter((i) => i.severity !== "error").map((i) => html`<p class="small tone-warn wrap">${checkText(t, i.code)}</p>`)}
      </div>
    </details>
    ${errors.length ? html`<div class="preview-errors small tone-error wrap" role="status">${errors.map((code) => html`<div>${checkText(t, code)}</div>`)}</div>` : nothing}`;
  }

  private previewRows(edges: PlanEdge[]): TemplateResult[] {
    const { t, fmt } = this.ctx;
    const sorted = [...edges].sort((a, b) => a.time.localeCompare(b.time));
    const clusters: { first: PlanEdge; last: PlanEdge; items: PlanEdge[] }[] = [];
    for (const e of sorted) {
      const c = clusters[clusters.length - 1];
      if (c && c.first.state === e.state && c.first.window === e.window && Date.parse(e.time) - Date.parse(c.last.time) <= 30 * 60_000) {
        c.items.push(e);
        c.last = e;
      } else clusters.push({ first: e, last: e, items: [e] });
    }
    return clusters.map((c) => {
      const names = [...new Set(c.items.map((e) => e.decor_name || e.entity_id))];
      const what = names.length <= 2 ? names.join(", ") : t("editor.devices_n", { n: names.length });
      const span = c.first !== c.last ? ` – ${fmtTime(c.last.time, fmt)}` : "";
      return html`<div class="pvrow"><b class="tnum nb">${fmtTime(c.first.time, fmt)}</b><span class="wrap">${t(c.first.state === "on" ? "editor.pv_on" : "editor.pv_off", { what })}${span ? html` <span class="muted nb">${span}</span>` : nothing}</span></div>`;
    });
  }

  // ------------------------------------------------------------------- Aktionen

  /** Vorschau (dry_run) für den gewählten Umfang; Ausführung nutzt dieselben Parameter. */
  private async resetNames(scope: NamesScope): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.namesReset({ ...namesParams(this.groupId, scope), dry_run: true }));
    if (res) this.namesDialog = { names: res.names, scope, busy: false };
  }

  private async confirmNames(): Promise<void> {
    const dlg = this.namesDialog;
    if (!dlg) return;
    const before = this.beforeImmediate();
    this.namesDialog = { ...dlg, busy: true };
    const ok = await this.ctx.run(this.ctx.api.namesReset(namesParams(this.groupId, dlg.scope)).then(() => true), this.ctx.t("toast.names_reset"));
    if (!ok) {
      this.namesDialog = { ...dlg, busy: false };
      return;
    }
    const ids = new Set(dlg.names.map((n) => n.member_id));
    this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#names")?.close();
    this.moreOpen = false;
    await this.syncSaved((doc) => doc.members.forEach((m) => { if (ids.has(m.id)) m.decor_name = ""; }), before);
  }

  private renderNames(): unknown {
    const { t } = this.ctx;
    const dlg = this.namesDialog;
    const saved = this.view()?.config;
    const name = (m: MemberDoc): string => m.decor_name || ((this.ctx.hass.states[m.entity_id]?.attributes?.friendly_name as string | undefined) ?? m.entity_id);
    const options: { key: string; label: string }[] = saved
      ? [
          { key: "group", label: t("names.scope_group") },
          ...(saved.subgroups.length ? [{ key: "main", label: t("names.scope_main") }] : []),
          ...saved.subgroups.map((sg) => ({ key: `subgroup:${sg.id}`, label: t("names.scope_subgroup", { name: sg.name || t("editor.subgroup_unnamed") }) })),
        ]
      : [];
    const members = [...(saved?.members ?? [])].sort((a, b) => a.order - b.order);
    const cur = dlg ? scopeKey(dlg.scope) : "";
    return html`<ds-sheet id="names" ?open=${!!dlg} heading=${t("editor.names_reset")} closeLabel=${t("common.close")} @sheet-closed=${() => (this.namesDialog = null)}>
      ${dlg
        ? html`<div class="stack" role="radiogroup" aria-label=${t("names.scope")}>
              <b>${t("names.scope")}</b>
              ${options.map((o) => html`<label class="cb"><input type="radio" name="names-scope" .checked=${cur === o.key} @change=${() => void this.resetNames(parseScopeKey(o.key))} /><span class="wrap">${o.label}</span></label>`)}
              <label class="cb"><input type="radio" name="names-scope" .checked=${dlg.scope.kind === "member"} @change=${() => members[0] && void this.resetNames({ kind: "member", id: members[0].id })} /><span>${t("names.scope_member")}</span></label>
              ${dlg.scope.kind === "member"
                ? html`<label class="field"><span class="sr">${t("names.scope_member")}</span><select data-names-member @change=${(e: Event) => void this.resetNames({ kind: "member", id: (e.target as HTMLSelectElement).value })}>
                    ${members.map((m) => html`<option value=${m.id} ?selected=${dlg.scope.kind === "member" && dlg.scope.id === m.id}>${name(m)}</option>`)}
                  </select></label>`
                : nothing}
            </div>
            <p data-names-count>${dlg.names.length ? t("editor.names_reset_text", { n: dlg.names.length }) : t("names.none")}</p>
            <ul>${dlg.names.map((n) => html`<li class="wrap">${n.decor_name} <span class="muted small nb">(${n.entity_id})</span></li>`)}</ul>
            <div slot="footer"><button class="btn" @click=${() => this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#names")?.close()}>${t("common.cancel")}</button>
              <button class="btn danger" data-action="names-do" ?disabled=${!dlg.names.length || dlg.busy} @click=${() => void this.confirmNames()}>${t("editor.names_reset_do")}</button></div>`
        : nothing}
    </ds-sheet>`;
  }

  private async confirmTimed(e: CustomEvent<TimedConfirm>): Promise<void> {
    const sheet = e.target as DsTimedSheet;
    const cur = this.timed;
    if (!cur) return;
    const { api, t } = this.ctx;
    const scope = { group_id: this.groupId, ...(cur.subgroupId ? { subgroup_id: cur.subgroupId } : {}) };
    const call =
      cur.kind === "pause"
        ? api.commandPause({ group_id: this.groupId, ...e.detail.params })
        : api.commandTemporary({ ...scope, state: e.detail.state, ...e.detail.params });
    const ok = await this.ctx.run(call.then(() => true), t(cur.kind === "pause" ? "toast.paused" : "toast.temporary"));
    if (ok) sheet.close();
    else sheet.failed();
  }

  private async showText(): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.groupText(this.groupId));
    if (res) this.textDialog = typeof res === "string" ? res : res.text;
  }

  private identityBlock(g: GroupView, d: GroupDoc): TemplateResult {
    const { t } = this.ctx;
    const fields = html`<div class="row" style="flex-wrap:wrap">
        <label class="field grow" style="min-width:200px">${t("editor.name")}<input type="text" .value=${d.name} @change=${(e: Event) => this.mutate((x) => (x.name = (e.target as HTMLInputElement).value))} /></label>
        <label class="field occasion" style="min-width:180px">${t("editor.occasion")}
          <select @change=${(e: Event) => this.mutate((x) => (x.occasion = (e.target as HTMLSelectElement).value))}>
            ${OCCASIONS.map((o) => html`<option value=${o} ?selected=${d.occasion === o}>${t(`occasion.${o}`)}</option>`)}
          </select></label>
      </div>`;
    if (this.needsSetup(g)) return fields;
    const occasion = t(`occasion.${d.occasion}`);
    return html`<details class="block identity" ?open=${this.open.has("identity")} @toggle=${(e: Event) => this.toggleBlock("identity", (e.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <span class="grow block-summary"><b>${t("editor.name")} · ${t("editor.occasion")}</b><span class="small muted summary-text" title=${occasion}>${occasion}</span></span>
        ${icon("chevronDown")}
      </summary>
      <div class="inner">${fields}</div>
    </details>`;
  }

  protected render(): unknown {
    const { t, state: st } = this.ctx;
    const g = this.view();
    const d = this.draft;
    if (!g || !d) {
      return html`<div class="page"><button class="btn" @click=${() => this.ctx.go({ view: "groups" })}>${icon("back")}${t("common.back")}</button><p class="muted">${t("editor.not_found")}</p></div>`;
    }
    const dirty = this.isDirty();
    const auto = isAutomationActive(g.automation, st.now);
    const errors = this.report?.errors ?? [];
    const affected = this.report?.affected ?? [];
    return html`<div class="page">
      <div class="top">
        <button class="icon-btn" aria-label=${t("common.back")} @click=${() => this.ctx.go({ view: "groups" })}>${icon("back")}</button>
        <h1 class="grow wrap">${d.name || t("editor.unnamed")}</h1>
        <label class="auto row" style="gap:4px"><span class="switch"><input type="checkbox" role="switch" .checked=${live(auto)} aria-label=${t("group.automation_of", { name: g.name })} @change=${async (e: Event) => { await this.ctx.run(this.ctx.api.commandAutomation(g.id, (e.target as HTMLInputElement).checked)); this.requestUpdate(); }} /></span><span class="small">${t("group.automation")}</span></label>
        <button class="icon-btn" aria-label=${t("group.more", { name: g.name })} @click=${() => (this.moreOpen = true)}>${icon("more")}</button>
      </div>
      <p class="muted small wrap">${t(`status.${g.status}`)} · ${t("group.count_on", { on: g.members.filter((m) => m.state === "on").length, total: g.members.length })}</p>
      ${this.remoteChanged ? html`<div class="banner">${icon("alert")}<span class="grow wrap">${t("editor.remote_changed")}</span><button class="btn" @click=${() => this.discard()}>${t("editor.reload")}</button></div>` : nothing}
      ${this.identityBlock(g, d)}
      <div class="cols">
        <div class="preview">${this.previewBlock()}</div>
        <div class="blocks" data-tour="editor-blocks">
          ${this.devicesBlock(d)} ${this.whenBlock(d)} ${this.howBlock(d)} ${this.presenceBlock(d)} ${this.subgroupsBlock(d)}
        </div>
      </div>
      ${dirty
        ? html`<div class="savebar" role="region" aria-label=${t("editor.save_bar")}>
            <div class="msg small wrap" role="status">
              ${errors.length
                ? html`<b class="tone-error">${t("editor.errors", { n: errors.length })}</b><br />${[...new Set(errors.map((e) => checkText(t, e.code)))].slice(0, 3).map((m) => html`<span class="tone-error">${m}</span><br />`)}`
                : affected.length
                  ? html`<b>${t("editor.impact", { n: affected.length })}</b>`
                  : html`<b>${t("editor.unsaved")}</b>`}
            </div>
            <button class="btn" ?disabled=${this.saving} @click=${() => this.discard()}>${t("editor.discard")}</button>
            <button class="btn primary" ?disabled=${this.saving || errors.length > 0} @click=${() => void this.save()}>${t("editor.save")}</button>
          </div>`
        : nothing}
    </div>
    ${this.renderPicker(d)} ${this.renderMore(g)}
    <ds-timed-sheet .ctx=${this.ctx} kind=${this.timed?.kind ?? "temporary"} ?open=${!!this.timed} .initialState=${this.timed?.initialState ?? true} heading=${this.timed?.heading ?? ""}
      @timed-closed=${() => (this.timed = null)} @timed-confirm=${(e: CustomEvent<TimedConfirm>) => void this.confirmTimed(e)}></ds-timed-sheet>
    ${this.renderNames()} ${this.renderTemplateAsk()}
    <ds-sheet id="text" ?open=${!!this.textDialog} heading=${t("editor.as_text")} closeLabel=${t("common.close")} @sheet-closed=${() => (this.textDialog = "")}>
      <pre class="wrap" style="white-space:pre-wrap;margin:0;font:inherit">${this.textDialog}</pre>
    </ds-sheet>
    ${st.revision ? nothing : nothing}`;
  }

  private async duplicate(g: GroupView): Promise<void> {
    const res = await this.ctx.run(this.ctx.api.duplicate(g.id, this.ctx.t("group.copy_name", { name: g.name })), this.ctx.t("toast.duplicated"));
    if (res) this.ctx.go({ view: "group", id: res.group_id });
  }

  private async saveTemplate(g: GroupView): Promise<void> {
    await this.ctx.run(this.ctx.api.saveTemplate(g.id, g.name), this.ctx.t("toast.template_saved"));
  }

  private renderMore(g: GroupView): unknown {
    const { t } = this.ctx;
    const act = (fn: () => void) => () => {
      this.shadowRoot?.querySelector<HTMLElementTagNameMap["ds-sheet"]>("#more")?.close();
      setTimeout(fn, 320);
    };
    const on = g.members.filter((m) => m.state === "on").length;
    return html`<ds-sheet id="more" ?open=${this.moreOpen} heading=${g.name} closeLabel=${t("common.close")} @sheet-closed=${() => (this.moreOpen = false)}>
      <div class="stack">
        <button class="btn" @click=${act(() => void this.showText())}>${icon("list")}${t("editor.as_text")}</button>
        <button class="btn" @click=${act(() => void this.resetNames({ kind: "group" }))}>${t("editor.names_reset")}</button>
        ${g.members.some((m) => m.override || m.temporary) ? html`<button class="btn" @click=${act(() => void this.ctx.run(this.ctx.api.commandClear({ group_id: g.id }), t("toast.cleared")))}>${icon("hand", true)}${t("editor.clear_all")}</button>` : nothing}
        <div class="small muted">${t("editor.switch_now")}</div>
        <div class="seg">
          <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandSwitch({ group_id: g.id, state: true }), t("toast.switched_on")))}>${t("device.turn_on")}</button>
          <button class="btn chip" @click=${act(() => void this.ctx.run(this.ctx.api.commandSwitch({ group_id: g.id, state: false }), t("toast.switched_off")))}>${t("device.turn_off")}</button>
        </div>
        <button class="btn" data-action="temporary" @click=${act(() => (this.timed = { kind: "temporary", heading: t("timed.temporary_title", { name: g.name }), initialState: on === 0 }))}>${icon("clock")}${t("timed.temporary_btn")}</button>
        <button class="btn" data-action="pause" @click=${act(() => (this.timed = { kind: "pause", heading: t("timed.pause_title", { name: g.name }), initialState: true }))}>${icon("pause")}${t("timed.pause_btn")}</button>
        <button class="btn" ?disabled=${this.isDirty()} @click=${act(() => void this.duplicate(g))}>${icon("copy")}${t("group.duplicate")}</button>
        <button class="btn" ?disabled=${this.isDirty()} @click=${act(() => void this.saveTemplate(g))}>${icon("list")}${t("group.save_template")}</button>
        <button class="btn" @click=${act(() => this.ctx.release({ kind: "archive", groupId: g.id, name: g.name, devicesOn: on }))}>${icon("archive")}${t("group.archive")}</button>
        <button class="btn danger" @click=${act(() => this.ctx.release({ kind: "delete", groupId: g.id, name: g.name, devicesOn: on }))}>${icon("delete")}${t("group.delete")}</button>
      </div>
    </ds-sheet>`;
  }

  private renderPicker(d: GroupDoc): unknown {
    const { t } = this.ctx;
    const rep = this.replacing;
    const repName = rep ? rep.decor_name || ((this.ctx.hass.states[rep.entity_id]?.attributes?.friendly_name as string | undefined) ?? rep.entity_id) : "";
    return html`<ds-device-picker .ctx=${this.ctx} ?open=${this.pickerOpen} mode=${rep ? "replace" : "add"} groupId=${this.groupId} replacing=${rep?.entity_id ?? ""}
      .have=${new Set(d.members.map((m) => m.entity_id))} heading=${rep ? t("replace.title", { name: repName }) : t("editor.add_devices")}
      @picker-closed=${() => { this.pickerOpen = false; this.replacing = null; }} @device-picked=${(e: CustomEvent<DevicePick>) => this.onPick(e)}></ds-device-picker>`;
  }

}

/** Frühes Ende „zu einem Zeitpunkt“: Uhrzeit oder Sonnenaufgang/-untergang ± min (wie Fenstergrenzen, 4.5). */
export function earlyFromEdge(e: Edge): EarlyEnd {
  return e.type === "sun" ? { type: "sun", event: e.event ?? "sunset", offset_min: e.offset_min ?? 0 } : { type: "time", time: e.time ?? "22:00" };
}

function weekdayNames(lang: string): string[] {
  const fmt = new Intl.DateTimeFormat(lang === "pseudo" ? "en" : lang, { weekday: "short", timeZone: "UTC" });
  // 5. Jan 2026 = Montag
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2026, 0, 5 + i))));
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-group-editor": DsGroupEditor;
  }
}
