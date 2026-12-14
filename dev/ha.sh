#!/usr/bin/env bash
# Wegwerf-HA steuern: up | down | destroy | restart | logs | status
# destroy = Container weg + dev/config gelöscht (Schritt 7: vollständig rückbauen).
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-status}" in
  up)
    if [ ! -f config/configuration.yaml ]; then
      mkdir -p config
      cp config.template/configuration.yaml config/
    fi
    docker compose up -d
    for _ in $(seq 1 90); do
      if curl -fsS -o /dev/null http://127.0.0.1:8123/manifest.json 2>/dev/null; then echo "ha-dev bereit"; exit 0; fi
      sleep 2
    done
    echo "ha-dev nicht bereit nach 180 s" >&2; docker logs --tail 40 ha-dev >&2; exit 1
    ;;
  restart) docker restart ha-dev >/dev/null && "$0" wait ;;
  wait)
    for _ in $(seq 1 90); do
      curl -fsS -o /dev/null http://127.0.0.1:8123/manifest.json 2>/dev/null && { echo "ha-dev bereit"; exit 0; }
      sleep 2
    done
    exit 1
    ;;
  down) docker compose down ;;
  destroy)
    docker compose down -v --rmi local || true
    # config gehört teils root (vom Container angelegt) – mit demselben Image löschen
    docker run --rm -v "$PWD":/w --entrypoint sh homeassistant/home-assistant:2026.12.1 -c 'rm -rf /w/config /w/out'
    rm -f "$HOME/.openclaw/credentials/ha-dev.json"
    docker ps -a --format '{{.Names}}' | grep -qx ha-dev && { echo "ha-dev existiert noch" >&2; exit 1; }
    echo "ha-dev rückgebaut"
    ;;
  logs) docker logs --tail "${2:-80}" ha-dev ;;
  status) docker ps -a --filter name=ha-dev --format '{{.Names}} {{.Status}}' ;;
  *) echo "usage: $0 up|down|destroy|restart|wait|logs|status" >&2; exit 2 ;;
esac
