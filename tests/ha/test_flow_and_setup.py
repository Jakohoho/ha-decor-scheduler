"""Config Flow, Setup, Stores (laden, prüfen, nie durch leere ersetzen), Unload/Reload."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant import config_entries
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN
from custom_components.decor_scheduler.model import Group
from tests.conftest import members, w_abends
from tests.ha.conftest import Bench, config_data, setup


async def test_config_flow_creates_single_entry(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM and result["step_id"] == "user"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Decor Scheduler"
    await hass.async_block_till_done()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert entry.state is ConfigEntryState.LOADED
    assert entry.data["initialized"] is True  # Erstinstallation hat die Konfiguration angelegt


async def test_config_flow_aborts_second_instance(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT and result["reason"] == "single_instance_allowed"


async def test_fresh_install_writes_store_with_salt(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    entry = MockConfigEntry(domain=DOMAIN, data={})
    runtime = await setup(hass, entry)
    assert entry.state is ConfigEntryState.LOADED
    saved = hass_storage[CONFIG_STORE_KEY]["data"]
    assert len(saved["salt"]) == 32 and saved["groups"] == [] and saved["master_enabled"] is True
    assert runtime.salt == saved["salt"]


async def test_missing_store_after_install_is_error_not_empty(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)  # data["initialized"] True, aber keine Datei: niemals leer weitermachen
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR


async def test_store_too_new_is_setup_error(
    hass: HomeAssistant, hass_storage: dict[str, Any], entry: MockConfigEntry
) -> None:
    hass_storage[CONFIG_STORE_KEY] = {"version": 2, "minor_version": 0, "key": CONFIG_STORE_KEY, "data": config_data()}
    entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert hass_storage[CONFIG_STORE_KEY]["version"] == 2  # unverändert


async def test_invalid_store_is_setup_error_and_untouched(
    hass: HomeAssistant, hass_storage: dict[str, Any], entry: MockConfigEntry
) -> None:
    data = config_data()
    data["groups"] = [{"id": "g", "name": 5}]
    hass_storage[CONFIG_STORE_KEY] = {"version": 1, "minor_version": 1, "key": CONFIG_STORE_KEY, "data": data}
    entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert hass_storage[CONFIG_STORE_KEY]["data"]["groups"] == [{"id": "g", "name": 5}]


async def test_older_minor_version_loads_with_defaults(
    hass: HomeAssistant, hass_storage: dict[str, Any], entry: MockConfigEntry
) -> None:
    data = config_data()
    for key in ("settings", "temporaries", "overrides", "revision", "config_history"):
        data.pop(key)  # Stand ohne spätere optionale Felder
    hass_storage[CONFIG_STORE_KEY] = {"version": 1, "minor_version": 0, "key": CONFIG_STORE_KEY, "data": data}
    runtime = await setup(hass, entry)
    assert entry.state is ConfigEntryState.LOADED
    assert runtime.engine.settings.echo_s == 45 and runtime.history.days == 14


async def test_unload_and_reload_leave_nothing_behind(
    hass: HomeAssistant, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    bench.add("light.a")
    store(Group("g1", "Test", windows=(w_abends(),), members=members("light.a")))
    await setup(hass, entry)
    for _ in range(2):
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done(wait_background_tasks=True)
        assert entry.state is ConfigEntryState.LOADED
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert entry.state is ConfigEntryState.NOT_LOADED  # pytest-homeassistant prüft beim Abbau auf verwaiste Timer


async def test_remove_entry_deletes_stores(
    hass: HomeAssistant, hass_storage: dict[str, Any], entry: MockConfigEntry, store: Any
) -> None:
    store()
    await setup(hass, entry)
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert CONFIG_STORE_KEY not in hass_storage
    assert pytest.approx(0) == 0
