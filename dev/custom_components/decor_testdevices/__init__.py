"""Testgeräte für die Wegwerf-HA (nur Entwicklung, nie produktiv).

Simuliert Steckdosen und Lichter mit einstellbarem Verhalten, damit die Fälle aus der Spezifikation
(Echo, Zwischenzustand, offline, Context-Verlust, Fehler) ohne echte Hardware reproduzierbar sind.

configuration.yaml::

    decor_testdevices:
      devices:
        - id: a_stern
          name: Stern Haustür
          kind: switch          # switch | light
          boot_off_s: 1.5       # optional: meldet nach dem Start so lange „aus“, dann den echten Zustand (wie Tasmota)

Aktionen:
- ``decor_testdevices.set_behavior``: ``entity_id`` + beliebige von ``echo_delay_s``, ``intermediate``,
  ``available``, ``drop_context``, ``fail``
- ``decor_testdevices.press``: Schalten „am Gerät“ (ohne Benutzer, neuer Context) – ``entity_id``, ``state``
- ``decor_testdevices.reset``: alle Verhaltensweisen zurück auf normal
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import voluptuous as vol
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.discovery import async_load_platform
from homeassistant.helpers.typing import ConfigType

DOMAIN = "decor_testdevices"

DEVICE_SCHEMA = vol.Schema(
    {
        vol.Required("id"): cv.slug,
        vol.Required("name"): cv.string,
        vol.Optional("kind", default="switch"): vol.In(["switch", "light"]),
        vol.Optional("boot_off_s", default=0): vol.All(vol.Coerce(float), vol.Range(min=0, max=60)),
    }
)
CONFIG_SCHEMA = vol.Schema(
    {DOMAIN: vol.Schema({vol.Required("devices"): vol.All(cv.ensure_list, [DEVICE_SCHEMA])})},
    extra=vol.ALLOW_EXTRA,
)


@dataclass
class Behavior:
    echo_delay_s: float = 0.0
    intermediate: bool = False
    available: bool = True
    drop_context: bool = False
    fail: bool = False


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    devices: list[dict[str, Any]] = config[DOMAIN]["devices"]
    hass.data[DOMAIN] = {"entities": {}}
    for platform in (Platform.SWITCH, Platform.LIGHT):
        own = [d for d in devices if d["kind"] == platform.value]
        if own:
            hass.async_create_task(async_load_platform(hass, platform, DOMAIN, {"devices": own}, config))

    def _entities(call: ServiceCall) -> list[Any]:
        ids = call.data.get("entity_id") or list(hass.data[DOMAIN]["entities"])
        return [hass.data[DOMAIN]["entities"][e] for e in ids if e in hass.data[DOMAIN]["entities"]]

    async def set_behavior(call: ServiceCall) -> None:
        for ent in _entities(call):
            for key in ("echo_delay_s", "intermediate", "available", "drop_context", "fail"):
                if key in call.data:
                    setattr(ent.behavior, key, call.data[key])
            ent.async_write_ha_state()

    async def press(call: ServiceCall) -> None:
        for ent in _entities(call):
            ent.press(call.data["state"] == "on")

    async def reset(call: ServiceCall) -> None:
        for ent in _entities(call):
            ent.behavior = Behavior()
            ent.async_write_ha_state()

    hass.services.async_register(
        DOMAIN,
        "set_behavior",
        set_behavior,
        vol.Schema(
            {
                vol.Optional("entity_id"): cv.entity_ids,
                vol.Optional("echo_delay_s"): vol.All(vol.Coerce(float), vol.Range(min=0, max=600)),
                vol.Optional("intermediate"): cv.boolean,
                vol.Optional("available"): cv.boolean,
                vol.Optional("drop_context"): cv.boolean,
                vol.Optional("fail"): cv.boolean,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "press",
        press,
        vol.Schema({vol.Required("entity_id"): cv.entity_ids, vol.Required("state"): vol.In(["on", "off"])}),
    )
    hass.services.async_register(DOMAIN, "reset", reset, vol.Schema({vol.Optional("entity_id"): cv.entity_ids}))
    return True
