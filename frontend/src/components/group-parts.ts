import { html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { icon } from "./icon";
import { OCCASION_ICONS } from "../icons";
import type { Translate } from "../i18n";

/** Zwischenüberschrift je Anlass, gleich in Übersicht und Gruppen; `actions` steht am rechten Rand. */
export function occasionHead(t: Translate, occasion: string, count: number, actions: unknown = nothing): unknown {
  return html`<div class="occ" data-occasion=${occasion}>
    <span class="ic">${icon(OCCASION_ICONS[occasion] ?? "bulb")}</span>
    <div class="grow">
      <h2 class="wrap">${t(`occasion.${occasion}`)}</h2>
      <span class="small muted">${t("groups.count", { n: count })}</span>
    </div>
    ${actions}
  </div>`;
}

/** Großer Schalter am rechten Rand einer Gruppe (Übersicht: von Hand, Gruppen: Automatik), Zustand und Zweck darunter. */
export function groupSwitch(p: {
  kind: "manual" | "automation";
  label: string;
  /** Beschriftung unter dem Schalter. */
  text: unknown;
  on: boolean;
  disabled?: boolean;
  change: (input: HTMLInputElement) => void;
}): unknown {
  return html`<label class="group-switch" data-tour=${p.kind}>
    <span class="switch"><input type="checkbox" role="switch" .checked=${live(p.on)} ?disabled=${p.disabled ?? false} aria-label=${p.label}
      @change=${(e: Event) => p.change(e.target as HTMLInputElement)} /></span>
    <span class="wrap">${p.text}</span>
  </label>`;
}
