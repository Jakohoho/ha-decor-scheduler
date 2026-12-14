import { format, type Params } from "./icu";
import en from "./en.json";

export type Dict = Record<string, string>;
// Alle Sprachdateien neben dieser Datei (en, de, fr, …, zh-Hans, pt-BR); Schlüssel = Dateiname wie HA-Sprachcode
const FILES = import.meta.glob<{ default: Dict }>("./*.json", { eager: true });
export const DICTS: Record<string, Dict> = Object.fromEntries(
  Object.entries(FILES).map(([path, mod]) => [path.slice(2, -5), mod.default]),
);
const EN: Dict = en as Dict;
const BY_LOWER: Record<string, string> = Object.fromEntries(Object.keys(DICTS).map((k) => [k.toLowerCase(), k]));
export const PSEUDO = "pseudo";

const ACCENTS: Record<string, string> = {
  a: "á", e: "é", i: "í", o: "ó", u: "ú", y: "ý", A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú", c: "ç", n: "ñ",
};

/** Pseudo-Sprache: Akzente, Vokale verdoppelt (~ +35 % Länge), damit Überläufe früh sichtbar werden. */
export function pseudo(text: string): string {
  return text.replace(/[A-Za-zÄÖÜäöü]/g, (c) => {
    const accent = ACCENTS[c] ?? c;
    return /[aeiouAEIOUäöüÄÖÜ]/.test(c) ? accent + c.toLowerCase() : accent;
  });
}

export function resolveLanguage(code: string | undefined): string {
  if (!code) return "en";
  const lower = code.toLowerCase();
  if (lower === PSEUDO || lower === "xx") return PSEUDO;
  const exact = BY_LOWER[lower]; // zh-Hans, pt-BR …
  if (exact) return exact;
  if (lower.startsWith("zh")) return BY_LOWER["zh-hans"] ?? "en"; // zh-CN/zh → vereinfachtes Chinesisch
  const base = lower.split("-")[0] ?? "en";
  return BY_LOWER[base] ?? "en";
}

export type Translate = (key: string, params?: Params) => string;

export function makeTranslator(code: string | undefined): Translate {
  const lang = resolveLanguage(code);
  const dict = lang === PSEUDO ? EN : (DICTS[lang] ?? EN);
  // Datei „pt“ = Portugal: dortige Pluralregeln (0 → Plural), nicht die brasilianischen des Kurzcodes
  const plural = lang === PSEUDO ? "en" : lang === "pt" ? "pt-PT" : lang;
  const transform = lang === PSEUDO ? pseudo : undefined;
  return (key, params = {}) => {
    const src = dict[key] ?? EN[key];
    if (src === undefined) return key;
    return format(src, params, plural, transform);
  };
}
