"""Config Flow: keine Felder, ein einziger Eintrag (``single_config_entry``)."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, NAME


class DecorSchedulerConfigFlow(ConfigFlow, domain=DOMAIN):
    """Einrichtung per Bestätigung; Konfiguration läuft später im Panel."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(title=NAME, data={})
        return self.async_show_form(step_id="user")
