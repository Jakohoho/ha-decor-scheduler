"""Test-Steckdosen."""

from __future__ import annotations

from homeassistant.components.switch import SwitchDeviceClass, SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.typing import ConfigType, DiscoveryInfoType

from .device import TestDevice


class TestSwitch(TestDevice, SwitchEntity):
    _attr_device_class = SwitchDeviceClass.OUTLET


async def async_setup_platform(
    hass: HomeAssistant,
    config: ConfigType,
    async_add_entities: AddEntitiesCallback,
    discovery_info: DiscoveryInfoType | None = None,
) -> None:
    if discovery_info:
        async_add_entities(TestSwitch(hass, d, "switch") for d in discovery_info["devices"])
