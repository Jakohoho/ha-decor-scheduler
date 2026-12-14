import type { Translate } from "./i18n";

/** Prüf- und Fehlercodes des Backends als Klartext; unbekannte Codes nie roh anzeigen. */
export function checkText(t: Translate, code: string): string {
  const key = `check.${code}`;
  const text = t(key);
  return text === key ? t("check.other") : text;
}

export function windowSkipText(t: Translate, code: string): string {
  const key = `winskip.${code}`;
  const text = t(key);
  return text === key ? t("winskip.other") : text;
}
