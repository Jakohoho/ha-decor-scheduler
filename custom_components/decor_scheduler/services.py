"""Aktionen (Entity-Services auf eigene Entitäten; HA-Entitätsrechte greifen), Spezifikation 6."""

from __future__ import annotations

import probatio as vol
from homeassistant.components.switch import DOMAIN as SWITCH_DOMAIN
from homeassistant.core import HomeAssistant, SupportsResponse, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import service

from .const import DOMAIN, SERVICE_CLEAR_OVERRIDE, SERVICE_GET_PLAN, SERVICE_PAUSE, SERVICE_SWITCH_TEMPORARILY


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Einmalig in ``async_setup`` (Regel ``action-setup``)."""
    service.async_register_platform_entity_service(
        hass,
        DOMAIN,
        SERVICE_SWITCH_TEMPORARILY,
        entity_domain=SWITCH_DOMAIN,
        schema={
            vol.Required("state"): cv.boolean,
            vol.Optional("duration"): cv.time_period,
            vol.Optional("until"): cv.datetime,
        },
        func="async_switch_temporarily",
    )
    service.async_register_platform_entity_service(
        hass,
        DOMAIN,
        SERVICE_PAUSE,
        entity_domain=SWITCH_DOMAIN,
        schema={vol.Optional("duration"): cv.time_period, vol.Optional("until"): cv.datetime},
        func="async_pause",
    )
    service.async_register_platform_entity_service(
        hass,
        DOMAIN,
        SERVICE_CLEAR_OVERRIDE,
        entity_domain=SWITCH_DOMAIN,
        schema=None,
        func="async_clear_override",
    )
    service.async_register_platform_entity_service(
        hass,
        DOMAIN,
        SERVICE_GET_PLAN,
        entity_domain=SWITCH_DOMAIN,
        schema={vol.Optional("date"): cv.date},
        func="async_get_plan",
        supports_response=SupportsResponse.ONLY,
    )
