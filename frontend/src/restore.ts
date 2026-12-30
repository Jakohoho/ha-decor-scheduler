/** Wiederherstellen aus dem Archiv (Spezifikation 4.11): Vorprüfung auswerten und Ablauf planen – rein und testbar. */
import { isOn } from "./overview";
import type { ArchivedView, ConfigRestoreReport, GroupView } from "./types";

export interface RestoreConflict {
  entity_id: string;
  member_id: string;
  group_id: string;
  group_name: string;
  other_entity_id: string;
}

export interface RestoreCheck {
  blocked: boolean;
  conflicts: RestoreConflict[];
  missing: string[];
  would_switch: { entity_id: string; state: string; member_id?: string }[];
}

/** Was mit einem fehlenden Gerät nach dem Wiederherstellen geschieht. */
export type MissingAction = { kind: "keep" } | { kind: "remove" } | { kind: "replace"; entity_id: string; name: string };

/** Eindeutiger Schlüssel eines Konflikts (ein Archiv-Gerät kann mit mehreren Gruppen kollidieren). */
export const conflictKey = (c: RestoreConflict): string => `${c.member_id}|${c.group_id}|${c.other_entity_id}`;

export function normalizeCheck(raw: unknown): RestoreCheck {
  const r = (raw ?? {}) as Partial<RestoreCheck>;
  return {
    blocked: !!r.blocked,
    conflicts: Array.isArray(r.conflicts) ? r.conflicts : [],
    missing: Array.isArray(r.missing) ? r.missing : [],
    would_switch: Array.isArray(r.would_switch) ? r.would_switch : [],
  };
}

export interface RestoreStep {
  kind: "restore" | "replace_here";
  group_id: string;
  member_id?: string;
  entity_id?: string;
  /** restore: Archiv-Mitglieder, deren Gerät aus anderen Gruppen hierher wandert (Backend, atomar, kein Zwischen-Aus). */
  move?: string[];
  /** restore: Archiv-Mitglieder, die zurückbleiben (fehlende Geräte „entfernen“). */
  drop?: string[];
}

export interface RestorePlan {
  /** Konflikte ohne Lösung – solange es welche gibt, bleibt Wiederherstellen gesperrt. */
  open: RestoreConflict[];
  steps: RestoreStep[];
}

/**
 * Ablauf: **ein** Wiederherstellen-Befehl, der die als „hierher verschieben“ markierten Geräte übernimmt (`move`) und
 * zu entfernende fehlende Geräte zurücklässt (`drop`) – das Backend prüft den Endzustand vorher, bei Konflikt ändert
 * sich nichts. Ersetzen fehlender Geräte folgt danach in der dann aktiven Gruppe.
 */
export function restorePlan(
  archived: ArchivedView,
  check: RestoreCheck,
  moves: ReadonlySet<string>,
  missing: Readonly<Record<string, MissingAction>>,
  groups: Readonly<Record<string, GroupView>>,
): RestorePlan {
  void groups;
  const open: RestoreConflict[] = [];
  const move = new Set<string>();
  for (const c of check.conflicts) {
    if (moves.has(conflictKey(c))) move.add(c.member_id);
    else open.push(c);
  }
  const drop: string[] = [];
  const after: RestoreStep[] = [];
  for (const entity of check.missing) {
    const member = archived.members.find((m) => m.entity_id === entity);
    const action = member ? missing[member.id] : undefined;
    if (!member || !action || action.kind === "keep") continue;
    if (action.kind === "remove") drop.push(member.id);
    else after.push({ kind: "replace_here", group_id: archived.id, member_id: member.id, entity_id: action.entity_id });
  }
  const restore: RestoreStep = { kind: "restore", group_id: archived.id };
  if (move.size) restore.move = [...move];
  if (drop.length) restore.drop = drop;
  return { open, steps: [restore, ...after] };
}

/** Mitglied der anderen (aktiven) Gruppe, das den Konflikt auslöst – für „dort entfernen“. */
export function otherMember(c: RestoreConflict, groups: Readonly<Record<string, GroupView>>): { id: string; name: string; on: boolean } | null {
  const m = groups[c.group_id]?.members.find((x) => x.entity_id === c.other_entity_id);
  if (!m) return null;
  return { id: m.id, name: m.decor_name || m.name || m.entity_id, on: isOn(m) };
}

/** Trockenlauf von `config/restore` robust normalisieren. */
export function normalizeConfigRestore(raw: unknown): ConfigRestoreReport {
  const r = (raw ?? {}) as Partial<ConfigRestoreReport>;
  const errors = Array.isArray(r.errors) ? r.errors : [];
  return {
    valid: r.valid === undefined ? errors.length === 0 : Boolean(r.valid),
    errors,
    warnings: Array.isArray(r.warnings) ? r.warnings : [],
    revision: typeof r.revision === "number" ? r.revision : null,
    affected: Array.isArray(r.affected) ? r.affected : [],
    removed_groups: Array.isArray(r.removed_groups) ? r.removed_groups : [],
    skipped: Array.isArray(r.skipped) ? r.skipped : [],
  };
}
