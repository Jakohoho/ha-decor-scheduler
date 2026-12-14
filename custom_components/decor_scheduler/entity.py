"""Basisklassen der Entitäten: Service-Geräte, Dispatcher-Abo, kein Polling (Spezifikation 6)."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import TYPE_CHECKING

from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import Entity
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import CENTRAL_DEVICE, DOMAIN, NAME, SIGNAL_GROUPS_CHANGED, SIGNAL_UPDATE, VERSION
from .runtime import DecorRuntime, device_identifier

if TYPE_CHECKING:
    from . import DecorConfigEntry


class DecorEntity(Entity):
    """Gemeinsame Basis: Name über ``translation_key``, Zustand nur bei Engine-Ereignissen."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, runtime: DecorRuntime, key: str, group_id: str | None = None) -> None:
        self.runtime = runtime
        self.group_id = group_id
        self._attr_translation_key = key
        scope = group_id or "central"
        self._attr_unique_id = f"{scope}_{key}"

    @property
    def device_info(self) -> DeviceInfo:
        if self.group_id is None:
            return DeviceInfo(
                identifiers={(DOMAIN, CENTRAL_DEVICE)},
                entry_type=DeviceEntryType.SERVICE,
                translation_key="central",
                manufacturer=NAME,
                sw_version=VERSION,
                configuration_url="homeassistant://decor-scheduler",
            )
        group = self.runtime.engine.groups.get(self.group_id)
        return DeviceInfo(
            identifiers={device_identifier(self.group_id)},
            entry_type=DeviceEntryType.SERVICE,
            name=group.name if group else self.group_id,
            manufacturer=NAME,
            model=group.occasion.value if group else None,
            sw_version=VERSION,
            configuration_url=f"homeassistant://decor-scheduler/group/{self.group_id}",
        )

    @property
    def available(self) -> bool:
        return self.group_id is None or self.group_id in self.runtime.engine.groups

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATE, self._handle_update))

    @callback
    def _handle_update(self) -> None:
        self.async_write_ha_state()


def setup_platform(
    entry: DecorConfigEntry,
    platform: str,
    async_add_entities: AddConfigEntryEntitiesCallback,
    central: Iterable[DecorEntity],
    build_group: Callable[[DecorRuntime, str], Iterable[DecorEntity]],
) -> None:
    """Entitäten der Zentrale und aller aktiven Gruppen anlegen; später neue Gruppen/Untergruppen nachziehen."""
    runtime = entry.runtime_data
    created = runtime.entities_created.setdefault(platform, set())
    hass = runtime.hass

    @callback
    def add(group_ids: Iterable[str] | None = None) -> None:
        new: list[DecorEntity] = []
        for gid in list(runtime.engine.groups) if group_ids is None else group_ids:
            if gid not in runtime.engine.groups:
                continue
            for ent in build_group(runtime, gid):
                if ent.unique_id not in created:
                    created.add(ent.unique_id or "")
                    new.append(ent)
        if new:
            async_add_entities(new)

    async_add_entities(list(central))
    add()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_GROUPS_CHANGED, add))
