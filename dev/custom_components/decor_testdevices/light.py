"""Test-Lichter (RGB und Helligkeit)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.light import ColorMode, LightEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.typing import ConfigType, DiscoveryInfoType

from .device import TestDevice


class TestLight(TestDevice, LightEntity):
    _attr_color_mode = ColorMode.RGB
    _attr_supported_color_modes = {ColorMode.RGB}
    _attr_brightness = 255
    _attr_rgb_color = (255, 255, 255)

    async def async_turn_on(self, **kwargs: Any) -> None:
        if self.behavior.available and not self.behavior.fail:
            self._attr_brightness = kwargs.get("brightness", self._attr_brightness)
            self._attr_rgb_color = kwargs.get("rgb_color", self._attr_rgb_color)
        await super().async_turn_on(**kwargs)


async def async_setup_platform(
    hass: HomeAssistant,
    config: ConfigType,
    async_add_entities: AddEntitiesCallback,
    discovery_info: DiscoveryInfoType | None = None,
) -> None:
    if discovery_info:
        async_add_entities(TestLight(hass, d, "light") for d in discovery_info["devices"])
