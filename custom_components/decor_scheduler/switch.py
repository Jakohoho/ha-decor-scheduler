"""Schalter: Hauptschalter, je Gruppe Automatik und Deko (4.7), je Untergruppe Automatik."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any, cast

from homeassistant.components.switch import SwitchDeviceClass, SwitchEntity
from homeassistant.core import HomeAssistant, ServiceResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util
from homeassistant.util.json import JsonValueType

from . import DecorConfigEntry
from .const import DOMAIN
from .entity import DecorEntity, setup_platform
from .runtime import DecorRuntime

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DecorConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    def build(runtime: DecorRuntime, gid: str) -> Iterable[DecorEntity]:
        group = runtime.engine.groups[gid]
        yield GroupAutomationSwitch(runtime, gid)
        yield DekoSwitch(runtime, gid)
        for sub in group.subgroups:
            yield SubgroupAutomationSwitch(runtime, gid, sub.id)

    setup_platform(entry, "switch", async_add_entities, [MasterSwitch(entry.runtime_data)], build)


class DecorSwitch(DecorEntity, SwitchEntity):
    """Basis der Schalter; die Aktionen (``decor_scheduler.*``) sind je Schalterart belegt."""

    def _wrong_target(self) -> ServiceValidationError:
        return ServiceValidationError(translation_domain=DOMAIN, translation_key="wrong_target")

    async def async_switch_temporarily(
        self, state: bool, duration: timedelta | None = None, until: datetime | None = None
    ) -> None:
        raise self._wrong_target()

    async def async_pause(self, duration: timedelta | None = None, until: datetime | None = None) -> None:
        raise self._wrong_target()

    async def async_clear_override(self) -> None:
        raise self._wrong_target()

    async def async_get_plan(self, **kwargs: Any) -> ServiceResponse:
        raise self._wrong_target()


class MasterSwitch(DecorSwitch):
    """Hauptschalter: sperrt alle Automatiken (4.9)."""

    _attr_device_class = SwitchDeviceClass.SWITCH

    def __init__(self, runtime: DecorRuntime) -> None:
        super().__init__(runtime, "master")

    @property
    def is_on(self) -> bool:
        return self.runtime.engine.master

    async def async_turn_on(self, **kwargs: Any) -> None:
        self.runtime.master_switch(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self.runtime.master_switch(False)


class GroupAutomationSwitch(DecorSwitch):
    """Automatik der Gruppe: aus = pausiert; Pause mit Ablauf zeigt „aus“ mit Ablaufzeit."""

    _attr_device_class = SwitchDeviceClass.SWITCH

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "automation", group_id)

    @property
    def is_on(self) -> bool:
        group = self.runtime.engine.groups.get(self.group_id or "")
        if group is None:
            return False
        paused = group.paused_until is not None and group.paused_until > dt_util.utcnow()
        return group.automation_enabled and not paused

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        group = self.runtime.engine.groups.get(self.group_id or "")
        until = group.paused_until if group else None
        return {"paused_until": until.isoformat() if until and until > dt_util.utcnow() else None}

    async def async_turn_on(self, **kwargs: Any) -> None:
        self.runtime.automation_switch(self.group_id or "", True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self.runtime.automation_switch(self.group_id or "", False)

    async def async_pause(self, duration: timedelta | None = None, until: datetime | None = None) -> None:
        self.runtime.pause(self.group_id or "", duration=duration, until=until)


class SubgroupAutomationSwitch(DecorSwitch):
    """Automatik einer Untergruppe (wirkt nur, wenn die Gruppe selbst gesteuert wird)."""

    _attr_device_class = SwitchDeviceClass.SWITCH

    def __init__(self, runtime: DecorRuntime, group_id: str, subgroup_id: str) -> None:
        super().__init__(runtime, "subgroup_automation", group_id)
        self.subgroup_id = subgroup_id
        self._attr_translation_placeholders = self._placeholders()
        self._attr_unique_id = f"{group_id}_{subgroup_id}_subgroup_automation"

    def _placeholders(self) -> dict[str, str]:
        group = self.runtime.engine.groups.get(self.group_id or "")
        sub = group.subgroup(self.subgroup_id) if group else None
        return {"subgroup": (sub.name or self.subgroup_id) if sub else self.subgroup_id}

    @callback
    def _handle_update(self) -> None:
        placeholders = self._placeholders()
        if placeholders != self._attr_translation_placeholders:
            self._attr_translation_placeholders = placeholders
            # HA cached den übersetzten Namen; Setzen+Löschen von _attr_name verwirft den Cache über den
            # öffentlichen _attr_-Mechanismus, danach gilt wieder translation_key + neue Platzhalter.
            self._attr_name = None
            del self._attr_name
        super()._handle_update()

    @property
    def available(self) -> bool:
        group = self.runtime.engine.groups.get(self.group_id or "")
        return group is not None and group.subgroup(self.subgroup_id) is not None

    @property
    def is_on(self) -> bool:
        group = self.runtime.engine.groups.get(self.group_id or "")
        sub = group.subgroup(self.subgroup_id) if group else None
        return bool(sub and sub.automation_enabled)

    async def async_turn_on(self, **kwargs: Any) -> None:
        self.runtime.automation_switch(self.group_id or "", True, self.subgroup_id)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self.runtime.automation_switch(self.group_id or "", False, self.subgroup_id)


class DekoSwitch(DecorSwitch):
    """Deko-Schalter (4.7): direkte Befehle an alle Geräte, wirken immer."""

    _attr_device_class = SwitchDeviceClass.SWITCH

    def __init__(self, runtime: DecorRuntime, group_id: str) -> None:
        super().__init__(runtime, "decor", group_id)

    @property
    def is_on(self) -> bool:
        return self.runtime.deko_is_on(self.group_id or "")

    async def async_turn_on(self, **kwargs: Any) -> None:
        self.runtime.deko_switch(self.group_id or "", True, self._context.user_id if self._context else None)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self.runtime.deko_switch(self.group_id or "", False, self._context.user_id if self._context else None)

    async def async_switch_temporarily(
        self, state: bool, duration: timedelta | None = None, until: datetime | None = None
    ) -> None:
        self.runtime.switch_temporarily(
            self.group_id or "",
            state,
            duration=duration,
            until=until,
            user_id=self._context.user_id if self._context else None,
        )

    async def async_clear_override(self) -> None:
        self.runtime.clear_override(self.group_id or "")

    async def async_get_plan(self, **kwargs: Any) -> ServiceResponse:
        today: date = kwargs.get("date") or dt_util.now().date()
        return {
            "group": self.group_id,
            "date": today.isoformat(),
            "plan": cast("JsonValueType", self.runtime.plan(self.group_id or "", today)),
        }
