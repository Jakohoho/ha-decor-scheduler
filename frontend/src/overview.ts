import { addDays, dayKey, minutesOfDay, type FormatCtx } from "./format";
import type { Span } from "./components/ds-timebar";
import type { GroupView, HistoryEntry, MemberView, PreviewDay } from "./types";

/** Fenster benachbarter Plantage: Übernachtfenster und über Mitternacht versetzte Kanten. */
export function overviewPreview(day: string): { date: string; days: number } {
  return { date: addDays(day, -2), days: 4 };
}

/** Ein Gruppenplan aus den Grundfenstern, unabhängig von Staffeln, Geräten und Untergruppen. */
export function groupPlanSpans(days: PreviewDay[], day: string, fmt: FormatCtx): Span[] {
  const minute = (iso: string): number => {
    const key = dayKey(iso, fmt);
    return key < day ? 0 : key > day ? 1440 : minutesOfDay(iso, fmt);
  };
  const spans = days.flatMap(({ windows }) => windows.flatMap((w) =>
    !w.skipped && w.start && w.end ? [{ from: minute(w.start), to: minute(w.end) }] : [],
  )).filter(({ from, to }) => to > from).sort((a, b) => a.from - b.from);
  const merged: Span[] = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && last.to >= span.from) last.to = Math.max(last.to, span.to);
    else merged.push(span);
  }
  return merged;
}

/** Vorhanden, aber ohne gültigen Zustand (auch: in HA registriert, aber noch nicht geladen). Lässt sich nicht schalten. */
export function isOffline(member: MemberView): boolean {
  return member.exists && member.state !== "on" && member.state !== "off";
}

/** Eingeschaltet und wirklich dieses Gerät (`exists` ist auch bei einem unbestätigten Austauschgerät falsch). */
export function isOn(member: MemberView): boolean {
  return member.state === "on" && member.exists !== false;
}

export function hasPresence(g: GroupView): boolean {
  return g.config.presence.mode !== "none" ||
    g.config.subgroups.some((s) => s.rules_enabled !== false && s.presence === "own" && s.presence_config != null && s.presence_config.mode !== "none");
}

export function presenceAffects(code: string): boolean {
  return code === "away" || code === "early_off_present";
}

type PresenceChange = { memberId: string; time: string; kind: "skipped" | "on" | "off" };

export function presenceChanges(entries: HistoryEntry[], groupId: string, day: string, fmt: FormatCtx): PresenceChange[] {
  const changes: PresenceChange[] = [];
  for (const entry of entries) {
    if (entry.group_id !== groupId || (entry.kind !== "command" && entry.kind !== "skipped")) continue;
    const [state, reason] = entry.detail.split(":");
    let kind: PresenceChange["kind"];
    if (entry.kind === "skipped" && presenceAffects(state ?? "")) kind = "skipped";
    else if (entry.kind === "command" && (state === "on" || state === "off") &&
      (reason === "presence" || reason === "early_off_time")) kind = state;
    else continue;
    if (dayKey(entry.time, fmt) === day) changes.push({ memberId: entry.member_id, time: entry.time, kind });
  }
  return changes.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}
