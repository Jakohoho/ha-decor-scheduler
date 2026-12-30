"""Gemeinsames Verhalten der Testgeräte."""

from __future__ import annotations

from typing import Any

from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.restore_state import RestoreEntity

from . import DOMAIN, Behavior


class TestDevice(RestoreEntity):
    """An/aus mit einstellbarem Echo. Der Zustand überlebt einen Neustart (wie eine echte Steckdose)."""

    _attr_should_poll = False
    _attr_has_entity_name = False

    def __init__(self, hass: HomeAssistant, dev: dict[str, Any], domain: str) -> None:
        self.hass = hass
        self._attr_unique_id = f"{DOMAIN}_{dev['id']}"
        self._attr_name = dev["name"]
        self.entity_id = f"{domain}.{dev['id']}"
        self.behavior = Behavior()
        self._on = False
        self._boot_off_s: float = dev["boot_off_s"]
        self._cancel: Any = None

    @property
    def available(self) -> bool:
        return self.behavior.available

    @property
    def is_on(self) -> bool:
        return self._on

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        b = self.behavior
        return {
            "test_echo_delay_s": b.echo_delay_s,
            "test_intermediate": b.intermediate,
            "test_drop_context": b.drop_context,
            "test_fail": b.fail,
        }

    async def async_added_to_hass(self) -> None:
        self.hass.data[DOMAIN]["entities"][self.entity_id] = self
        if (last := await self.async_get_last_state()) is not None:
            self._on = last.state == "on"
        if self._on and self._boot_off_s:
            # Platzhalter „aus“, bis das Gerät seinen echten Zustand gemeldet hat
            self._on = False

            @callback
            def _report(_now: Any) -> None:
                self._cancel = None
                self._on = True
                self._write(drop=True)

            self._cancel = async_call_later(self.hass, self._boot_off_s, _report)

    async def async_will_remove_from_hass(self) -> None:
        self.hass.data[DOMAIN]["entities"].pop(self.entity_id, None)
        if self._cancel:
            self._cancel()

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._command(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._command(False)

    async def _command(self, on: bool) -> None:
        b = self.behavior
        if b.fail:
            raise HomeAssistantError(f"{self.entity_id}: simulated failure")
        if not b.available:
            raise HomeAssistantError(f"{self.entity_id}: simulated offline")
        if self._cancel:
            self._cancel()
            self._cancel = None
        if b.intermediate:
            # Zwischenzustand: kurz das Gegenteil melden (wie manche Zigbee-Geräte), danach das Ziel
            self._on = not on
            self._write(drop=b.drop_context)
        if b.echo_delay_s <= 0:
            self._on = on
            self._write(drop=b.drop_context)
            return

        @callback
        def _echo(_now: Any) -> None:
            self._cancel = None
            self._on = on
            # Nach > 5 s hängt HA den Service-Context ohnehin nicht mehr an (wie bei echten Geräten)
            self._write(drop=self.behavior.drop_context)

        self._cancel = async_call_later(self.hass, b.echo_delay_s, _echo)

    def _write(self, drop: bool) -> None:
        if drop:
            self.async_set_context(Context())
        self.async_write_ha_state()

    @callback
    def press(self, on: bool) -> None:
        """Am Gerät gedrückt: neuer Context ohne Benutzer."""
        if not self.behavior.available:
            return
        self._on = on
        self.async_set_context(Context())
        self.async_write_ha_state()
