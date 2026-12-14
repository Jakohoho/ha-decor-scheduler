"""Sensoren je Gruppe: Status (Enum 5.4), Nächste Schaltung, Letzte Schaltung (diagnostisch)."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import DecorConfigEntry
from .entity import DecorEntity, setup_platform
from .planner import GroupStatus
from .runtime import DecorRuntime

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DecorConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    def build(runtime: DecorRuntime, gid: str) -> Iterable[DecorEntity]:
        yield StatusSensor(runtime, gid)
        yield NextSwitchSensor(runtime, gid)
        yield LastSwitchSensor(runtime, gid)

    setup_platform(entry, "sensor", async_add_entities, [], build)


class StatusSensor(DecorEntity, SensorEntity):
    """Gruppenstatus; die Geräteliste mit Deko-Namen liegt im Attribut (nicht aufgezeichnet)."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = [s.value for s in GroupStatus]
    _unrecorded_attributes = frozenset({"devices"})

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "status", group_id)

    @property
    def native_value(self) -> str | None:
        if self.group_id not in self.runtime.engine.groups:
            return None
        return self.runtime.group_status(self.group_id or "").value

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        group = self.runtime.engine.groups.get(self.group_id or "")
        if group is None:
            return {}
        return {
            "devices": [
                {"entity_id": m.entity_id, "decor_name": m.decor_name, "subgroup": m.subgroup_id}
                for m in sorted(group.members, key=lambda m: (m.order, m.id))
            ]
        }


class NextSwitchSensor(DecorEntity, SensorEntity):
    """Nächste Schaltung der Gruppe."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "next_switch", group_id)

    @property
    def native_value(self) -> datetime | None:
        return self.runtime.next_switch(self.group_id or "")


class LastSwitchSensor(DecorEntity, SensorEntity):
    """Letzte Schaltung (diagnostisch, standardmäßig deaktiviert)."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "last_switch", group_id)

    @property
    def native_value(self) -> datetime | None:
        return self.runtime.last_switch_of(self.group_id or "")
