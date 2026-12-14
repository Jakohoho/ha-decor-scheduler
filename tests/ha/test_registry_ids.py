"""Spezifikation 4.1: Identität über die Registry-ID (rename-sicher, auch wenn wir nicht geladen waren);
ein anderes Gerät unter derselben Entity-ID wird erst nach Bestätigung wieder zugeordnet."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler import repairs
from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN
from tests.ha.conftest import Bench, settle, setup
from tests.ha.test_runtime import at, evening


def _entry(hass: HomeAssistant, unique_id: str, object_id: str) -> er.RegistryEntry:
    return er.async_get(hass).async_get_or_create("light", "demo", unique_id, suggested_object_id=object_id)


async def _boot_with_rid(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
    rid: str,
) -> Any:
    freezer.move_to(at(12))
    store(evening(("light.a",)))
    hass_storage[CONFIG_STORE_KEY]["data"]["groups"][0]["members"][0]["registry_id"] = rid
    bench.add("light.a")
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(12) + timedelta(seconds=61))
    return rt


async def test_rename_while_not_loaded_is_followed(
    hass: HomeAssistant, hass_storage: dict[str, Any], freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    reg = _entry(hass, "u1", "a")
    er.async_get(hass).async_update_entity("light.a", new_entity_id="light.neu")  # passiert, während wir nicht laufen
    bench.add("light.neu")
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, reg.id)
    assert [m.entity_id for m in rt.engine.groups["g1"].members] == ["light.neu"]
    assert not rt.unconfirmed


async def test_other_device_under_same_entity_id_needs_confirmation(
    hass: HomeAssistant, hass_storage: dict[str, Any], freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    old = _entry(hass, "u1", "a")
    er.async_get(hass).async_remove("light.a")
    new = _entry(hass, "u2", "a")  # anderes Gerät bekommt dieselbe Entity-ID
    assert new.entity_id == "light.a" and new.id != old.id
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, old.id)
    assert rt.unconfirmed == {("g1", rt.engine.groups["g1"].members[0].id)}
    mid = rt.engine.groups["g1"].members[0].id
    issue = ir.async_get(hass).async_get_issue(DOMAIN, f"entity_replaced_g1_{mid}")
    assert issue is not None and issue.is_fixable
    # bis zur Bestätigung: keine Befehle, auch nicht im Fenster
    await settle(hass, freezer, at(18, 0, 5))
    assert bench.sent("light.a") == []
    # Speichern der Gruppe ist keine Bestätigung
    rt.async_save_group(rt.engine.groups["g1"])
    assert rt.unconfirmed
    # Bestätigen über die Reparatur
    flow = repairs.EntityMissingFlow("g1", mid, confirm=True)
    flow.hass = hass
    menu = await flow.async_step_init()
    assert "confirm" in menu["menu_options"]
    assert (await flow.async_step_confirm())["type"] == "create_entry"
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not rt.unconfirmed
    assert ir.async_get(hass).async_get_issue(DOMAIN, f"entity_replaced_g1_{mid}") is None
    assert bench.sent("light.a")  # jetzt wird abgeglichen (im Fenster → an)


async def test_unchanged_device_is_not_questioned(
    hass: HomeAssistant, hass_storage: dict[str, Any], freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    reg = _entry(hass, "u1", "a")
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, reg.id)
    assert not rt.unconfirmed
