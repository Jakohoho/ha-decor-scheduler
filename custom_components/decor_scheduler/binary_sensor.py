"""Binärsensoren: Probleme (Zentrale, 6) und „Im Zeitfenster“ je Gruppe (diagnostisch)."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import DecorConfigEntry
from .entity import DecorEntity, setup_platform
from .runtime import DecorRuntime

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DecorConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    def build(runtime: DecorRuntime, gid: str) -> Iterable[DecorEntity]:
        yield InWindowSensor(runtime, gid)

    setup_platform(entry, "binary_sensor", async_add_entities, [ProblemSensor(entry.runtime_data)], build)


class ProblemSensor(DecorEntity, BinarySensorEntity):
    """Gerät fehlt · offline bei Soll an · Befehl fehlgeschlagen · Anwesenheitsquelle nicht erreichbar."""

    _attr_device_class = BinarySensorDeviceClass.PROBLEM
    _unrecorded_attributes = frozenset({"problems"})

    def __init__(self, runtime: DecorRuntime) -> None:
        super().__init__(runtime, "problem")

    @property
    def is_on(self) -> bool:
        return bool(self.runtime.problems())

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"problems": [{"kind": k, "entity_id": e} for k, e in self.runtime.problems()]}


class InWindowSensor(DecorEntity, BinarySensorEntity):
    """Liegt die Gruppe gerade in einem Zeitfenster (diagnostisch, standardmäßig deaktiviert)."""

    _attr_device_class = BinarySensorDeviceClass.RUNNING
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "in_window", group_id)

    @property
    def is_on(self) -> bool:
        return self.runtime.in_window(self.group_id or "")
