import { fmtTime, type FormatCtx } from "./format";
import type { Translate } from "./i18n";
import type { HistoryEntry } from "./types";

/** Arten, die das Backend schreibt (engine/runtime `_log`/`log_event`). Neue Arten hier und in den Übersetzungen ergänzen. */
export const KINDS = [
  "command", "offline", "waiting_stagger", "override_expired_offline", "temporary_dropped_offline", "override_ended",
  "override_dropped", "pause_ended", "temporary_ended", "skipped", "presence_changed", "unavailable", "back_online",
  "debounce", "external_ignored", "manual_detected", "failed", "not_reached", "config", "release", "member_conflict",
  "ha_start", "ha_stop", "history_gap",
] as const;
const KNOWN = new Set<string>(KINDS);

/** Gründe von Schaltbefehlen (`_ensure`/`_reconcile`/`_issue` im Backend). */
export const COMMAND_REASONS = [
  "plan", "reconcile", "back_online", "direct", "temporary", "retry", "release", "added", "pause_ended", "dawn",
  "temporary_ended", "temporary_restore", "early_off_time", "presence", "echo_correction", "clear_override",
  "automation_on", "season_end", "config_saved", "restored", "retry_dropped",
] as const;
const REASONS = new Set<string>(COMMAND_REASONS);

export const SKIP_CODES = [
  "missing", "temporary", "not_controlled", "manual", "window_excluded", "early_end", "schedule", "not_today", "away",
  "early_off_present", "on_schedule", "send_obsolete", "retry_obsolete",
] as const;
const SKIP_REASONS = new Set<string>(SKIP_CODES);

/** Gründe für das Ende von Handbetrieb (`override_until` + Engine). */
export const OVERRIDE_END = ["switch_point", "dawn", "max_48h", "early_off_time", "absence_began"] as const;
const OV_END = new Set<string>(OVERRIDE_END);

export const CONFIG_ACTIONS = [
  "group_create", "group_update", "group_delete", "group_duplicate", "group_archive", "group_restore", "member_add",
  "member_move", "member_remove", "member_reorder", "member_replace", "member_set", "names_reset", "season_end",
  "season_start", "settings", "config_apply", "restore", "entity_renamed",
] as const;
const ACTIONS = new Set<string>(CONFIG_ACTIONS);

const PRESENCE = new Set(["present", "absent", "unknown"]);

/** Darstellung im Verlauf: Warnfarbe nur für echte Störungen, von Hand Geschaltetes in der Farbe der Bedienung. */
const TROUBLE = new Set(["unavailable", "offline", "not_reached", "failed", "member_conflict", "history_gap"]);
export const historyTone = (kind: string): string => (TROUBLE.has(kind) ? "dev" : kind === "manual_detected" ? "hand" : "");

const reasonText = (t: Translate, code: string): string => t(REASONS.has(code) ? `hist.reason.${code}` : "hist.reason.other");
const stateOf = (v: string | undefined): string => (v === "on" || v === "off" ? v : "other");
const sourceOf = (v: string | undefined): string => (v === "user" || v?.startsWith("user:") ? "user" : v === "automation" ? "automation" : "other");

/** Verlaufseintrag als Klartext – nie interne Codes. Unbekannte Arten (neues Backend, altes Panel) zeigen nur die Art. */
export function historyText(e: HistoryEntry, t: Translate): string {
  const parts = e.detail.split(":");
  if (!KNOWN.has(e.kind)) return e.kind;
  switch (e.kind) {
    case "command":
      return t("hist.command", { state: parts[0] ?? "", reason: reasonText(t, parts[1] ?? "") });
    case "offline": {
      // "<on|off>:<grund>" oder nur "retry_dropped"
      const hasState = parts[0] === "on" || parts[0] === "off";
      return t("hist.offline", { state: hasState ? (parts[0] ?? "") : "other", reason: reasonText(t, (hasState ? parts[1] : parts[0]) ?? "") });
    }
    case "manual_detected": {
      // "<source>:<on|off>:<grund>" – die Quelle eines Benutzers ist "user:<id>"
      const user = parts[0] === "user";
      return t("hist.manual_detected", { source: user ? "user" : (parts[0] ?? ""), state: (user ? parts[2] : parts[1]) ?? "" });
    }
    case "presence_changed": {
      const [from, to] = e.detail.split("->");
      const p = (v: string | undefined): string => t(`hist.presence.${PRESENCE.has(v ?? "") ? v : "unknown"}`);
      return t("hist.presence_changed", { from: p(from), to: p(to) });
    }
    case "skipped": {
      // "<entscheidungscode>:<on|off|off~untergruppe>" oder "send_obsolete" / "retry_obsolete"
      const code = parts[0] ?? "";
      const what = (parts[1] ?? "").split("~")[0] ?? "";
      return t("hist.skipped", { reason: t(SKIP_REASONS.has(code) ? `hist.skip.${code}` : "hist.skip.other"), what });
    }
    case "config": {
      const action = (parts[0] ?? "").startsWith("restore") ? "restore" : (parts[0] ?? "");
      return t("hist.config", { action: t(ACTIONS.has(action) ? `hist.action.${action}` : "hist.action.other") });
    }
    case "debounce":
      return t("hist.debounce", { state: stateOf(parts[0]) });
    case "external_ignored":
      return t("hist.external_ignored", { source: sourceOf(e.detail) });
    case "failed":
      return t("hist.failed", { state: stateOf(parts[0]) });
    case "not_reached":
      return t("hist.not_reached", { reason: reasonText(t, parts[0] ?? "") });
    case "override_ended":
      return OV_END.has(parts[0] ?? "") ? t("hist.override_ended", { reason: t(`hist.ov.${parts[0]}`) }) : t("hist.override_ended_plain");
    case "history_gap":
      return t(parts[0] === "offline" ? "hist.history_gap_offline" : "hist.history_gap_unknown");
    default:
      // Arten ohne auswertbares Detail
      return t(`hist.${e.kind}`);
  }
}

/** Aktion eines Konfigurationsstands als Klartext (auch „baseline“ und „restore:<id>“). */
export function actionText(t: Translate, action: string): string {
  if (action === "baseline") return t("hist.action.baseline");
  const a = action.startsWith("restore") ? "restore" : action;
  return t(ACTIONS.has(a) ? `hist.action.${a}` : "hist.action.other");
}

/** Kurzfassung eines Konfigurationsstands: betroffene Gruppen (Namen) und Zahl der Änderungen – keine Pfade. */
export function configSummary(t: Translate, summary: string[] | string, groupName: (id: string) => string | undefined): string {
  const items = Array.isArray(summary) ? summary : summary ? [summary] : [];
  const ids = new Set<string>();
  let settings = false;
  for (const s of items) {
    const path = s.split(":").slice(1).join(":");
    const m = /^groups\.([^.]+)/.exec(path);
    if (m?.[1]) ids.add(m[1]);
    else if (path.startsWith("settings")) settings = true;
  }
  const names = [...ids].map((id) => groupName(id) ?? t("settings.group_removed"));
  if (settings) names.push(t("settings.title"));
  const parts = [...new Set(names)];
  return items.length ? `${parts.join(", ")} (${t("settings.changes", { n: items.length })})` : t("settings.no_changes");
}

export function historyTime(e: HistoryEntry, ctx: FormatCtx): string {
  return fmtTime(e.time, ctx);
}
