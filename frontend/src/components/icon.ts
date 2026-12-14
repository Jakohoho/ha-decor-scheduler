import { svg, type TemplateResult } from "lit";
import { ICONS, type IconName } from "../icons";

export function icon(name: IconName | string, small = false): TemplateResult {
  const path = name in ICONS ? ICONS[name as IconName] : name;
  return svg`<svg class="icon ${small ? "sm" : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d=${path}></path></svg>`;
}
