import type { Translate } from "./i18n";

function lookup(t: Translate, prefix: string, code: string): string | null {
  const key = `${prefix}.${code}`;
  const text = t(key);
  return text === key ? null : text;
}

/** Prüf- und Fehlercodes des Backends als Klartext; unbekannte Codes nie roh anzeigen. */
export function checkText(t: Translate, code: string): string {
  const direct = lookup(t, "check", code);
  if (direct !== null) return direct;
  const sep = code.indexOf(":");
  if (sep > 0) {
    // Zusammengesetzte Codes: "start:<fehler>"/"end:<fehler>" (Saison) oder "<fehler>:<id|jahr>"
    const head = code.slice(0, sep);
    const tail = code.slice(sep + 1);
    const part = head === "start" || head === "end" ? tail : head;
    const resolved = lookup(t, "check", part);
    if (resolved !== null) return resolved;
  }
  return t("check.other");
}

export function windowSkipText(t: Translate, code: string): string {
  return lookup(t, "winskip", code) ?? t("winskip.other");
}
