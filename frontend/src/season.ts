/** Saisonzeitraum: konkretes Datum eines Datums-Werts (fest oder beweglich: 1. Advent, Ostersonntag ± Tage). */
import type { DateSpec } from "./types";

/** Ostersonntag (gregorianisch, Anonymer Algorithmus) als `YYYY-MM-DD`. */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(Date.UTC(year, month - 1, day));
}

/** 1. Advent: der Sonntag vom 27.11. bis 3.12. */
export function firstAdvent(year: number): string {
  const dec3 = Date.UTC(year, 11, 3);
  const dow = new Date(dec3).getUTCDay(); // 0 = Sonntag
  return iso(dec3 - dow * 86_400_000);
}

const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function resolveDate(spec: DateSpec, year: number): string {
  if (spec.type === "fixed") {
    const last = new Date(Date.UTC(year, spec.month, 0)).getUTCDate();
    return iso(Date.UTC(year, spec.month - 1, Math.min(spec.day, last)));
  }
  const base = spec.anchor === "advent_1" ? firstAdvent(year) : easterSunday(year);
  return iso(Date.parse(`${base}T00:00:00Z`) + spec.offset_days * 86_400_000);
}

/** Anzahl Tage eines Monats (Februar immer 28; der 29.02. ist kein wählbares Saisondatum). */
export function daysInMonth(month: number): number {
  return month === 2 ? 28 : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Monatswechsel für ein festes Saisondatum: begrenzt den Tag auf den Monatsletzten. */
export function withSeasonMonth(
  spec: Extract<DateSpec, { type: "fixed" }>,
  month: number,
): Extract<DateSpec, { type: "fixed" }> {
  return { ...spec, month, day: Math.min(spec.day, daysInMonth(month)) };
}

/** Nächstes Vorkommen (heute eingeschlossen) des Datums als `YYYY-MM-DD`. */
export function nextDate(spec: DateSpec, today: string): string {
  const year = Number(today.slice(0, 4));
  for (const y of [year - 1, year, year + 1]) {
    const d = resolveDate(spec, y);
    if (d >= today) return d;
  }
  return resolveDate(spec, year + 1);
}
