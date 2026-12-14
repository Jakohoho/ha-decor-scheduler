/** „Vorübergehend“ und „Pause“ mit Ablauf (Spezifikation 4.7, 4.9): Auswahl → API-Parameter, rein und testbar. */

/** Gängige Dauern in Minuten für „Vorübergehend für X min“. */
export const DURATION_PRESETS_MIN = [5, 15, 30, 60, 120, 180, 360] as const;
/** Pause: Tage. */
export const PAUSE_DAYS = [1, 3, 7] as const;
/** Backend-Grenzen (websocket_api.py): Vorübergehend höchstens 14 Tage, Pause höchstens 366 Tage. */
export const TEMPORARY_MAX_MIN = 14 * 24 * 60;
export const PAUSE_MAX_MIN = 366 * 24 * 60;

export type TimedChoice =
  | { kind: "for"; minutes: number }
  | { kind: "until"; date: string; time: string }
  | { kind: "dawn" }
  | { kind: "days"; days: number };

export interface TimedParams {
  duration_s?: number;
  until?: string;
  until_dawn?: boolean;
}

export type TimedProblem = "until_missing" | "until_in_past" | "too_far" | "duration_invalid";

function partsIn(utcMs: number, tz: string): number[] {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return [get("year"), get("month"), get("day"), get("hour"), get("minute"), get("second")];
}

/** Abstand der Zeitzone `tz` zu UTC am Zeitpunkt `utcMs` (ms). */
export function tzOffsetMs(utcMs: number, tz: string): number {
  const [y, mo, d, h, mi, s] = partsIn(utcMs, tz) as [number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h, mi, s) - Math.floor(utcMs / 1000) * 1000;
}

/** Ortszeit („YYYY-MM-DD“, „HH:MM“) in der Zeitzone der Installation → absoluter Zeitpunkt (ISO, UTC). */
export function zonedToIso(date: string, time: string, tz?: string): string {
  const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  if (!tz) return new Date(y, mo - 1, d, h, mi).toISOString();
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall - tzOffsetMs(wall, tz);
  guess = wall - tzOffsetMs(guess, tz);
  return new Date(guess).toISOString();
}

/** Ortsdatum und -zeit eines Zeitpunkts in `tz`. */
export function isoToZoned(iso: string | number, tz?: string): { date: string; time: string } {
  const ms = typeof iso === "number" ? iso : Date.parse(iso);
  const pad = (n: number): string => String(n).padStart(2, "0");
  if (!tz) {
    const d = new Date(ms);
    return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  }
  const [y, mo, d, h, mi] = partsIn(ms, tz) as [number, number, number, number, number];
  return { date: `${y}-${pad(mo)}-${pad(d)}`, time: `${pad(h)}:${pad(mi)}` };
}

/** Vorschlag für „bis Uhrzeit“: drei Stunden ab jetzt, auf die volle Stunde gerundet. */
export function defaultUntil(nowIso: string, tz?: string): { date: string; time: string } {
  const ms = Date.parse(nowIso) + 3 * 3600_000;
  const z = isoToZoned(ms, tz);
  return { date: z.date, time: `${z.time.slice(0, 2)}:00` };
}

/** Ende der Auswahl als ISO-Zeitpunkt (Tagesanbruch: unbekannt → null). */
export function timedEnd(choice: TimedChoice, nowIso: string, tz?: string): string | null {
  const now = Date.parse(nowIso);
  switch (choice.kind) {
    case "for":
      return new Date(now + choice.minutes * 60_000).toISOString();
    case "days":
      return new Date(now + choice.days * 86_400_000).toISOString();
    case "until":
      return choice.date && choice.time ? zonedToIso(choice.date, choice.time, tz) : null;
    default:
      return null;
  }
}

/** Prüft die Auswahl vor dem Senden (gleiche Regeln wie das Backend). */
export function timedProblem(choice: TimedChoice, nowIso: string, tz: string | undefined, maxMinutes: number): TimedProblem | null {
  if (choice.kind === "for") {
    if (!Number.isFinite(choice.minutes) || choice.minutes < 1) return "duration_invalid";
    return choice.minutes > maxMinutes ? "too_far" : null;
  }
  if (choice.kind === "days") return choice.days * 1440 > maxMinutes ? "too_far" : null;
  if (choice.kind === "until") {
    if (!choice.date || !choice.time) return "until_missing";
    const end = Date.parse(zonedToIso(choice.date, choice.time, tz));
    const now = Date.parse(nowIso);
    if (end <= now) return "until_in_past";
    return (end - now) / 60_000 > maxMinutes ? "too_far" : null;
  }
  return null;
}

/** Auswahl → Parameter für `command/temporary` bzw. `command/pause`. */
export function timedParams(choice: TimedChoice, tz?: string): TimedParams {
  switch (choice.kind) {
    case "for":
      return { duration_s: Math.round(choice.minutes * 60) };
    case "days":
      return { duration_s: choice.days * 86_400 };
    case "until":
      return { until: zonedToIso(choice.date, choice.time, tz) };
    default:
      return { until_dawn: true };
  }
}

/** „45 min“, „2 h“, „1 h 30 min“, „36 h“ (Einheiten sprachneutral). */
export function fmtMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  const h = Math.floor(m / 60);
  const r = m % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h}\u00a0h`);
  if (r || !parts.length) parts.push(`${r}\u00a0min`);
  return parts.join(" ");
}
