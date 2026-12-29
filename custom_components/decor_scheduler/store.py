"""Stores: Konfiguration + Laufzeitzustand und Verlauf (Spezifikation 10, 5.5).

Beide Stores sind versioniert. Fehlende, kaputte oder zu neue Daten werden nie durch leere ersetzt
(``ConfigEntryError`` in ``__init__``); die Prüfung läuft beim Laden **und** beim Schreiben.
"""

from __future__ import annotations

import secrets
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import (
    CONFIG_SAVE_DELAY,
    CONFIG_STORE_KEY,
    EVENTS_SAVE_DELAY,
    EVENTS_STORE_KEY,
    HISTORY_DAYS,
    HISTORY_PER_DEVICE,
    HISTORY_TOTAL,
    STORE_MINOR_VERSION,
    STORE_VERSION,
)
from .engine import LogEntry
from .serialize import CONFIG_DATA_SCHEMA, EVENTS_DATA_SCHEMA, StoreDataError, validate


def migrate_config(old_major: int, old_minor: int, data: dict[str, Any]) -> dict[str, Any]:
    """Reine Migrationsfunktion. Minor-Stände nur mit neuen optionalen Feldern (Schema-Defaults)."""
    if old_major != STORE_VERSION:
        raise StoreDataError(f"unsupported store version {old_major}.{old_minor}")
    return data


class _MigratingStore(Store[dict[str, Any]]):
    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        return migrate_config(old_major_version, old_minor_version, old_data)


def new_config_data() -> dict[str, Any]:
    """Frische Konfiguration (Erstinstallation)."""
    data: dict[str, Any] = validate(
        CONFIG_DATA_SCHEMA,
        {"salt": secrets.token_hex(16), "master_enabled": True, "groups": []},
        "config",
    )
    return data


class ConfigStore:
    """``decor_scheduler.config``: Konfiguration, Archiv, Laufzeitzustand, Salt."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store = _MigratingStore(
            hass, STORE_VERSION, CONFIG_STORE_KEY, atomic_writes=True, minor_version=STORE_MINOR_VERSION
        )

    async def async_load(self) -> dict[str, Any] | None:
        """Geladene, geprüfte Daten oder ``None`` (Datei fehlt)."""
        raw = await self._store.async_load()
        if raw is None:
            return None
        result: dict[str, Any] = validate(CONFIG_DATA_SCHEMA, raw, "config")
        return result

    async def async_save(self, data: dict[str, Any]) -> None:
        await self._store.async_save(validate(CONFIG_DATA_SCHEMA, data, "config"))

    def async_delay_save(self, data_func: Callable[[], dict[str, Any]], delay: float = CONFIG_SAVE_DELAY) -> None:
        self._store.async_delay_save(lambda: validate(CONFIG_DATA_SCHEMA, data_func(), "config"), delay)

    async def async_remove(self) -> None:
        await self._store.async_remove()


class HistoryStore:
    """``decor_scheduler.events``: Ringpuffer des Verlaufs, verzögert gespeichert (300 s)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(
            hass, STORE_VERSION, EVENTS_STORE_KEY, minor_version=STORE_MINOR_VERSION, serialize_in_event_loop=False
        )
        self.entries: list[list[Any]] = []  # [ts, group_id, member_id, kind, detail]
        self.days = HISTORY_DAYS
        self._save_by: datetime | None = None

    async def async_load(self) -> None:
        raw = await self._store.async_load()
        if raw is None:
            return
        self.entries = validate(EVENTS_DATA_SCHEMA, raw, "events")["entries"]

    def add(self, entries: list[LogEntry]) -> None:
        for e in entries:
            self.entries.append([e.time.timestamp(), e.group_id, e.member_id, e.kind, e.detail])

    def trim(self, now: datetime) -> None:
        cutoff = (now - timedelta(days=self.days)).timestamp()
        kept = [e for e in self.entries if e[0] >= cutoff]
        per_member: dict[tuple[str, str], int] = {}
        result: list[list[Any]] = []
        for e in reversed(kept):
            key = (e[1], e[2])
            per_member[key] = per_member.get(key, 0) + 1
            if per_member[key] <= HISTORY_PER_DEVICE:
                result.append(e)
        result.reverse()
        self.entries = result[-HISTORY_TOTAL:]

    def async_schedule_save(self, now: datetime) -> None:
        self.trim(now)
        snapshot = [list(e) for e in self.entries]  # unveränderliche Kopie für den Worker-Thread
        # Nur den Inhalt ersetzen, nicht bei jedem Ereignis erneut fünf Minuten warten.
        deadline = now + timedelta(seconds=EVENTS_SAVE_DELAY)
        if self._save_by is None or not now <= self._save_by <= deadline:
            self._save_by = deadline
        self._store.async_delay_save(lambda: {"entries": snapshot}, (self._save_by - now).total_seconds())

    async def async_flush(self) -> None:
        self._save_by = None
        await self._store.async_save({"entries": [list(e) for e in self.entries]})

    def gaps(self, now: datetime, days: int | None) -> list[dict[str, Any]]:
        """UTC-Epochsekunden; unbekannte Zeiten sind keine nachgewiesenen Auszeiten."""
        cutoff = (now - timedelta(days=days or self.days)).timestamp()
        result = []
        for end, _, _, event, detail in self.entries:
            if event == "history_gap" and end > cutoff:
                kind, _, start = detail.partition(":")
                result.append({"start": max(cutoff, float(start)), "end": end, "kind": kind})
        return result

    async def async_remove(self) -> None:
        await self._store.async_remove()
