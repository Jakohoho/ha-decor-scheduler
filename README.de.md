# Deko-Zeitplan (Decor Scheduler)

Schaltet Deko-Steckdosen und -Lampen nach Zeitplan, Sonne und Anwesenheit – eine Gruppe je Deko, mit eigenem Panel für
Administratoren in Home Assistant. Deko kommt und geht, die Einstellungen bleiben: Saison mit einem Tipp beenden, im
nächsten Jahr wieder starten, die Gruppen kennen ihre Zeiten noch.

- **Gruppen** mit Anlass, Geräten, Zeitfenstern (feste Uhrzeit oder Sonnenauf-/-untergang ± Minuten, Grenzen, Wochentage je
  Fenster), optionalem Saisonzeitraum und Schaltmuster (alle zugleich, nacheinander, zufällig).
- **Untergruppen** dürfen Fenster auslassen, früher enden als die Hauptgruppe und eine eigene Anwesenheitsregel haben.
  Ihre Regeln lassen sich vorübergehend ignorieren, die Automatik ihrer Geräte auch ganz abschalten.
- **Anwesenheit:** nur wenn jemand da ist, oder zu einer Uhrzeit früher aus, wenn jemand da ist. Quellen: Personen und
  Geräte-Tracker, Bewegungsmelder, Helfer. Fehlende Daten ändern nie den Plan – dann gilt der Zeitplan.
- **Nie erzwingen:** Schaltet jemand von Hand, bleibt es so bis zum nächsten Schaltpunkt des Geräts (Handbetrieb, höchstens 48 h).
- **Vorübergehend an/aus** je Gruppe oder Untergruppe mit Endzeit, direkt in der Übersicht; Pause mit Ende (Aktion),
  Hauptschalter, Archiv, Verlauf, Konfigurationshistorie mit Rückgängig.
- **Panel** (nur Administratoren): Übersicht nach Anlass mit Tagesplan, Schalter je Gruppe und schnellen
  Geräteschaltern, Gruppen, Suche und Diagnose („warum ist das an?“), Verlauf. Handy und PC, hell und dunkel, 11 Sprachen.
- **KI-/Automationszugang:** komplette Konfiguration und alle Befehle über die WebSocket-API,
  siehe [docs/automation-api.md](docs/automation-api.md).

## Voraussetzungen

**Lichtprofile:** Unter „Wann“ je Zeitfenster eine Lampe auswählen. Helligkeit und RGB-Farbe sind unabhängig optional. Ein Punkt setzt einen festen Wert, bis zu zwölf ergeben einen Verlauf mit minütlicher Aktualisierung. Ohne Profil gilt nur Ein/Aus.

Home Assistant 2026.12.1 oder neuer. Geräte: `switch.*` und `light.*`. HA-Gruppen solcher Entitäten werden
auf ihre Mitglieder aufgelöst.

## Installation

**HACS:** HACS → nach *Decor Scheduler* suchen → herunterladen → Home Assistant neu starten.

Falls die Suche nichts findet: HACS → ⋮ → Benutzerdefinierte Repositories →
`https://github.com/Jakohoho/ha-decor-scheduler` als *Integration* hinzufügen, dann weiter wie oben.

**Von Hand:** `custom_components/decor_scheduler` nach `config/custom_components/` kopieren und neu starten.

Danach: Einstellungen → Geräte & Dienste → Integration hinzufügen → *Decor Scheduler*. Es gibt keine Installationsparameter;
alles Weitere im Panel **Deko** in der Seitenleiste.

## Konfiguration, Entitäten, Aktionen

Siehe die englische [README.md](README.md) (Abschnitte *Configuration*, *Entities*, *Actions*) – Inhalte identisch.
Ziel für `switch_temporarily`, `clear_override` und `get_plan`: Schalter *Deko*. Für `pause`: Schalter *Automatik* der Gruppe. Bei Gerät, Bereich, Etage oder Label zählen nur passende Schalter.

„Zurück zur Automatik“ beendet auch vorübergehende Befehle. Gesteuerte Geräte folgen wieder dem Plan, sonst wird der Zustand vor dem Befehl wiederhergestellt.


## Fehlersuche

- Panel → Suche: Gerät antippen zeigt die Prüfkette (warum gerade an/aus) und die letzten 7 Tage.
- Panel → Verlauf, Filter *Nur Abweichungen und Probleme*: Handbetrieb, nicht erreichbare Geräte, fehlgeschlagene Befehle.
- Einstellungen → Geräte & Dienste → Decor Scheduler → ⋮ → Diagnose herunterladen (Benutzer-IDs und Personen geschwärzt).
- Reparaturen: Ein fehlendes Gerät lässt sich aus der Gruppe entfernen oder ersetzen; steckt unter einer Entity-ID ein
  anderes Gerät, fragt eine Reparatur, ob es übernommen werden soll.

## Entfernen

Einstellungen → Geräte & Dienste → Decor Scheduler → ⋮ → Löschen. **Das löscht alle Gruppen, Einstellungen und den
Verlauf** der Integration (die Geräte selbst bleiben unberührt). Vorher ein Backup anlegen, wenn sie später noch gebraucht
werden könnten. Danach in HACS entfernen (bzw. `custom_components/decor_scheduler` löschen) und neu starten.

## Lizenz

MIT – siehe [LICENSE](LICENSE).
