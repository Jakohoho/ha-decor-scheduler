"""Aktionen (Entity-Services auf eigene Entitäten; HA-Entitätsrechte greifen), Spezifikation 6."""

from __future__ import annotations

from typing import Any

import probatio as vol
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.const import ATTR_ENTITY_ID, ENTITY_MATCH_ALL
from homeassistant.core import EntityServiceResponse, HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized, UnknownUser
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_platform, entity_registry, service, target

from .const import DOMAIN, SERVICE_CLEAR_OVERRIDE, SERVICE_GET_PLAN, SERVICE_PAUSE, SERVICE_SWITCH_TEMPORARILY


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Einmalig in ``async_setup`` (Regel ``action-setup``)."""
    from .switch import DekoSwitch, GroupAutomationSwitch

    def register(name: str, schema: dict[Any, Any] | None = None) -> None:
        kind = GroupAutomationSwitch if name == SERVICE_PAUSE else DekoSwitch

        async def handle(call: ServiceCall) -> EntityServiceResponse | None:
            # HA löst Geräte, Bereiche, Etagen und Labels auf. Direkt genannte
            # falsche Schalter vor dem ersten Aufruf ablehnen, indirekte auslassen.
            switches = {
                eid: entity
                for platform in entity_platform.async_get_platforms(hass, DOMAIN)
                for eid, entity in platform.entities.items()
                if isinstance(entity, kind)
            }
            if call.data.get(ATTR_ENTITY_ID) == ENTITY_MATCH_ALL:
                if not await service.async_extract_entities(switches.values(), call):
                    raise ServiceValidationError(translation_domain=DOMAIN, translation_key="wrong_target")
            else:
                refs = target.async_extract_referenced_entity_ids(hass, target.TargetSelection(call.data))
                # Direkt adressierte Schalter prüft HA selbst auf Verfügbarkeit.
                selected = refs.referenced | {
                    eid for eid in refs.indirectly_referenced if eid in switches and switches[eid].available
                }
                # Deaktivierte Schalter fehlen auf der Plattform. Passende Ziele für
                # Rechteprüfung und Warnung im Aufruf an HA belassen.
                registry = entity_registry.async_get(hass)
                key = "automation" if name == SERVICE_PAUSE else "decor"
                if not selected or any(
                    (entry := registry.async_get(eid)) is None
                    or entry.platform != DOMAIN
                    or entry.domain != "switch"
                    or entry.translation_key != key
                    or entry.disabled_by is None
                    for eid in selected - switches.keys()
                ):
                    # Auch bei falschem Typ haben HA-Entitätsrechte Vorrang.
                    if call.context.user_id:
                        user = await hass.auth.async_get_user(call.context.user_id)
                        if user is None:
                            raise UnknownUser(context=call.context)
                        for eid in refs.referenced | refs.indirectly_referenced:
                            if not user.is_admin and not user.permissions.check_entity(eid, POLICY_CONTROL):
                                raise Unauthorized(context=call.context, entity_id=eid, permission=POLICY_CONTROL)
                    raise ServiceValidationError(translation_domain=DOMAIN, translation_key="wrong_target")
                data = service.remove_entity_service_fields(call)
                data[ATTR_ENTITY_ID] = list(selected)
                call = ServiceCall(hass, DOMAIN, name, data, call.context, call.return_response)
            return await service.entity_service_call(hass, switches, f"async_{name}", call)

        hass.services.async_register(
            DOMAIN,
            name,
            handle,
            cv.make_entity_service_schema(schema),
            supports_response=SupportsResponse.ONLY if name == SERVICE_GET_PLAN else SupportsResponse.NONE,
        )

    register(
        SERVICE_SWITCH_TEMPORARILY,
        {
            vol.Required("state"): cv.boolean,
            vol.Optional("duration"): cv.time_period,
            vol.Optional("until"): cv.datetime,
        },
    )
    register(SERVICE_PAUSE, {vol.Optional("duration"): cv.time_period, vol.Optional("until"): cv.datetime})
    register(SERVICE_CLEAR_OVERRIDE)
    register(SERVICE_GET_PLAN, {vol.Optional("date"): cv.date})
