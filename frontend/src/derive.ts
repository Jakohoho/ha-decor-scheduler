/** Abgeleitete Daten für die Oberfläche (rein, testbar): Leisten, Hinweise, Gruppierungen. */
import { dayKey, minutesOfDay, type FormatCtx } from "./format";
import { isOffline, isOn } from "./overview";
import type { Span } from "./components/ds-timebar";
import type { DecorState, GroupView, HistoryEntry, MemberView, PlanEdge, TemporaryView } from "./types";

/** Soll-Abschnitte (Minuten) eines Geräts an einem Kalendertag aus Schaltkanten. */
export function sollSpans(edges: PlanEdge[], entityId: string, day: string, ctx: FormatCtx): Span[] {
  const mine = edges
    .filter((e) => e.entity_id === entityId)
    .sort((a, b) => a.time.localeCompare(b.time) || (a.time < b.time ? -1 : 0));
  const spans: Span[] = [];
  let openFrom: number | null = null;
  for (const e of mine) {
    const sameDay = dayKey(e.time, ctx) === day;
    const m = sameDay ? minutesOfDay(e.time, ctx) : dayKey(e.time, ctx) > day ? 1440 : 0;
    if (e.state === "on") {
      if (openFrom === null) openFrom = m;
    } else {
      spans.push({ from: openFrom ?? 0, to: m });
      openFrom = null;
    }
  }
  if (openFrom !== null && openFrom < 1440) spans.push({ from: openFrom, to: 1440 });
  return spans.filter((s) => s.to > s.from);
}

/** Ist-Abschnitte aus Verlaufseinträgen vom Typ `command` (`on:…`/`off:…`) und erkannten Handschaltungen. */
export function istSpans(
  entries: HistoryEntry[],
  memberId: string,
  day: string,
  ctx: FormatCtx,
  nowIso: string | null,
  currentOn: boolean,
): Span[] {
  const mine = entries
    .filter((e) => e.member_id === memberId && (e.kind === "command" || e.kind === "manual_detected"))
    .map((e) => ({ at: e.time, on: eventIsOn(e) }))
    .filter((e): e is { at: string; on: boolean } => e.on !== null && dayKey(e.at, ctx) === day)
    .sort((a, b) => a.at.localeCompare(b.at));
  const spans: Span[] = [];
  let openFrom: number | null = null;
  if (mine[0] && !mine[0].on) openFrom = 0;
  for (const e of mine) {
    const m = minutesOfDay(e.at, ctx);
    if (e.on) {
      if (openFrom === null) openFrom = m;
    } else if (openFrom !== null) {
      spans.push({ from: openFrom, to: m });
      openFrom = null;
    }
  }
  if (openFrom !== null) {
    const isToday = nowIso !== null && dayKey(nowIso, ctx) === day;
    if (!isToday) spans.push({ from: openFrom, to: 1440 });
    else if (currentOn) spans.push({ from: openFrom, to: minutesOfDay(nowIso, ctx) });
  } else if (nowIso !== null && dayKey(nowIso, ctx) === day && currentOn && mine.length === 0) {
    spans.push({ from: 0, to: minutesOfDay(nowIso, ctx) });
  }
  return spans.filter((s) => s.to > s.from);
}

function eventIsOn(e: HistoryEntry): boolean | null {
  const first = e.detail.split(":");
  if (e.kind === "command") return first[0] === "on" ? true : first[0] === "off" ? false : null;
  // manual_detected: "<source>:<on|off>:<reason>[:temp]"; die Quelle eines Benutzers ist "user:<id>" (enthält einen Doppelpunkt)
  const state = first[0] === "user" ? first[2] : first[1];
  return state === "on" ? true : state === "off" ? false : null;
}

export type NoticeKind = "missing" | "offline" | "failed" | "manual" | "manual_automation" | "conflict" | "source";
export interface Notice {
  id: string;
  severity: "error" | "warn" | "info";
  kind: NoticeKind;
  groupId?: string;
  memberName?: string;
  entityId?: string;
  groupName?: string;
}

export function displayName(m: { decor_name: string; name?: string | null; entity_id: string }): string {
  return m.decor_name || m.name || m.entity_id;
}

/** Hinweise der Übersicht: Fehler vor Warnung vor Info. */
export function notices(state: DecorState): Notice[] {
  const out: Notice[] = [];
  for (const gid of state.group_order) {
    const g = state.groups[gid];
    if (!g) continue;
    for (const m of g.members) {
      const base = { groupId: g.id, groupName: g.name, memberName: displayName(m), entityId: m.entity_id };
      if (!m.exists) out.push({ ...base, id: `missing:${m.id}`, kind: "missing", severity: "error" });
      else if (m.execution === "failed") out.push({ ...base, id: `failed:${m.id}`, kind: "failed", severity: "warn" });
      else if (isOffline(m) && m.decision.target === true)
        out.push({ ...base, id: `offline:${m.id}`, kind: "offline", severity: "warn" });
      if (m.override && !m.override.source.startsWith("user:") && m.override.source !== "user" && m.decision.code === "manual")
        out.push({ ...base, id: `manual:${m.id}`, kind: m.override.source === "automation" ? "manual_automation" : "manual", severity: "info" });
    }
  }
  for (const c of state.conflicts)
    out.push({ id: `conflict:${c.member_id}`, kind: "conflict", severity: "error", entityId: c.entity_id, groupId: c.group_id });
  for (const p of state.problems)
    if (p.kind === "source")
      out.push({ id: `source:${p.entity_id}`, kind: "source", severity: "warn", entityId: p.entity_id });
  const rank = { error: 0, warn: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

/** „Auffällig“ (Filter): Ist ≠ Soll, Handbetrieb, Abwesenheit oder Störung. */
export function isNoteworthy(m: MemberView): boolean {
  const target = m.decision.target;
  const on = m.state === "on";
  if (!m.exists || m.execution === "failed" || isOffline(m)) return true;
  if (m.override || m.temporary) return true;
  if (m.decision.code === "away" || m.decision.code === "early_off_present") return true;
  return target !== null && target !== on;
}

/** Aktive Gruppen nach Anlass (Reihenfolge der ersten Nennung). */
export function byOccasion(state: DecorState): { occasion: string; groups: GroupView[] }[] {
  const order: string[] = [];
  const map = new Map<string, GroupView[]>();
  for (const gid of state.group_order) {
    const g = state.groups[gid];
    if (!g) continue;
    if (!map.has(g.occasion)) {
      map.set(g.occasion, []);
      order.push(g.occasion);
    }
    map.get(g.occasion)?.push(g);
  }
  return order.map((occasion) => ({ occasion, groups: map.get(occasion) ?? [] }));
}

/** Teil einer Gruppe: Hauptgruppe (`id` null) oder Untergruppe. */
export interface GroupPart {
  id: string | null;
  name: string;
  members: MemberView[];
}

/** Geräte nach Teilen: erst die ohne Untergruppe, dann je Untergruppe in der Reihenfolge der Einstellungen. Leere Teile entfallen. */
export function groupParts(g: GroupView): GroupPart[] {
  const known = new Set(g.config.subgroups.map((s) => s.id));
  return [
    { id: null, name: g.name, members: g.members.filter((m) => m.subgroup_id === null || !known.has(m.subgroup_id)) },
    ...g.config.subgroups.map((s) => ({ id: s.id, name: s.name, members: g.members.filter((m) => m.subgroup_id === s.id) })),
  ].filter((p) => p.members.length);
}

/** Steuert die Automatik diesen Teil gerade nicht (Gruppe angehalten oder Automatik der Untergruppe aus)? */
export function isHeld(g: GroupView, part: string | null): boolean {
  return g.automation.hold !== null || (part !== null && g.automation.subgroups[part] === false);
}

export interface TemporaryLine {
  state: boolean;
  until: string;
  memberIds: string[];
  /** Gilt für alle vorhandenen Geräte der Gruppe. */
  all: boolean;
  /** Gilt für genau diese Untergruppe (alle ihre vorhandenen Geräte, sonst keins). */
  part: string | null;
  /** Die Automatik steuert diese Geräte gerade nicht: Danach gilt wieder der Zustand davor, nicht der Plan. */
  held: boolean;
}

/** Gleicher Zustand und gleiches Ende (auf die Minute). */
const temporaryKey = (x: TemporaryView): string => `${x.state}:${Math.floor(Date.parse(x.until) / 60_000)}`;

/** Gilt für alle vorhandenen Geräte derselbe „Vorübergehend“-Befehl? */
export function sameTemporary(g: GroupView): boolean {
  const keys = new Set(g.members.filter((m) => m.exists).map((m) => m.temporary && temporaryKey(m.temporary)));
  return keys.size === 1 && !keys.has(null);
}

/** Laufende „Vorübergehend“-Befehle einer Gruppe, je Zustand, Endzeit (auf die Minute) und Steuerung eine Zeile. */
export function temporaryLines(g: GroupView): TemporaryLine[] {
  const lines = new Map<string, TemporaryLine>();
  const members = g.members.filter((m) => m.exists);
  for (const { id, subgroup_id: part, temporary: x } of members) {
    if (!x) continue;
    const held = isHeld(g, part);
    const key = `${temporaryKey(x)}:${held}`;
    const line = lines.get(key) ?? { state: x.state, until: x.until, memberIds: [], all: false, part: null, held };
    line.memberIds.push(id);
    line.all = line.memberIds.length === members.length;
    lines.set(key, line);
  }
  const parts = groupParts(g).filter((p) => p.id !== null);
  for (const line of lines.values()) {
    const same = (p: GroupPart): boolean => {
      const ids = p.members.filter((m) => m.exists).map((m) => m.id);
      return ids.length === line.memberIds.length && ids.every((id) => line.memberIds.includes(id));
    };
    line.part = line.all ? null : (parts.find(same)?.id ?? null);
  }
  return [...lines.values()].sort((a, b) => Date.parse(a.until) - Date.parse(b.until));
}

export function groupCounts(g: GroupView): { on: number; total: number; unreachable: number } {
  return {
    total: g.members.length,
    on: g.members.filter(isOn).length,
    unreachable: g.members.filter((m) => !m.exists || isOffline(m)).length,
  };
}

/**
 * Stand des Schalters einer Gruppe (`part` null) oder Untergruppe: was für die meisten ihrer Geräte gerade gelten soll.
 * Ein Gerät, das nicht reagiert oder einzeln von Hand geschaltet ist, kippt ihn nicht. Geräte ohne Automatik haben kein
 * Soll, für sie zählt, was sie gerade tun.
 * Bei Gleichstand scheiden nacheinander die Geräte aus, die am wenigsten über die Gruppe sagen (`rank` von hinten):
 * 3 ohne Automatik · 2 von Hand · 1 vorübergehend · 0 nach Plan. Steht es auch dann gleich, gilt „an“.
 */
export function scopeOn(g: GroupView, part: string | null): boolean {
  const votes = g.members.flatMap((m) => {
    if (!m.exists || (part !== null && m.subgroup_id !== part)) return [];
    const { target, code } = m.decision;
    if (target === null || isHeld(g, m.subgroup_id)) return isOffline(m) ? [] : [{ on: isOn(m), rank: 3 }];
    return [{ on: target, rank: code === "manual" ? 2 : code === "temporary" ? 1 : 0 }];
  });
  for (let max = 3; max >= 0; max--) {
    const lead = votes.reduce((n, v) => (v.rank > max ? n : n + (v.on ? 1 : -1)), 0);
    if (lead) return lead > 0;
  }
  return votes.length > 0;
}

/** Ist die Automatik der Gruppe aktiv? Eine zeitliche Pause (`paused_until` nach `now`) zählt als pausiert. */
export function isAutomationActive(
  automation: Pick<GroupView["automation"], "enabled" | "paused_until">,
  nowIso: string,
): boolean {
  if (!automation.enabled) return false;
  if (!automation.paused_until) return true;
  const until = Date.parse(automation.paused_until);
  const now = Date.parse(nowIso);
  return !(Number.isFinite(until) && Number.isFinite(now) && until > now);
}
