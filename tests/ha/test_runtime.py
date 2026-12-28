"""Versandadapter: Engine + HA (Zeitgeber, Zustände, Context-Erkennung, Befehle, Logbuch-Ereignisse, Neustart)."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.core import Context, Event, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant.common import MockConfigEntry, async_capture_events, async_fire_time_changed

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, EVENT_OVERRIDE, EVENT_SWITCH
from custom_components.decor_scheduler.model import Group, Member
from tests.conftest import ft, members, sun, win
from tests.ha.conftest import Bench, entity_id_of, settle, setup

TZ = ZoneInfo("Europe/Berlin")


def at(h: int, m: int = 0, s: int = 0, day: int = 11) -> datetime:
    return datetime(2026, 12, day, h, m, s, tzinfo=TZ)


def evening(entities: tuple[str, ...] = ("light.a", "light.b"), **kw: Any) -> Group:
    """Abends 18:00 → 23:00 (feste Zeiten, unabhängig von der Sonne)."""
    return Group("g1", "Stube", windows=(win("abend", ft(18), ft(23)),), members=members(*entities), **kw)


async def boot(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, group: Group, start: datetime
) -> Any:
    freezer.move_to(start)
    bench.add(*(m.entity_id for m in group.members))
    store(group)
    runtime = await setup(hass, entry)
    await settle(hass, freezer, start + timedelta(seconds=61))  # Beruhigungszeit
    return runtime


async def test_window_start_and_end_send_commands_with_own_context(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    events = async_capture_events(hass, EVENT_SWITCH)
    await settle(hass, freezer, at(18, 0, 1))
    assert (bench.state("light.a"), bench.state("light.b")) == ("on", "on")
    assert bench.sent("light.a") == ["turn_on"]
    # Logbuch-Ereignis trägt denselben Context wie der Service-Call (zuerst gefeuert, 3.12)
    assert {e.context.id for e in events} == {c.id for _, _, c in bench.calls}
    assert (
        events[0].data["group_name"] == "Stube"
        and events[0].data["reason"] == "plan"
        and events[0].data["window"] == "abend"
    )
    await settle(hass, freezer, at(23, 0, 1))
    assert (bench.state("light.a"), bench.state("light.b")) == ("off", "off")


async def test_own_switching_is_not_manual_but_user_is(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    assert runtime.engine.overrides == {}  # unser Echo
    overrides = async_capture_events(hass, EVENT_OVERRIDE)
    bench.hand("light.a", "off", user_id="user1")
    await hass.async_block_till_done(wait_background_tasks=True)
    ov = runtime.engine.overrides[("g1", "m0")]
    assert ov.state is False and ov.user_id == "user1"
    assert len(overrides) == 1
    data = overrides[0].data
    assert (data["entity_id"], data["state"], data["source"]) == ("light.a", "off", "user")
    assert "user1" not in str(data)  # Benutzer-ID gehört nicht in das Ereignis
    await settle(hass, freezer, at(20))
    assert bench.state("light.a") == "off" and bench.sent("light.a") == ["turn_on"]  # nie dauerhaft erzwungen
    await settle(hass, freezer, at(23, 0, 1))  # Fensterende: Handbetrieb endet
    assert runtime.engine.overrides == {}


async def test_override_event_state_without_user(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Am Gerät geschaltet (ohne Benutzer): state und source stehen ebenfalls richtig im Ereignis."""
    await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    await settle(hass, freezer, at(18, 5))
    overrides = async_capture_events(hass, EVENT_OVERRIDE)
    hass.states.async_set("light.a", "off")
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(18, 6))
    assert [(e.data["state"], e.data["source"]) for e in overrides] == [("off", "device")]


async def test_time_zone_comes_from_home_assistant(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Die Zeitzone wird nicht selbst (von der Platte) geladen und folgt einer Änderung in den Einstellungen."""
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    assert runtime.engine.ctx.tz is dt_util.get_default_time_zone()
    await hass.config.async_update(time_zone="America/New_York")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.ctx.tz is dt_util.get_default_time_zone()
    assert str(runtime.engine.ctx.tz) == "America/New_York"


async def test_attribute_change_is_never_manual(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    hass.states.async_set("light.a", "on", {"brightness": 90}, context=Context(user_id="user1"))
    await hass.async_block_till_done()
    assert runtime.engine.overrides == {}


async def test_catch_up_after_restart_in_window(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Stromausfall: „aus“ hochgefahren, soll aber an sein → nach 60 s wieder an."""
    freezer.move_to(at(20))
    bench.add("light.a", "light.b")
    store(evening())
    await setup(hass, entry)
    assert bench.calls == []  # Beruhigungszeit
    await settle(hass, freezer, at(20, 1, 1))
    assert (bench.state("light.a"), bench.state("light.b")) == ("on", "on")


async def test_offline_device_gets_command_when_back(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    hass.states.async_set("light.a", "unavailable")
    await hass.async_block_till_done()
    await settle(hass, freezer, at(18, 0, 1))
    assert bench.calls == []
    hass.states.async_set("light.a", "off")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"
    assert runtime.engine.overrides == {}


async def test_command_failure_is_retried_then_problem(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    bench.fail.add("light.a")
    await settle(hass, freezer, at(18, 0, 1))
    await settle(hass, freezer, at(18, 0, 12))  # Wiederholung nach 10 s
    await settle(hass, freezer, at(18, 1, 20))  # Wiederholung nach 60 s
    await settle(hass, freezer, at(18, 2, 30))  # danach „fehlgeschlagen“
    assert bench.sent("light.a") == ["turn_on", "turn_on", "turn_on"]
    assert "light.a" in runtime.engine.failed
    problem = hass.states.get(entity_id_of(hass, "binary_sensor", "central_problem"))
    assert problem is not None and problem.state == "on"
    assert problem.attributes["problems"][0] == {"kind": "failed", "entity_id": "light.a"}


async def test_funk_limit_four_in_parallel(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    ids = tuple(f"light.z{i}" for i in range(8))
    bench.delay = 5
    await boot(hass, freezer, bench, store, entry, evening(ids), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    assert len(bench.calls) == 8
    assert 1 <= bench.max_inflight <= 4


async def test_late_command_is_dropped_when_plan_changed(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Vor jedem Versand neu prüfen: eine Pause zwischen Planung und Versand verwirft den Befehl."""
    ids = tuple(f"light.z{i}" for i in range(3))
    runtime = await boot(hass, freezer, bench, store, entry, evening(ids), at(12))
    gate = asyncio.Event()

    async def gated(_seconds: float) -> None:
        await gate.wait()

    runtime.sleep = gated  # die Funk-Staffel hält die späteren Befehle zurück
    freezer.move_to(at(18, 0, 1))
    async_fire_time_changed(hass, at(18, 0, 1))
    await hass.async_block_till_done()
    assert bench.sent("light.z0") == ["turn_on"] and bench.sent("light.z1") == []
    runtime.automation_switch("g1", False)  # Plan ändert sich, bevor z1/z2 dran sind
    gate.set()
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.z1") == [] and bench.sent("light.z2") == []  # 5.6: vor jedem Versand neu prüfen
    assert bench.state("light.z2") == "off"


async def test_state_survives_restart(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    bench.hand("light.a", "off", user_id="haus_b")
    await hass.async_block_till_done(wait_background_tasks=True)
    runtime.switch_temporarily("g1", True, duration=timedelta(hours=1))
    await settle(hass, freezer, at(18, 0, 5))
    freezer.move_to(at(18, 0, 7))
    async_fire_time_changed(hass, at(18, 0, 7))
    await hass.async_block_till_done()
    stored = hass_storage[CONFIG_STORE_KEY]["data"]
    assert stored["temporaries"][0]["state"] is True
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert entry.runtime_data.engine.temps  # „Vorübergehend“ überlebt den Neustart
    assert entry.runtime_data is not runtime


async def test_expired_temporary_is_dropped_on_start_not_replayed(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    freezer.move_to(at(19))
    bench.add("light.a", state="off")
    store(
        evening(("light.a",), automation_enabled=True),
        temporaries=[{"group": "g1", "member": "m0", "state": False, "until": at(18, 30).isoformat(), "restore": None}],
    )
    runtime = await setup(hass, entry)
    assert runtime.engine.temps == {}
    await settle(hass, freezer, at(19, 1, 1))
    assert bench.state("light.a") == "on"  # Plan, nicht der abgelaufene Befehl


async def test_sun_window_uses_ha_location(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    group = Group(
        "g1", "Stube", windows=(win("abend", sun("sunset", -30), ft(1), next_day=True),), members=members("light.a")
    )
    runtime = await boot(hass, freezer, bench, store, entry, group, at(12))
    nxt = runtime.next_switch("g1")
    assert nxt is not None
    local = nxt.astimezone(TZ)
    assert (
        local.date().isoformat() == "2026-12-11" and local.hour == 15 and 20 <= local.minute <= 35
    )  # Untergang −30 ≈ 15:27
    await settle(hass, freezer, local + timedelta(seconds=1))
    assert bench.state("light.a") == "on"


async def test_safety_tick_catches_missed_points_after_clock_jump(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    freezer.move_to(at(19))  # Uhrsprung ohne passenden Timer
    async_fire_time_changed(hass, at(19, 5, 1))  # nächster Sicherheits-Tick
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"


async def test_entity_rename_is_followed(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    registry = er.async_get(hass)
    registry.async_get_or_create("light", "test", "plug1", suggested_object_id="a")
    runtime = await boot(hass, freezer, bench, store, entry, evening(("light.a",)), at(12))
    # Registry-ID ist erst nach dem Speichern bekannt: Gruppe über die API speichern
    runtime.async_save_group(runtime.engine.groups["g1"])
    registry.async_update_entity("light.a", new_entity_id="light.neu")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.groups["g1"].members[0].entity_id == "light.neu"


async def test_unknown_error_type_is_translated() -> None:
    from custom_components.decor_scheduler.runtime import StaleRevisionError

    err = StaleRevisionError()
    assert err.translation_key == "stale_revision" and isinstance(err, HomeAssistantError)
    assert Event and Member and pytest
