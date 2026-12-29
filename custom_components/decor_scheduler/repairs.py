"""Reparaturen: fehlendes Gerät in einer aktiven Gruppe → entfernen oder ersetzen (Spezifikation 4.11)."""

from __future__ import annotations

import contextlib
from typing import Any

import probatio as vol
from homeassistant.components.repairs import RepairsFlow, RepairsFlowResult
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import selector

from .const import DOMAIN
from .runtime import DecorError, DecorRuntime


def _runtime(hass: HomeAssistant) -> DecorRuntime:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="not_loaded")
    runtime: DecorRuntime = entries[0].runtime_data
    return runtime


class EntityMissingFlow(RepairsFlow):
    """Fix-Flow: „aus Gruppe entfernen“ oder „ersetzen durch …“."""

    def __init__(self, group_id: str, member_id: str, *, confirm: bool = False) -> None:
        self._group_id = group_id
        self._member_id = member_id
        self._confirm = confirm  # 4.1: anderes Gerät unter derselben Entity-ID – übernehmen, entfernen oder ersetzen

    async def async_step_init(self, user_input: dict[str, str] | None = None) -> RepairsFlowResult:
        if not self.hass.config_entries.async_loaded_entries(DOMAIN):  # Eintrag entladen: sauber abbrechen
            return self.async_abort(reason="not_loaded")
        options = ["confirm", "remove", "replace"] if self._confirm else ["remove", "replace"]
        return self.async_show_menu(step_id="init", menu_options=options)

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> RepairsFlowResult:
        if not self.hass.config_entries.async_loaded_entries(DOMAIN):
            return self.async_abort(reason="not_loaded")
        with contextlib.suppress(DecorError):
            _runtime(self.hass).confirm_member(self._group_id, self._member_id)
        return self.async_create_entry(data={})

    async def async_step_remove(self, user_input: dict[str, Any] | None = None) -> RepairsFlowResult:
        if not self.hass.config_entries.async_loaded_entries(DOMAIN):
            return self.async_abort(reason="not_loaded")
        with contextlib.suppress(DecorError):  # schon weg: Issue wird beim nächsten Abgleich gelöscht
            rt = _runtime(self.hass)
            rt.remove_member(self._group_id, self._member_id)
            rt.commit_config("member_remove", group_id=self._group_id)
        return self.async_create_entry(data={})

    async def async_step_replace(self, user_input: dict[str, Any] | None = None) -> RepairsFlowResult:
        errors: dict[str, str] = {}
        if not self.hass.config_entries.async_loaded_entries(DOMAIN):
            return self.async_abort(reason="not_loaded")
        if user_input is not None:
            try:
                rt = _runtime(self.hass)
                rt.replace_member(self._group_id, self._member_id, user_input["entity_id"])
                rt.commit_config("member_replace", group_id=self._group_id)
            except DecorError as err:
                errors["base"] = err.translation_key or "unknown"
            else:
                return self.async_create_entry(data={})
        schema = vol.Schema(
            {
                vol.Required("entity_id"): selector.EntitySelector(
                    selector.EntitySelectorConfig(domain=["switch", "light"])
                )
            }
        )
        return self.async_show_form(step_id="replace", data_schema=schema, errors=errors)


async def async_create_fix_flow(
    hass: HomeAssistant, issue_id: str, data: dict[str, str | int | float | None] | None
) -> RepairsFlow:
    """Fix-Flow zu einem Issue anlegen."""
    if data and "group_id" in data and "member_id" in data:
        return EntityMissingFlow(str(data["group_id"]), str(data["member_id"]), confirm=bool(data.get("confirm")))
    raise HomeAssistantError(translation_domain=DOMAIN, translation_key="unknown_issue")
