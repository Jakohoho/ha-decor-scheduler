"""Echte Entitäten mit ``unique_id`` auf einer ladbaren Testintegration: Zustände schreibt HA selbst, nicht der Test."""

from __future__ import annotations

import asyncio
from typing import Any

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.components.device_tracker import ScannerEntity
from homeassistant.components.light import ColorMode, LightEntity
from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry, ConfigFlow
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity import Entity
from pytest_homeassistant.common import MockConfigEntry, MockModule, MockPlatform, mock_integration, mock_platform

MAKER = "maker"


class _Flow(ConfigFlow, domain=MAKER):
    """Ohne Config-Flow lädt HA den Eintrag nicht."""


class _Real(Entity):
    _attr_should_poll = False

    def __init__(self, house: House, uid: str) -> None:
        self.house, self.uid = house, uid
        self._attr_unique_id, self._attr_name = uid, house.names[uid]

    @property
    def value(self) -> str:
        return self.house.state[self.uid]

    @property
    def available(self) -> bool:
        return self.value != "unavailable"

    @property
    def is_on(self) -> bool | None:
        return None if self.value == "unknown" else self.value == "on"

    async def _switch(self, state: str) -> None:
        self.house.calls.append((self.uid, f"turn_{state}"))
        if self.uid not in self.house.ignore:
            self.house.state[self.uid] = state
            self.async_write_ha_state()

    async def async_turn_on(self, **_kwargs: Any) -> None:
        await self._switch("on")

    async def async_turn_off(self, **_kwargs: Any) -> None:
        await self._switch("off")


class _Switch(_Real, SwitchEntity):
    pass


class _Light(_Real, LightEntity):
    _attr_color_mode = ColorMode.ONOFF
    _attr_supported_color_modes = {ColorMode.ONOFF}


class _Sensor(_Real, BinarySensorEntity):
    pass


class _Tracker(_Real, ScannerEntity):
    entity_registry_enabled_default = True  # ohne bekanntes Netzwerkgerät sonst ab Werk deaktiviert

    @property
    def unique_id(self) -> str:
        return self.uid

    @property
    def is_connected(self) -> bool:
        return self.value == "home"


class _Readd:
    """Wie viele fremde Integrationen: HA entfernt die Entität beim Umbenennen und fügt sie danach neu hinzu."""

    house: House

    async def async_added_to_hass(self) -> None:
        await self.house.gate.wait()


_CLASSES: dict[str, type[_Real]] = {
    "switch": _Switch,
    "light": _Light,
    "binary_sensor": _Sensor,
    "device_tracker": _Tracker,
}


class House:
    """Testgeräte; ``state`` ist der wahre Gerätezustand, HA erfährt ihn erst beim nächsten Schreiben."""

    def __init__(self, hass: HomeAssistant, *, readd: bool = False) -> None:
        self.hass, self.readd = hass, readd
        self.domains: dict[str, str] = {}
        self.names: dict[str, str] = {}
        self.state: dict[str, str] = {}
        self.live: dict[str, _Real] = {}
        self.calls: list[tuple[str, str]] = []
        self.ignore: set[str] = set()
        self._adders: dict[str, Any] = {}
        self.gate = asyncio.Event()
        self.gate.set()
        self.entry = MockConfigEntry(domain=MAKER)
        self.entry.add_to_hass(hass)

        async def setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
            await hass.config_entries.async_forward_entry_setups(entry, list(_CLASSES))

        async def unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
            assert await hass.config_entries.async_unload_platforms(entry, list(_CLASSES))

        mock_integration(hass, MockModule(MAKER, async_setup_entry=setup_entry, async_unload_entry=unload_entry))
        mock_platform(hass, f"{MAKER}.config_flow", None)
        for domain in _CLASSES:
            mock_platform(hass, f"{MAKER}.{domain}", MockPlatform(async_setup_entry=self._platform(domain)))

    def _platform(self, domain: str) -> Any:
        async def setup(_hass: HomeAssistant, _entry: ConfigEntry, add: Any) -> None:
            self._adders[domain] = add
            self._create(domain, [uid for uid, d in self.domains.items() if d == domain])

        return setup

    def _create(self, domain: str, uids: list[str]) -> None:
        base = _CLASSES[domain]
        cls = type("Readd", (_Readd, base), {}) if self.readd else base
        entities = [cls(self, uid) for uid in uids]
        self.live.update({e.uid: e for e in entities})
        self._adders[domain](entities)

    def add(self, domain: str, uid: str, state: str, *, name: str = "") -> str:
        """Gerät bereitstellen; ``uid`` ist die ``unique_id``, ``name`` ergibt die Entity-ID."""
        self.domains[uid], self.state[uid], self.names[uid] = domain, state, name or uid
        return f"{domain}.{self.names[uid]}"

    async def pair(self, domain: str, uid: str, state: str, *, name: str = "") -> str:
        """Neues Gerät bei laufender Integration anlernen."""
        entity_id = self.add(domain, uid, state, name=name)
        self._create(domain, [uid])
        await self.idle()
        return entity_id

    async def delete(self, uid: str) -> None:
        """Gerät entfernen; sein Registry-Eintrag verschwindet mit."""
        domain = self.domains.pop(uid)
        registry = er.async_get(self.hass)
        registry.async_remove(str(registry.async_get_entity_id(domain, MAKER, uid)))
        await self.idle()

    async def load(self) -> None:
        assert await self.hass.config_entries.async_setup(self.entry.entry_id)
        await self.idle()

    async def unload(self) -> None:
        assert await self.hass.config_entries.async_unload(self.entry.entry_id)
        await self.idle()

    async def reload(self) -> None:
        await self.unload()
        await self.load()

    async def idle(self) -> None:
        if self.gate.is_set():
            await self.hass.async_block_till_done(wait_background_tasks=True)
        else:  # das zurückgehaltene Hinzufügen würde nie fertig
            for _ in range(50):
                await asyncio.sleep(0)

    async def set(self, uid: str, state: str) -> None:
        """Gerät meldet selbst einen neuen Zustand (ohne Context, wie am Gerät geschaltet)."""
        self.state[uid] = state
        self.live[uid].async_write_ha_state()
        await self.idle()

    def rename(self, old: str, new: str) -> None:
        er.async_get(self.hass).async_update_entity(old, new_entity_id=new)

    def sent(self, uid: str) -> list[str]:
        return [service for u, service in self.calls if u == uid]


def registry_order(hass: HomeAssistant, listener: Any, *, first: bool) -> None:
    """Unseren Registry-Listener vor oder hinter die Listener der Entitäten stellen."""
    jobs = hass.bus._listeners[er.EVENT_ENTITY_REGISTRY_UPDATED]
    assert any(job.target == listener for job, _ in jobs)
    jobs.sort(key=lambda item: (item[0].target == listener) is not first)
