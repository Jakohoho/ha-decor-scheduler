"""Restfälle: Fehlerpfade der Verwaltung, Uhr-/Zeitzonenwechsel, Verlauf, Entitäten ohne Gruppe."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler import repairs
from custom_components.decor_scheduler.const import DOMAIN
from custom_components.decor_scheduler.model import Group, Member
from custom_components.decor_scheduler.runtime import DecorError
from custom_components.decor_scheduler.sensor import LastSwitchSensor, NextSwitchSensor, StatusSensor
from custom_components.decor_scheduler.switch import (
    DekoSwitch,
    GroupAutomationSwitch,
    MasterSwitch,
    SubgroupAutomationSwitch,
)
from tests.ha.conftest import Bench, entity_id_of, settle, setup
from tests.ha.test_runtime import at, boot, evening


async def test_management_errors_are_translated(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    for call in (
        lambda: runtime.archive_group("nope"),
        lambda: runtime.restore_group("nope"),
        lambda: runtime.delete_group("nope"),
        lambda: runtime.remove_member("nope", "m0"),
        lambda: runtime.replace_member("nope", "m0", "light.x"),
        lambda: runtime.reset_names("nope"),
        lambda: runtime.plan("nope", at(12).date()),
    ):
        with pytest.raises(DecorError) as err:
            call()
        assert err.value.translation_key == "unknown_group"
    with pytest.raises(DecorError):
        runtime.pause("g1")  # weder Dauer noch Endzeit
    with pytest.raises(DecorError):
        runtime.pause("g1", until=at(11))  # Vergangenheit
    with pytest.raises(DecorError):
        runtime.switch_temporarily("g1", True, duration=timedelta(1), until=at(23))
    runtime.archive_group("g1")
    with pytest.raises(DecorError) as err:
        runtime.async_save_group(runtime.engine.archived["g1"])
    assert err.value.translation_key == "group_archived"


async def test_time_zone_and_location_change_rebuilds_plan_context(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    assert runtime.next_switch("g1") == at(18)
    await hass.config.async_update(time_zone="UTC")
    await hass.async_block_till_done()
    assert str(runtime.engine.ctx.tz) == "UTC"
    assert runtime.next_switch("g1") == datetime(2026, 12, 11, 18, 0, tzinfo=UTC)  # 18:00 jetzt in UTC


async def test_history_is_stored_and_last_switch_survives_restart(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    assert runtime.last_switch_of("g1") is not None
    assert hass.config_entries.async_get_entry(entry.entry_id)
    await settle(hass, freezer, at(18, 5, 1))  # verzögertes Speichern des Verlaufs
    from custom_components.decor_scheduler.const import EVENTS_STORE_KEY

    freezer.tick(timedelta(seconds=400))
    from homeassistant.util import dt as dt_util
    from pytest_homeassistant.common import async_fire_time_changed

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=1))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert any(e[3] == "command" for e in hass_storage[EVENTS_STORE_KEY]["data"]["entries"])
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert entry.runtime_data.last_switch_of("g1") is not None  # aus dem Verlauf
    assert entry.runtime_data.last_switch_of("unbekannt") is None


async def test_device_removed_and_reappearing(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    hass.states.async_remove("light.a")
    await hass.async_block_till_done()
    assert runtime.engine.decision("g1", "m0", at(19)).code == "missing"
    hass.states.async_set("light.a", "off")  # taucht wieder auf: Anfangszustand, kein Handbetrieb
    await hass.async_block_till_done()
    assert runtime.engine.overrides == {} and runtime.engine.devices["light.a"].exists


async def test_actions_on_other_switches_are_rejected(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    master, auto = entity_id_of(hass, "switch", "central_master"), entity_id_of(hass, "switch", "g1_automation")
    for service, target, data in (
        ("pause", master, {"duration": "00:05:00"}),
        ("clear_override", auto, {}),
        ("get_plan", auto, {}),
    ):
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(
                DOMAIN,
                service,
                data,
                target={"entity_id": target},
                blocking=True,
                return_response=service == "get_plan",
            )


async def test_entities_without_group_are_unavailable(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    for entity in (
        StatusSensor(runtime, "x"),
        NextSwitchSensor(runtime, "x"),
        LastSwitchSensor(runtime, "x"),
        GroupAutomationSwitch(runtime, "x"),
        DekoSwitch(runtime, "x"),
        SubgroupAutomationSwitch(runtime, "x", "s"),
    ):
        assert entity.available is False
    assert StatusSensor(runtime, "x").native_value is None and StatusSensor(runtime, "x").extra_state_attributes == {}
    assert NextSwitchSensor(runtime, "x").native_value is None and LastSwitchSensor(runtime, "x").native_value is None
    assert GroupAutomationSwitch(runtime, "x").is_on is False and GroupAutomationSwitch(
        runtime, "x"
    ).extra_state_attributes == {"paused_until": None}
    assert SubgroupAutomationSwitch(runtime, "x", "s").is_on is False and DekoSwitch(runtime, "x").is_on is False
    assert runtime.in_window("x") is False
    assert MasterSwitch(runtime).is_on is True


async def test_repair_flow_replace_conflict_shows_error(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    freezer.move_to(at(12))
    bench.add("light.a")
    store(
        evening(),
    )
    runtime = await setup(hass, entry)
    bench.add("light.c")
    runtime.async_save_group(Group("g2", "Andere", windows=evening().windows, members=(Member("x", "light.c"),)))
    flow = repairs.EntityMissingFlow("g1", "m1")
    flow.hass = hass
    result = await flow.async_step_replace({"entity_id": "light.c"})
    assert result["type"] == "form" and result["errors"] == {"base": "device_conflict"}


async def test_repairs_without_loaded_entry_is_error(hass: HomeAssistant) -> None:
    from homeassistant.exceptions import HomeAssistantError

    with pytest.raises(HomeAssistantError):
        repairs._runtime(hass)


async def test_stop_cancels_background_tasks(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    runtime.async_stop()
    assert runtime._unsub_wake is None and not runtime._tasks
    runtime.async_stop()  # idempotent
