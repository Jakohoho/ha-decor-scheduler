/** Vorlage auf die Zeitfenster anwenden: welche Untergruppen-Abweichungen fallen weg (Spezifikation 4.3/4.5)? */
import type { EarlyEnd, GroupDoc, WindowDoc } from "./types";

export interface TemplateLoss {
  subgroup_id: string;
  subgroup: string;
  window_id: string;
  kind: "excluded" | "early_end";
  early?: EarlyEnd;
}

/** Abweichungen (abgewählte Fenster, „früher aus“), die sich auf Fenster beziehen, die es nach der Vorlage nicht mehr gibt. */
export function templateLoss(d: GroupDoc, windows: WindowDoc[]): TemplateLoss[] {
  const keep = new Set(windows.map((w) => w.id));
  const out: TemplateLoss[] = [];
  for (const s of d.subgroups) {
    for (const id of s.excluded_windows) if (!keep.has(id)) out.push({ subgroup_id: s.id, subgroup: s.name, window_id: id, kind: "excluded" });
    for (const [id, early] of Object.entries(s.early_end)) if (!keep.has(id)) out.push({ subgroup_id: s.id, subgroup: s.name, window_id: id, kind: "early_end", early });
  }
  return out;
}

/** Fenster ersetzen und verwaiste Verweise der Untergruppen entfernen (sonst lehnt das Backend die Gruppe ab). */
export function applyTemplateWindows(d: GroupDoc, windows: WindowDoc[], newId: () => string): void {
  d.windows = structuredClone(windows).map((w) => ({ ...w, id: w.id || newId() }));
  const keep = new Set(d.windows.map((w) => w.id));
  for (const s of d.subgroups) {
    s.excluded_windows = s.excluded_windows.filter((id) => keep.has(id));
    s.early_end = Object.fromEntries(Object.entries(s.early_end).filter(([id]) => keep.has(id)));
  }
}
