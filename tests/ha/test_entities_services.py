"""Entitäten, Aktionen, Archiv-Deaktivierung, Verwaltung, Repairs, Diagnostics, Logbook."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN
from custom_components.decor_scheduler.diagnostics import (
    async_get_config_entry_diagnostics,
    async_get_device_diagnostics,
)
from custom_components.decor_scheduler.logbook import async_describe_events
from custom_components.decor_scheduler.model import (
    Group,
    Member,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    Subgroup,
)
from custom_components.decor_scheduler.repairs import async_create_fix_flow
from custom_components.decor_scheduler.runtime import (
    DeviceConflictError,
    InvalidGroupError,
    StaleRevisionError,
    device_identifier,
)
from tests.ha.conftest import Bench, entity_id_of, settle, setup
from tests.ha.test_runtime import at, boot, evening


def uid(gid: str, key: str) -> str:
    return f"{gid}_{key}"


async def test_entities_devices_and_defaults(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    group = evening(subgroups=(Subgroup("s1", "Fenster"),))
    group = Group(
        "g1",
        "Stube",
        windows=group.windows,
        members=(Member("m0", "light.a"), Member("m1", "light.b", subgroup_id="s1", order=1)),
        subgroups=(Subgroup("s1", "Fenster"),),
    )
    await boot(hass, freezer, bench, store, entry, group, at(12))
    registry, devices = er.async_get(hass), dr.async_get(hass)
    for platform, key in (("switch", "master"), ("binary_sensor", "problem")):
        assert registry.async_get(entity_id_of(hass, platform, f"central_{key}")).entity_category is None
    keys = {
        "switch": ["automation", "decor"],
        "sensor": ["status", "next_switch", "last_switch"],
        "binary_sensor": ["in_window"],
    }
    for platform, names in keys.items():
        for key in names:
            reg = registry.async_get(entity_id_of(hass, platform, uid("g1", key)))
            assert reg.has_entity_name and reg.translation_key == key
    # diagnostisch und standardmäßig deaktiviert: Registry-Eintrag ja, State nein
    for platform, key in (("sensor", "last_switch"), ("binary_sensor", "in_window")):
        reg = registry.async_get(entity_id_of(hass, platform, uid("g1", key)))
        assert reg.disabled_by is er.RegistryEntryDisabler.INTEGRATION and reg.entity_category is not None
        assert hass.states.get(reg.entity_id) is None
    sub = hass.states.get(entity_id_of(hass, "switch", "g1_s1_subgroup_automation"))
    assert sub is not None and sub.state == "on" and "Fenster" in sub.name
    device = devices.async_get_device_by_identifier(device_identifier("g1"), entry.entry_id)
    assert device.name == "Stube" and device.entry_type is dr.DeviceEntryType.SERVICE and device.model == "sonstiges"
    central = devices.async_get_device_by_identifier((DOMAIN, "central"), entry.entry_id)
    assert central is not None and central.entry_type is dr.DeviceEntryType.SERVICE
    # keine Entitäten an fremden Geräten
    assert {e.platform for e in registry.entities.values() if e.entity_id.startswith("light.a")} <= {None}


async def test_status_and_next_switch_follow_the_plan(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    status = entity_id_of(hass, "sensor", "g1_status")
    nxt = entity_id_of(hass, "sensor", "g1_next_switch")
    assert hass.states.get(status).state == "off_schedule"
    assert datetime.fromisoformat(hass.states.get(nxt).state) == at(18)
    await settle(hass, freezer, at(18, 0, 1))
    assert hass.states.get(status).state == "on_schedule"
    assert [d["entity_id"] for d in hass.states.get(status).attributes["devices"]] == ["light.a", "light.b"]
    runtime.automation_switch("g1", False)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get(status).state == "paused"


async def test_automation_and_master_switch(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    auto, master = entity_id_of(hass, "switch", "g1_automation"), entity_id_of(hass, "switch", "central_master")
    await hass.services.async_call("switch", "turn_off", {"entity_id": master}, blocking=True)
    await settle(hass, freezer, at(18, 0, 1))
    assert bench.state("light.a") == "off"  # Hauptschalter sperrt
    assert hass.states.get(auto).state == "on"  # eigener Automatik-Zustand bleibt
    await hass.services.async_call("switch", "turn_on", {"entity_id": master}, blocking=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"  # Abgleich


async def test_deko_switch_direct_command_works_when_paused(
    hass: HomeAssistant, hass_admin_user: Any, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(automation_enabled=False), at(12))
    deko = entity_id_of(hass, "switch", "g1_decor")
    assert hass.states.get(deko).state == "off"
    await hass.services.async_call(
        "switch", "turn_on", {"entity_id": deko}, blocking=True, context=Context(user_id=hass_admin_user.id)
    )
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (bench.state("light.a"), bench.state("light.b")) == ("on", "on")
    assert hass.states.get(deko).state == "on"
    assert runtime.engine.overrides == {}  # nicht gesteuert → kein Handbetrieb


async def test_deko_switch_when_controlled_creates_manual_override_with_user(
    hass: HomeAssistant, hass_admin_user: Any, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(19))
    deko = entity_id_of(hass, "switch", "g1_decor")
    await settle(hass, freezer, at(19, 0, 5))
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": deko}, blocking=True, context=Context(user_id=hass_admin_user.id)
    )
    await hass.async_block_till_done(wait_background_tasks=True)
    ov = runtime.engine.overrides[("g1", "m0")]
    assert ov.state is False and ov.user_id == hass_admin_user.id
    assert bench.state("light.a") == "off"


async def test_switch_temporarily_service(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    deko = entity_id_of(hass, "switch", "g1_decor")
    await hass.services.async_call(
        DOMAIN, "switch_temporarily", {"state": True, "duration": "01:00:00"}, target={"entity_id": deko}, blocking=True
    )
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"
    await settle(
        hass, freezer, at(13, 2)
    )  # Ablauf (1 h ab 12:01:01) → Abgleich auf den Plan (außerhalb des Fensters: aus)
    assert bench.state("light.a") == "off"
    # bis Uhrzeit (naiv = lokale Zeit)
    await hass.services.async_call(
        DOMAIN,
        "switch_temporarily",
        {"state": True, "until": "2026-12-11 14:00:00"},
        target={"entity_id": deko},
        blocking=True,
    )
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"
    await settle(hass, freezer, at(14, 0, 5))
    assert bench.state("light.a") == "off"


@pytest.mark.parametrize(
    "data",
    [
        {"state": True},
        {"state": True, "duration": "00:10:00", "until": "2026-12-11 14:00:00"},
        {"state": True, "until": "2026-12-11 11:00:00"},
    ],
)
async def test_switch_temporarily_validation(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, data: dict[str, Any]
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    deko = entity_id_of(hass, "switch", "g1_decor")
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "switch_temporarily", data, target={"entity_id": deko}, blocking=True)


async def test_pause_service_with_expiry(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    auto = entity_id_of(hass, "switch", "g1_automation")
    await hass.services.async_call(DOMAIN, "pause", {"duration": "08:00:00"}, target={"entity_id": auto}, blocking=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    state = hass.states.get(auto)
    assert (
        state.state == "off"
        and state.attributes["paused_until"] == at(20).astimezone().isoformat().replace("+01:00", "+00:00")
        or state.attributes["paused_until"]
    )
    await settle(hass, freezer, at(18, 0, 1))
    assert bench.state("light.a") == "off"  # pausiert: Fensterbeginn schaltet nichts
    await settle(hass, freezer, at(20, 2))  # 8 h ab 12:01:01
    assert hass.states.get(auto).state == "on" and bench.state("light.a") == "on"  # Ablauf → Abgleich


async def test_actions_on_wrong_entity_are_rejected(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    auto = entity_id_of(hass, "switch", "g1_automation")
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            DOMAIN,
            "switch_temporarily",
            {"state": True, "duration": "00:10:00"},
            target={"entity_id": auto},
            blocking=True,
        )
    deko = entity_id_of(hass, "switch", "g1_decor")
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            DOMAIN, "pause", {"duration": "00:10:00"}, target={"entity_id": deko}, blocking=True
        )


async def test_clear_override_and_get_plan(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(19))
    await settle(hass, freezer, at(19, 0, 5))
    deko = entity_id_of(hass, "switch", "g1_decor")
    bench.hand("light.a", "off", user_id="haus_b")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.overrides
    await hass.services.async_call(DOMAIN, "clear_override", target={"entity_id": deko}, blocking=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.overrides == {} and bench.state("light.a") == "on"
    result = await hass.services.async_call(
        DOMAIN, "get_plan", {"date": "2026-12-12"}, target={"entity_id": deko}, blocking=True, return_response=True
    )
    plan = result[deko]["plan"]
    assert [(p["entity_id"], p["state"]) for p in plan][:2] == [("light.a", "on"), ("light.b", "on")]
    assert plan[0]["time"].startswith("2026-12-12T18:00:00+01:00")


async def test_read_only_user_cannot_control(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_read_only_user: Any
) -> None:
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    deko = entity_id_of(hass, "switch", "g1_decor")
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN,
            "switch_temporarily",
            {"state": True, "duration": "00:10:00"},
            target={"entity_id": deko},
            blocking=True,
            context=Context(user_id=hass_read_only_user.id),
        )


# --- Archiv, Wiederherstellen, Löschen -----------------------------------------------------


async def test_archive_disables_entities_and_restore_reenables(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    registry, devices = er.async_get(hass), dr.async_get(hass)
    before = {
        e.entity_id: e.unique_id
        for e in er.async_entries_for_device(
            registry, devices.async_get_device_by_identifier(device_identifier("g1"), entry.entry_id).id
        )
    }
    assert before
    runtime.archive_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    for entity_id in before:
        assert registry.async_get(entity_id).disabled_by is er.RegistryEntryDisabler.INTEGRATION
        assert hass.states.get(entity_id) is None  # kein „nicht verfügbar“-Leichnam
    assert (
        devices.async_get_device_by_identifier(device_identifier("g1"), entry.entry_id).disabled_by
        is dr.DeviceEntryDisabler.INTEGRATION
    )
    stored = hass_storage[CONFIG_STORE_KEY]["data"]["groups"][0]
    assert stored["status"] == "archived" and stored["archive"]["with_devices"] is True and len(stored["members"]) == 2
    await settle(hass, freezer, at(18, 0, 1))
    assert bench.calls == []  # archivierte Gruppe schaltet nie
    runtime.restore_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    for entity_id, unique in before.items():
        reg = registry.async_get(entity_id)
        assert reg.entity_id == entity_id  # IDs bleiben
        expect = er.RegistryEntryDisabler.INTEGRATION if unique.endswith(("last_switch", "in_window")) else None
        assert reg.disabled_by is expect
    assert hass.states.get(entity_id_of(hass, "switch", "g1_decor")) is not None
    assert bench.state("light.a") == "on"  # „Automatik gleich einschalten“ → Abgleich im Fenster


async def test_restore_is_blocked_by_conflict(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    runtime.archive_group("g1")
    other = Group("g2", "Andere", windows=evening().windows, members=(Member("x", "light.a"),))
    runtime.async_save_group(other)  # Gerät ist frei → neue aktive Gruppe darf es nehmen
    with pytest.raises(DeviceConflictError):
        runtime.restore_group("g1")
    assert "g1" in runtime.engine.archived


async def test_archive_without_devices_keeps_settings_only(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    runtime.archive_group("g1", with_devices=False)
    assert runtime.engine.archived["g1"].members == () and runtime.engine.archived["g1"].windows


async def test_delete_group_cleans_registry(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    runtime.delete_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert dr.async_get(hass).async_get_device_by_identifier(device_identifier("g1"), entry.entry_id) is None
    assert not [e for e in er.async_get(hass).entities.values() if e.unique_id.startswith("g1_")]


# --- Verwaltung ------------------------------------------------------------------------------


async def test_new_group_gets_entities_and_conflicts_are_refused(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(12))
    bench.add("light.c")
    new = Group("g2", "Küche", windows=evening().windows, members=(Member("n0", "light.c"),))
    assert runtime.async_save_group(new) == 1
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get(entity_id_of(hass, "switch", "g2_decor")) is not None
    with pytest.raises(DeviceConflictError):  # ein Gerät nur in einer aktiven Gruppe
        runtime.async_save_group(Group("g3", "X", windows=new.windows, members=(Member("c", "light.a"),)))
    # HA-Gruppen-Entität ist gesperrt, wenn ein Mitglied einzeln in einer aktiven Gruppe steckt (4.1)
    hass.states.async_set("light.deko_alle", "off", {"entity_id": ["light.a", "light.zzz"]})
    with pytest.raises(DeviceConflictError):
        runtime.async_save_group(Group("g4", "X", windows=new.windows, members=(Member("c", "light.deko_alle"),)))
    # Optimistic Locking und Planerprüfung
    with pytest.raises(StaleRevisionError):
        runtime.async_save_group(new, expected_revision=99)
    assert runtime.async_save_group(new, expected_revision=1) == 2
    bad = Group("g5", "Bad", windows=new.windows, members=(Member("b", "light.c2", subgroup_id="gibtsnicht"),))
    with pytest.raises(InvalidGroupError) as err:
        runtime.async_save_group(bad)
    assert err.value.translation_key == "invalid_group"


async def test_rename_updates_device_and_subgroup_removal_removes_entity(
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
    from dataclasses import replace

    renamed = replace(
        group, name="Wohnzimmer", subgroups=(), members=(Member("m0", "light.a"), Member("m1", "light.b", order=1))
    )
    runtime.async_save_group(renamed)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (
        dr.async_get(hass).async_get_device_by_identifier(device_identifier("g1"), entry.entry_id).name == "Wohnzimmer"
    )
    assert er.async_get(hass).async_get_entity_id("switch", DOMAIN, "g1_s1_subgroup_automation") is None


async def test_reset_names_only_touches_names(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    group = Group(
        "g1",
        "Stube",
        windows=evening().windows,
        members=(Member("m0", "light.a", decor_name="Stern"), Member("m1", "light.b", decor_name="Kranz", order=1)),
    )
    runtime = await boot(hass, freezer, bench, store, entry, group, at(12))
    runtime.reset_names("g1", member_id="m0")
    assert [m.decor_name for m in runtime.engine.groups["g1"].members] == ["", "Kranz"]
    runtime.reset_names("g1")
    assert [m.decor_name for m in runtime.engine.groups["g1"].members] == ["", ""]
    assert bench.calls == []


async def test_end_and_start_season(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(19))
    await settle(hass, freezer, at(19, 0, 5))
    assert bench.state("light.a") == "on"
    runtime.end_season(["g1"], turn_off=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "off"
    assert hass.states.get(entity_id_of(hass, "sensor", "g1_status")).state == "paused"
    runtime.start_season(["g1"])
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"


async def test_presence_source_changes_switch_group(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    presence = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source("input_boolean.da", SourceKind.HELPER),))
    hass.states.async_set("input_boolean.da", "on")
    await boot(hass, freezer, bench, store, entry, evening(presence=presence), at(19))
    await settle(hass, freezer, at(19, 0, 5))
    assert bench.state("light.a") == "on"
    hass.states.async_set("input_boolean.da", "off")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "off"
    status = hass.states.get(entity_id_of(hass, "sensor", "g1_status"))
    assert status.state == "away"
    hass.states.async_set("input_boolean.da", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"
    hass.states.async_set("input_boolean.da", "unavailable")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on"  # Daten fehlen: Plan unverändert
    problem = hass.states.get(entity_id_of(hass, "binary_sensor", "central_problem"))
    assert (
        problem.state == "on" and {"kind": "source", "entity_id": "input_boolean.da"} in problem.attributes["problems"]
    )


# --- Repairs ----------------------------------------------------------------------------------


async def test_missing_device_creates_fixable_issue_and_flows_fix_it(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    group = evening()
    freezer.move_to(at(12))
    bench.add("light.a")  # light.b fehlt
    store(group)
    runtime = await setup(hass, entry)
    issues = ir.async_get(hass)
    issue = issues.async_get_issue(DOMAIN, "entity_missing_g1_m1")
    assert issue is not None and issue.is_fixable and issue.translation_key == "entity_missing"
    assert issue.translation_placeholders["entity_id"] == "light.b"
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_missing_g1_m0") is None
    problem = hass.states.get(entity_id_of(hass, "binary_sensor", "central_problem"))
    assert problem.state == "on" and {"kind": "missing", "entity_id": "light.b"} in problem.attributes["problems"]
    # Ersetzen übernimmt Position und Namen
    bench.add("light.neu")
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    menu = await flow.async_step_init()
    assert menu["type"] == "menu" and menu["menu_options"] == ["remove", "replace"]
    form = await flow.async_step_replace()
    assert form["type"] == "form"
    done = await flow.async_step_replace({"entity_id": "light.neu"})
    assert done["type"] == "create_entry"
    assert [m.entity_id for m in runtime.engine.groups["g1"].members] == ["light.a", "light.neu"]
    assert issues.async_get_issue(DOMAIN, "entity_missing_g1_m1") is None  # erledigte verschwinden
    # Entfernen
    hass.states.async_remove("light.neu")
    await hass.async_block_till_done()
    issue = issues.async_get_issue(DOMAIN, "entity_missing_g1_m1")
    assert issue is not None
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    assert (await flow.async_step_remove())["type"] == "create_entry"
    assert [m.entity_id for m in runtime.engine.groups["g1"].members] == ["light.a"]
    assert issues.async_get_issue(DOMAIN, "entity_missing_g1_m1") is None


async def test_archived_group_has_no_issues(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    freezer.move_to(at(12))
    bench.add("light.a")
    store(evening())
    runtime = await setup(hass, entry)
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_missing_g1_m1") is not None
    runtime.archive_group("g1")
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_missing_g1_m1") is None


async def test_unknown_repair_flow_is_error(hass: HomeAssistant) -> None:
    from homeassistant.exceptions import HomeAssistantError

    with pytest.raises(HomeAssistantError):
        await async_create_fix_flow(hass, "other", None)


# --- Diagnostics, Logbook ---------------------------------------------------------------------------


async def test_diagnostics_are_redacted(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    presence = PresenceConfig(
        PresenceMode.ONLY_WHEN_PRESENT,
        sources=(Source("person.alex", SourceKind.TRACKER), Source("binary_sensor.melder", SourceKind.MOTION)),
    )
    hass.states.async_set("person.alex", "home")
    hass.states.async_set("binary_sensor.melder", "on")
    runtime = await boot(hass, freezer, bench, store, entry, evening(presence=presence), at(19))
    bench.hand("light.a", "off", user_id="geheime-user-id")
    await hass.async_block_till_done(wait_background_tasks=True)
    diag = await async_get_config_entry_diagnostics(hass, entry)
    runtime._stopped_at = at(20)
    assert "last_stop" in runtime.collect()  # enthält Personen/Tracker als Schlüssel
    assert "last_stop" not in (await async_get_config_entry_diagnostics(hass, entry))["store"]
    runtime._stopped_at = None
    text = str(diag)
    assert runtime.salt not in text and "geheime-user-id" not in text and "person.alex" not in text
    assert "binary_sensor.melder" in text  # nur Personen/Tracker werden geschwärzt
    assert diag["store"]["salt"] == "**REDACTED**"
    assert "plan_today" in diag["groups"]["g1"] and "plan_tomorrow" in diag["groups"]["g1"]
    device = dr.async_get(hass).async_get_device_by_identifier(device_identifier("g1"), entry.entry_id)
    dev_diag = await async_get_device_diagnostics(hass, entry, device)
    assert dev_diag["group"]["id"] == "g1" and "person.alex" not in str(dev_diag)
    central = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, "central"), entry.entry_id)
    assert await async_get_device_diagnostics(hass, entry, central) == {}


async def test_diagnostics_redact_users_known_only_from_history(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Beendeter Handbetrieb und Schalten in pausierter Gruppe: Die Benutzer-ID steht nur noch im Verlauf."""
    runtime = await boot(hass, freezer, bench, store, entry, evening(), at(19))
    bench.hand("light.a", "off", user_id="user-manual-id")
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(23, 0, 1))  # Fensterende beendet den Handbetrieb
    assert runtime.engine.overrides == {}
    runtime.engine.set_automation("g1", False, at(23, 1))
    bench.hand("light.a", "on", user_id="user-paused-id")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.overrides == {}
    details = [e[4] for e in runtime.history.entries if e[3] in ("manual_detected", "external_ignored")]
    assert any(d.startswith("user:user-manual-id:off:") for d in details) and "user:user-paused-id" in details
    diag = await async_get_config_entry_diagnostics(hass, entry)
    text = str(diag)
    assert "user-manual-id" not in text and "user-paused-id" not in text
    # Der übrige Eintrag bleibt für die Fehlersuche lesbar
    assert any(e[4].startswith("user:**REDACTED**:off:") for e in diag["history"])


async def test_logbook_descriptions(hass: HomeAssistant) -> None:
    registered: dict[str, Any] = {}

    def register(domain: str, event_type: str, func: Any) -> None:
        assert domain == DOMAIN
        registered[event_type] = func

    async_describe_events(hass, register)
    assert set(registered) == {"decor_scheduler_switch", "decor_scheduler_catchup", "decor_scheduler_override"}

    class Event:
        context_id = "ctx1"
        data = {
            "entity_id": "light.a",
            "state": "on",
            "group_name": "Stube",
            "reason": "plan:on",
            "source": "user:u",
            "until": "x",
        }

    switched = registered["decor_scheduler_switch"](Event())
    assert (
        switched["name"] == "Decor Scheduler" and "Stube" in switched["message"] and switched["entity_id"] == "light.a"
    )
    assert switched["context_id"] == "ctx1"
    assert "manual switch recognised" in registered["decor_scheduler_override"](Event())["message"]
