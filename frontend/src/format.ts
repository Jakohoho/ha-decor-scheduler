/** Datum/Uhrzeit/Dauer nach HA-Profil (Intl), rein und testbar. */

export interface FormatCtx {
  lang: string;
  tz?: string;
  hour12?: boolean;
}

const cache = new Map<string, Intl.DateTimeFormat>();

function dtf(ctx: FormatCtx, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([ctx.lang, ctx.tz, opts]);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(ctx.lang === "pseudo" ? "en" : ctx.lang, { timeZone: ctx.tz, ...opts });
    cache.set(key, f);
  }
  return f;
}

export function fmtTime(value: string | Date, ctx: FormatCtx): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return dtf(ctx, { hour: "2-digit", minute: "2-digit", hour12: ctx.hour12 ?? false }).format(d);
}

/** Datum als untrennbare Einheit: kein Umbruch in „vr 11-12“, „pt., 11.12“ oder „ven. 11/12“. */
export function unbreakable(text: string): string {
  return text.replace(/ /g, "\u00a0").replace(/-/g, "\u2011").replace(/\//g, "/\u2060");
}

export function fmtDate(value: string | Date, ctx: FormatCtx): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return unbreakable(dtf(ctx, { weekday: "short", day: "2-digit", month: "2-digit" }).format(d));
}

export function fmtDateLong(value: string | Date, ctx: FormatCtx): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return unbreakable(dtf(ctx, { weekday: "short", day: "numeric", month: "numeric" }).format(d));
}

/** `YYYY-MM-DD` des Instants in der Zeitzone der Installation. */
export function dayKey(value: string | Date, ctx: FormatCtx): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const parts = dtf({ ...ctx, lang: "en-CA" }, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + delta));
  return date.toISOString().slice(0, 10);
}

/** Minuten seit Mitternacht (Ortszeit der Installation) für den Zeitpunkt `value`. */
export function minutesOfDay(value: string | Date, ctx: FormatCtx): number {
  const parts = dtf({ ...ctx, lang: "en-GB" }, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(
    typeof value === "string" ? new Date(value) : value,
  );
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/** „2 h 10 min“ ab 60 min, sonst „45 min“. */
export function fmtDuration(totalMinutes: number): { h: number; m: number } {
  const rounded = Math.max(0, Math.round(totalMinutes));
  return { h: Math.floor(rounded / 60), m: rounded % 60 };
}

/** Zeit mit Datum, falls nicht am `today` (Spezifikation: Datum nur, wenn nicht heute). */
export function fmtWhen(value: string, today: string, ctx: FormatCtx): { time: string; date: string | null } {
  const key = dayKey(value, ctx);
  return { time: fmtTime(value, ctx), date: key === today ? null : fmtDate(value, ctx) };
}

/** Sonnenzeiten-Offset als „−30 min“ / „+30 min“ (echtes Minuszeichen, Zahl und Einheit untrennbar). */
export function fmtOffset(minutes: number): string {
  const sign = minutes < 0 ? "−" : "+";
  return `${sign}${Math.abs(minutes)}\u00a0min`;
}
