# Wegwerf-HA `ha-dev` (Spezifikation Schritt 5)

Echte Home Assistant 2026.12.1 in Docker, nur mit Testgeräten. Keine Zugangsdaten der Häuser, keine Heimnetz-Geräte,
keine Discovery (bewusst ohne `default_config`), kein MQTT. Zum Testen und für die Abnahme; danach vollständig löschen.

| Befehl | Wirkung |
|---|---|
| `dev/ha.sh up` | Container starten (legt `dev/config` aus `config.template` an) |
| `~/.venvs/ha-dev/bin/python -I dev/bootstrap.py` | Onboarding, Integration, Gruppen beider Häuser; Zugang in `~/.openclaw/credentials/ha-dev.json` |
| `~/.venvs/ha-dev/bin/python -I dev/live_scenarios.py` | Live-Szenarien mit echter Uhr (≈ 10 min, stoppt den Container einmal) → `dev/out/live-report.json` |
| `node frontend/e2e/ha-live.mjs` | Panel-E2E in echter HA (Pixel 7, iPhone 14 Pro, Desktop; hell/dunkel) → `dev/out/panel/` |
| `dev/ha.sh destroy` | Container, Image-Verweise und `dev/config` löschen; prüft, dass nichts weiterläuft |

Testgeräte (`dev/custom_components/decor_testdevices`): Aktion `decor_testdevices.set_behavior` mit
`echo_delay_s`, `intermediate`, `available`, `drop_context`, `fail`; `decor_testdevices.press` = Schalten am Gerät;
`decor_testdevices.reset`.

Hinweise
- Sonnenzeiten rechnet HA mit der Ortshöhe (`elevation: 300`), wie die heutigen Automationen; die Planer-Tests nutzen Höhe 0.
- Der Zugang zur Testinstanz liegt außerhalb von Repo und Workspace; `destroy` macht ihn wertlos.
