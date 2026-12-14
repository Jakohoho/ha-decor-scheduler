import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { repeat } from "lit/directives/repeat.js";
import type { Translate } from "../i18n";
import { shared } from "../styles";
import type { GroupDoc, LightPoint, LightProfiles } from "../types";
import { icon } from "./icon";

type Mode = "brightness" | "rgb" | "both";
const MODES: Mode[] = ["brightness", "rgb", "both"];
export const MAX_LIGHT_POINTS = 12;

/** Keep only profiles owned by a light still in this group. */
export function pruneLightProfiles(doc: GroupDoc): void {
  const members = new Set(doc.members.filter((m) => m.entity_id.startsWith("light.")).map((m) => m.id));
  for (const window of doc.windows) {
    if (!window.light_profiles) continue;
    for (const id of Object.keys(window.light_profiles)) {
      if (!members.has(id)) delete window.light_profiles[id];
    }
    if (!Object.keys(window.light_profiles).length) delete window.light_profiles;
  }
}

export function setLightMode(points: LightPoint[], mode: Mode): LightPoint[] {
  return points.map((p) => ({
    ...(mode !== "rgb" ? { brightness: p.brightness ?? 100 } : {}),
    ...(mode !== "brightness" ? { rgb: p.rgb ?? [255, 255, 255] } : {}),
  }));
}

export function brightnessInput(input: string, previous: number): number {
  const n = Number(input);
  return input.trim() && Number.isFinite(n) ? Math.min(100, Math.max(1, Math.round(n))) : previous;
}

function colorHex(rgb: NonNullable<LightPoint["rgb"]>): string {
  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function parseColor(value: string): NonNullable<LightPoint["rgb"]> {
  return [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16)) as NonNullable<LightPoint["rgb"]>;
}

@customElement("ds-light-profiles")
export class DsLightProfiles extends LitElement {
  static styles = [
    shared,
    css`
      :host { display: block; min-width: 0; }
      details { border-top: 1px solid var(--ds-line); padding-top: 6px; }
      summary { cursor: pointer; min-height: 48px; padding: 13px 0; font-weight: 600; }
      p { margin: 0; }
      .profiles { display: grid; gap: 8px; padding: 4px 0; }
      .profile { border: 1px solid var(--ds-line); border-radius: 12px; padding: 8px; min-width: 0; }
      .profile-head, .point, .label-value { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .profile-head strong { flex: 1 1 7rem; }
      .mode { width: auto; min-width: 0; }
      .point + .point { border-top: 1px solid var(--ds-line); }
      .point { padding: 2px 0; }
      .point-name { flex: 1 1 4rem; }
      input[type="number"] { width: 4.5rem; padding: 0 6px; }
      input[type="color"] {
        width: 44px; height: 44px; padding: 4px;
        border: 1px solid var(--ds-line); border-radius: 10px;
        background: var(--ds-card); cursor: pointer;
      }
    `,
  ];

  @property({ attribute: false }) t!: Translate;
  @property({ attribute: false }) lights: { id: string; name: string }[] = [];
  @property({ attribute: false }) profiles: LightProfiles = {};

  @state() private pending = "";

  private change(id: string, points: LightPoint[]): void {
    this.dispatchEvent(new CustomEvent("light-profile-changed", { detail: { id, points } }));
  }

  private point(id: string, points: LightPoint[], p: LightPoint, i: number): TemplateResult {
    const { t } = this;
    const label = points.length === 1 ? t("light_profile.fixed") : t("light_profile.point", { percent: Math.round(i * 100 / (points.length - 1)) });
    const update = (patch: LightPoint): void => this.change(id, points.map((item, index) => index === i ? { ...item, ...patch } : item));
    return html`<div class="point" role="group" aria-label=${label}>
      <span class="point-name small muted">${label}</span>
      ${p.brightness === undefined ? nothing : html`<label class="label-value">
        <span class="small">${t("light_profile.brightness_pct")}</span>
        <input type="number" min="1" max="100" step="1" .value=${live(String(p.brightness))} @change=${(e: Event) => {
          const field = e.target as HTMLInputElement;
          const value = brightnessInput(field.value, p.brightness!);
          field.value = String(value);
          update({ brightness: value });
        }} /></label>`}
      ${p.rgb === undefined ? nothing : html`<input type="color" aria-label=${t("light_profile.rgb")} .value=${live(colorHex(p.rgb))}
        @change=${(e: Event) => update({ rgb: parseColor((e.target as HTMLInputElement).value) })} />`}
      ${points.length < 2 ? nothing : html`<button type="button" class="icon-btn" aria-label=${t("light_profile.remove_point", { point: label })}
        @click=${() => this.change(id, points.filter((_, n) => n !== i))}>${icon("delete")}</button>`}
    </div>`;
  }

  private profile(id: string, name: string, points: LightPoint[]): TemplateResult {
    const { t } = this;
    const mode: Mode = points[0].rgb ? (points[0].brightness === undefined ? "rgb" : "both") : "brightness";
    return html`<section class="profile" aria-label=${name}>
      <div class="profile-head">
        <strong class="wrap">${name}</strong>
        <select class="mode" aria-label=${t("light_profile.controls")} @change=${(e: Event) => {
          const value = (e.target as HTMLSelectElement).value;
          this.change(id, value ? setLightMode(points, value as Mode) : []);
        }}>
          <option value="">${t("light_profile.none")}</option>
          ${MODES.map((m) => html`<option value=${m} ?selected=${m === mode}>${t(m === "rgb" ? "light_profile.color_only" : "light_profile." + m)}</option>`)}
        </select>
        <button type="button" class="icon-btn" aria-label=${t("light_profile.remove", { name })} @click=${() => this.change(id, [])}>${icon("delete")}</button>
      </div>
      ${points.map((p, i) => this.point(id, points, p, i))}
      <button type="button" class="btn ghost" ?disabled=${points.length >= MAX_LIGHT_POINTS}
        @click=${() => this.change(id, [...points, structuredClone(points[points.length - 1])])}>${icon("plus")}${t("light_profile.add_point")}</button>
    </section>`;
  }

  render(): TemplateResult | typeof nothing {
    if (!this.lights.length) return nothing;
    const { t, profiles } = this;
    const has = (id: string): boolean => Object.hasOwn(profiles, id) && !!profiles[id].length;
    const active = this.lights.filter(({ id }) => has(id));
    const remaining = this.lights.filter(({ id }) => !has(id));
    return html`<details>
      <summary>${t("light_profile.title")}${active.length ? html` <span class="small muted">(${active.length})</span>` : nothing}</summary>
      <div class="profiles">
        <p class="small muted wrap">${t("light_profile.help")}</p>
        ${repeat(active, (light) => light.id, ({ id, name }) => this.profile(id, name, profiles[id]))}
        ${remaining.length ? html`<select aria-label=${t("light_profile.add")} @change=${(e: Event) => {
          const select = e.target as HTMLSelectElement;
          const id = select.value;
          select.value = "";
          this.pending = id;
        }}>
          <option value="" disabled selected>${t("light_profile.add")}</option>
          ${remaining.map(({ id, name }) => html`<option value=${id}>${name}</option>`)}
        </select>` : nothing}
        ${remaining.filter((l) => l.id === this.pending).map(({ id, name }) => html`
          <div class="profile-head">
            <strong class="wrap">${name}</strong>
            <select class="mode" aria-label=${t("light_profile.controls")} @change=${(e: Event) => {
              const mode = (e.target as HTMLSelectElement).value as Mode;
              this.pending = "";
              if (mode) this.change(id, setLightMode([{}], mode));
            }}>
              <option value="">${t("light_profile.none")}</option>
              ${MODES.map((m) => html`<option value=${m}>${t(m === "rgb" ? "light_profile.color_only" : "light_profile." + m)}</option>`)}
            </select>
            <button type="button" class="icon-btn" aria-label=${t("common.close")} @click=${() => (this.pending = "")}>${icon("close")}</button>
          </div>`)}
      </div>
    </details>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ds-light-profiles": DsLightProfiles;
  }
}
