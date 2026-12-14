"""Review HA-Richtlinien: gezielte Prüfungen (rot = Befund, siehe REVIEW-ha.md)."""

from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path
from typing import Any

from homeassistant.components import frontend
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import DATA_DISPATCHER
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler import repairs
from custom_components.decor_scheduler.const import DOMAIN, SIGNAL_GROUPS_CHANGED, SIGNAL_UPDATE
from custom_components.decor_scheduler.model import Group, Member, Subgroup
from tests.ha.conftest import Bench, entity_id_of, setup
from tests.ha.test_runtime import at, boot, evening

ROOT = Path(__file__).parents[2]
EN = json.loads((ROOT / "custom_components/decor_scheduler/translations/en.json").read_text())


def _listeners(hass: HomeAssistant, signal: str) -> int:
    return len(hass.data.get(DATA_DISPATCHER, {}).get(signal, {}))


async def test_ws_subscription_released_on_unload(
    hass: HomeAssistant, bench: Bench, store: Any, entry: MockConfigEntry, hass_ws_client: Any
) -> None:
    """Nach Unload darf kein Abo mehr am Dispatcher hängen (hält altes Runtime-Objekt fest)."""
    store()
    await setup(hass, entry)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/subscribe"})
    assert (await client.receive_json())["success"]
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    leftover = _listeners(hass, SIGNAL_UPDATE) + _listeners(hass, SIGNAL_GROUPS_CHANGED)
    assert leftover == 0, f"{leftover} Dispatcher-Listener nach Unload"


async def test_panel_removed_on_unload_and_back_on_setup(
    hass: HomeAssistant, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    store()
    await setup(hass, entry)
    panels = hass.data[frontend.DATA_PANELS]
    assert panels["decor-scheduler"].require_admin is True
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert "decor-scheduler" not in hass.data[frontend.DATA_PANELS]
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert "decor-scheduler" in hass.data[frontend.DATA_PANELS]


async def test_repair_flow_on_unloaded_entry_aborts_cleanly(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Issue bleibt nach Unload stehen; der Fix-Flow sollte abbrechen statt eine Ausnahme zu werfen."""
    freezer.move_to(at(12))
    bench.add("light.a")
    store(evening())
    await setup(hass, entry)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert entry.state is ConfigEntryState.NOT_LOADED
    flow = repairs.EntityMissingFlow("g1", "m1")
    flow.hass = hass
    try:
        result = await flow.async_step_remove()
    except Exception as err:  # noqa: BLE001
        raise AssertionError(f"Fix-Flow wirft {type(err).__name__} statt abort") from err
    assert result["type"] == "abort"


async def test_subgroup_rename_updates_friendly_name(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    group = Group(
        "g1",
        "Stube",
        windows=evening().windows,
        members=(Member("m0", "light.a"), Member("m1", "light.b", subgroup_id="s1", order=1)),
        subgroups=(Subgroup("s1", "Fenster"),),
    )
    runtime = await boot(hass, freezer, bench, store, entry, group, at(12))
    eid = entity_id_of(hass, "switch", "g1_s1_subgroup_automation")
    assert "Fenster" in hass.states.get(eid).attributes["friendly_name"]
    runtime.async_save_group(replace(group, subgroups=(Subgroup("s1", "Tür"),)))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert "Tür" in hass.states.get(eid).attributes["friendly_name"]


async def test_stale_group_device_is_removed_or_removable(
    hass: HomeAssistant, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Gerät einer Gruppe, die es im Store nicht (mehr) gibt (z. B. nach Backup-Restore): Regel stale-devices."""
    store()
    entry.add_to_hass(hass)
    devices = dr.async_get(hass)
    ghost = devices.async_get_or_create(config_entry_id=entry.entry_id, identifiers={(DOMAIN, "group_ghost")})
    await setup(hass, entry)
    from custom_components import decor_scheduler

    still_there = devices.async_get(ghost.id) is not None
    removable = hasattr(decor_scheduler, "async_remove_config_entry_device")
    assert not still_there or removable, "verwaistes Gruppengerät bleibt und ist in der UI nicht löschbar"


async def test_repair_replace_rejects_device_already_in_group(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Fix-Flow „Ersetzen“ mit einem Gerät, das schon in derselben Gruppe steckt: Formfehler statt Doppel."""
    freezer.move_to(at(12))
    bench.add("light.a")
    store(evening())
    runtime = await setup(hass, entry)
    flow = repairs.EntityMissingFlow("g1", "m1")
    flow.hass = hass
    result = await flow.async_step_replace({"entity_id": "light.a"})
    ids = [m.entity_id for m in runtime.engine.groups["g1"].members]
    assert len(ids) == len(set(ids)), f"doppeltes Gerät in Gruppe: {ids}"
    assert result["type"] == "form"
    assert result["errors"]["base"] in EN["issues"]["entity_missing"]["fix_flow"].get("error", {})
