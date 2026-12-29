import type { Api } from "./api";
import type { FormatCtx } from "./format";
import type { Translate } from "./i18n";
import type { Route } from "./nav";
import type { DecorState, Hass } from "./types";

/** Alles, was die Ansichten vom Panel brauchen. Wird als Eigenschaft nach unten gereicht. */
export interface Ctx {
  t: Translate;
  fmt: FormatCtx;
  /** Heute als `YYYY-MM-DD` in der Zeitzone der Installation. */
  today: string;
  hass: Hass;
  api: Api;
  state: DecorState;
  narrow: boolean;
  userId: string;
  go(route: Route, opts?: { replace?: boolean }): void;
  openDevice(entityId: string, groupId?: string): void;
  toast(message: string, kind?: "info" | "error"): void;
  /** Aufruf mit Fehlerbehandlung (Toast); liefert `undefined` bei Fehler. */
  run<T>(promise: Promise<T>, ok?: string): Promise<T | undefined>;
  /** Hauptschalter-Blatt, Einstellungen, Rundgang. */
  openSheet(name: "master" | "settings" | "create" | "tour" | "notices"): void;
  /** Dialog „Saison beenden/starten“ für einen Anlass. */
  seasonDialog(kind: "end" | "start", occasion: string): void;
  /** Rückfrage vor einer Abgabe (entfernen, archivieren, löschen). Meldet, ob der Befehl erfolgreich war. */
  release(p: { kind: "archive" | "delete" | "remove-member"; groupId: string; memberId?: string; name: string; devicesOn: number }): Promise<boolean>;
  /** Tabs/Seiten, die ungespeicherte Änderungen haben, melden sich hier an. */
  dirty: {
    set(flag: boolean): void;
    /** Editor verschwindet mit ungespeichertem Entwurf (z. B. Zurück-Geste): Entwurf aufbewahren. */
    keep(entry: KeptDraft): void;
    /** Aufbewahrten Entwurf dieser Gruppe abholen (einmalig). */
    take(groupId: string): KeptDraft | null;
  };
}

export interface KeptDraft {
  groupId: string;
  draft: unknown;
  base: string;
  revision: number;
}
