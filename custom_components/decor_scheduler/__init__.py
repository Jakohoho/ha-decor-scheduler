"""Decor Scheduler / Deko-Zeitplan: Deko-Steckdosen und -Lampen nach Zeitplan, Sonne und Anwesenheit."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError, UnsupportedStorageVersionError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType

from .const import CENTRAL_DEVICE, DOMAIN, SIGNAL_UPDATE
from .panel import async_register_panel, async_remove_panel, async_setup_panel_files
from .runtime import DecorRuntime, device_identifier
from .serialize import StoreDataError
from .services import async_setup_services
from .store import ConfigStore, HistoryStore, new_config_data
from .websocket_api import async_register_commands

_LOGGER = logging.getLogger(__name__)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = ["binary_sensor", "sensor", "switch"]

type DecorConfigEntry = ConfigEntry[DecorRuntime]

__all__ = [
    "CONFIG_SCHEMA",
    "PLATFORMS",
    "DecorConfigEntry",
    "async_remove_config_entry_device",
    "async_setup",
    "async_setup_entry",
]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Aktionen einmalig registrieren (nicht je Eintrag)."""
    async_setup_services(hass)
    async_register_commands(hass)
    await async_setup_panel_files(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: DecorConfigEntry) -> bool:
    """Stores laden und prüfen (nie durch leere ersetzen), Runtime und Plattformen starten."""
    config_store = ConfigStore(hass)
    history = HistoryStore(hass)
    try:
        raw = await config_store.async_load()
        await history.async_load()
    except UnsupportedStorageVersionError as err:
        raise ConfigEntryError(translation_domain=DOMAIN, translation_key="store_too_new") from err
    except StoreDataError as err:
        _LOGGER.error("Gespeicherte Daten sind ungültig: %s", err)
        raise ConfigEntryError(
            translation_domain=DOMAIN, translation_key="store_invalid", translation_placeholders={"error": str(err)}
        ) from err
    if raw is None:
        if entry.data.get("initialized"):
            # Datei fehlt oder war korrupt: nicht stillschweigend mit leerem Zustand weitermachen.
            raise ConfigEntryError(translation_domain=DOMAIN, translation_key="store_missing")
        raw = new_config_data()
        await config_store.async_save(raw)
        hass.config_entries.async_update_entry(entry, data={**entry.data, "initialized": True})
    runtime = DecorRuntime(hass, entry, config_store, history, raw)
    entry.runtime_data = runtime
    _remove_stale_devices(hass, entry, runtime)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await async_register_panel(hass)
    entry.async_on_unload(async_at_started(hass, runtime.async_start))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: DecorConfigEntry) -> bool:
    """Timer, Listener und Tasks entfernen; offenen Stand sichern."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        async_remove_panel(hass)
        runtime = entry.runtime_data
        runtime.async_stop()
        await runtime.history.async_flush()
        await runtime.config_store.async_save(runtime.collect())
        async_dispatcher_send(hass, SIGNAL_UPDATE)  # offene WS-Abos sehen den entladenen Eintrag und schließen sich
    return unloaded


def _known_devices(runtime: DecorRuntime) -> set[tuple[str, str]]:
    ids = {device_identifier(g) for g in (*runtime.engine.groups, *runtime.engine.archived)}
    return ids | {(DOMAIN, CENTRAL_DEVICE)}


def _remove_stale_devices(hass: HomeAssistant, entry: DecorConfigEntry, runtime: DecorRuntime) -> None:
    """Gruppengeräte ohne Gruppe (z. B. nach Wiederherstellen eines älteren Backups) entfernen (stale-devices)."""
    registry = dr.async_get(hass)
    known = _known_devices(runtime)
    for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
        if not device.identifiers & known:
            registry.async_update_device(device.id, remove_config_entry_id=entry.entry_id)


async def async_remove_config_entry_device(
    hass: HomeAssistant, entry: DecorConfigEntry, device: dr.DeviceEntry
) -> bool:
    """Löschen in der Oberfläche nur für Geräte ohne Gruppe; Zentralgerät und bestehende Gruppen bleiben."""
    return not device.identifiers & _known_devices(entry.runtime_data)


async def async_remove_entry(hass: HomeAssistant, entry: DecorConfigEntry) -> None:
    """Entfernen löscht Gruppen und Verlauf (Doku: vorher Backup)."""
    await ConfigStore(hass).async_remove()
    await HistoryStore(hass).async_remove()
