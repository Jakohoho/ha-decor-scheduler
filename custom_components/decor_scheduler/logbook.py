"""Logbuch: „ausgelöst durch Decor Scheduler: Gruppe X, Fenster Y“ an der Lampe (Spezifikation 5.5)."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.components.logbook import (
    LOGBOOK_ENTRY_CONTEXT_ID,
    LOGBOOK_ENTRY_ENTITY_ID,
    LOGBOOK_ENTRY_MESSAGE,
    LOGBOOK_ENTRY_NAME,
    LazyEventPartialState,
)
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN, EVENT_CATCHUP, EVENT_OVERRIDE, EVENT_SWITCH, NAME


@callback
def async_describe_events(
    hass: HomeAssistant,
    async_describe_event: Callable[[str, str, Callable[[LazyEventPartialState], dict[str, Any]]], None],
) -> None:
    """Eigene Ereignistypen beschreiben (klein gehalten, sie landen in der Datenbank)."""

    @callback
    def describe_switch(event: LazyEventPartialState) -> dict[str, Any]:
        data = event.data
        window = f", window {data['window']}" if data.get("window") else f" ({data.get('reason')})"
        return {
            LOGBOOK_ENTRY_NAME: NAME,
            LOGBOOK_ENTRY_MESSAGE: f"switched {data.get('state')} for group {data.get('group_name')}{window}",
            LOGBOOK_ENTRY_ENTITY_ID: data.get("entity_id"),
            LOGBOOK_ENTRY_CONTEXT_ID: event.context_id,
        }

    @callback
    def describe_override(event: LazyEventPartialState) -> dict[str, Any]:
        data = event.data
        return {
            LOGBOOK_ENTRY_NAME: NAME,
            LOGBOOK_ENTRY_MESSAGE: (
                f"manual switch recognised ({data.get('source')}), group {data.get('group_name')} "
                f"keeps it until {data.get('until')}"
            ),
            LOGBOOK_ENTRY_ENTITY_ID: data.get("entity_id"),
            LOGBOOK_ENTRY_CONTEXT_ID: event.context_id,
        }

    async_describe_event(DOMAIN, EVENT_SWITCH, describe_switch)
    async_describe_event(DOMAIN, EVENT_CATCHUP, describe_switch)
    async_describe_event(DOMAIN, EVENT_OVERRIDE, describe_override)
