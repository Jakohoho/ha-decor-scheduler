/** Statuszeilen und Gründe aus Entscheidungscodes (Spezifikation 5.2/5.4). Texte kommen aus den Übersetzungen. */
import { fmtDate, fmtWhen, type FormatCtx } from "./format";
import type { Translate } from "./i18n";
import { isOffline } from "./overview";
import type { Decision, GroupStatus, MemberView } from "./types";

export type Tone = "on" | "off" | "warn" | "error" | "muted";

export interface LineCtx {
  t: Translate;
  fmt: FormatCtx;
  /** Kalendertag „heute“ (YYYY-MM-DD) in der Zeitzone der Installation. */
  today: string;
}

/** `user:<id>` → `user`; sonst `automation` oder `device`. */
export function sourceKind(source: string): string {
  return source.startsWith("user:") ? "user" : source;
}

export function extraOf(dec: Decision): Record<string, string> {
  return Array.isArray(dec.extra) ? Object.fromEntries(dec.extra) : { ...dec.extra };
}

function when(value: string | null, c: LineCtx, withDate = false): string {
  if (!value) return "";
  const w = fmtWhen(value, c.today, c.fmt);
  const date = w.date ?? (withDate ? fmtDate(value, c.fmt) : null);
  return date ? `${date}\u00a0${w.time}` : w.time;
}

export function decisionTone(dec: Decision, member?: MemberView): Tone {
  if (member?.execution === "failed" || dec.code === "missing") return "error";
  if (dec.target === null) return "muted";
  if (dec.code === "manual" || dec.code === "temporary") return "warn";
  return dec.target ? "on" : "off";
}

/** Eine Klartextzeile: „An – Zeitfenster bis 01:00“, „Aus – niemand da“, … Der Grund bleibt immer stehen. */
export function decisionLine(dec: Decision, c: LineCtx, member?: MemberView): string {
  const line = decisionCore(dec, c, member);
  // 4.6: fehlende Anwesenheitsdaten → reiner Zeitplan, mit Hinweis
  return dec.notes?.includes("presence_unclear") ? `${line} · ${c.t("reason.presence_unclear")}` : line;
}

function decisionCore(dec: Decision, c: LineCtx, member?: MemberView): string {
  const x = extraOf(dec);
  const until = when(dec.until, c);
  const state = dec.target === null ? "none" : dec.target ? "on" : "off";
  switch (dec.code) {
    case "missing":
      return c.t("reason.missing", { entity: member?.entity_id ?? "" });
    case "temporary":
      return c.t("reason.temporary", { state, until: when(dec.until, c, true) }); // 4.7: immer mit Datum
    case "not_controlled": {
      const why = x.reason || "paused";
      const known = ["master_off", "paused", "paused_until", "subgroup_paused", "off_season"];
      return c.t(`reason.not_controlled.${known.includes(why) ? why : "paused"}`, { until });
    }
    case "manual": {
      const o = member?.override;
      return c.t("reason.manual", {
        state,
        source: sourceKind(x.source || o?.source || "device"),
        since: when(o?.since ?? x.since ?? null, c), // Suche/Explain liefern den Beginn in extra.since
        until,
      });
    }
    case "window_excluded":
      return c.t("reason.window_excluded");
    case "early_end":
      return c.t("reason.early_end", { until });
    case "schedule":
      return c.t("reason.schedule");
    case "not_today":
      return c.t("reason.not_today");
    case "away":
      return c.t("reason.away", { until });
    case "early_off_present":
      return c.t("reason.early_off_present", { until });
    case "on_schedule":
      return c.t("reason.on_schedule", { until });
    default:
      return c.t("reason.unknown", { code: dec.code });
  }
}

/** Zusatz zum Ausführungszustand („nicht erreichbar“, „fehlgeschlagen“, „wartet“). */
export function executionNote(member: MemberView, t: Translate): string | null {
  if (!member.exists) return null;
  if (isOffline(member)) return t("exec.unavailable");
  if (member.execution === "failed") return t("exec.failed");
  if (member.execution === "pending") return t("exec.pending");
  return null;
}

/** Von Hand, früher aus oder niemand da ist normaler Betrieb. Warnfarbe bleibt echten Störungen vorbehalten. */
export const STATUS_TONE: Record<GroupStatus, Tone> = {
  problem: "error",
  paused: "muted",
  off_season: "muted",
  temporary: "on",
  away: "on",
  early_off: "on",
  manual_on: "on",
  manual_off: "on",
  partly_manual: "on",
  switching: "on",
  on_schedule: "on",
  off_schedule: "off",
  not_today: "muted",
  no_devices: "muted",
};
