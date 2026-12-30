"""WebSocket-API: Rundlauf des Dokuments mit allen Feldern, Fehlerpfade, archivierte Gruppen, Abo-Deltas."""

from __future__ import annotations

import copy
from datetime import time
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN
from custom_components.decor_scheduler.dates import FixedDate, MovableDate, Season
from custom_components.decor_scheduler.model import (
    BeforeEnd,
    EdgeSpec,
    FixedTime,
    Group,
    Interval,
    Member,
    Occasion,
    Order,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
    Subgroup,
    SunTime,
    Window,
)
from tests.conftest import ft
from tests.ha.conftest import Bench, setup
from tests.ha.test_websocket_api import evening
from tests.ha.wsutil import Call, at, fail, ok

_ = (DOMAIN,)


def rich_group() -> Group:
    """Gruppe mit jedem Feld des Dokuments (Untergruppe, Saison, Zufallsmuster, Anwesenheit mit Quellen)."""
    return Group(
        "rich",
        "Reich",
        Occasion.CHRISTMAS,
        windows=(
            Window(
                "a", EdgeSpec(SunTime("sunset", -30), not_before=time(15, 0)), EdgeSpec(FixedTime(time(1, 0))), True
            ),
            Window(
                "b",
                EdgeSpec(FixedTime(time(5, 0))),
                EdgeSpec(SunTime("sunrise", 30), not_after=time(9, 0)),
                weekdays=frozenset({0, 1, 2}),
                label="Früh",
            ),
        ),
        season=Season(MovableDate("advent_1", 0), FixedDate(1, 6)),
        pattern=Pattern(
            StepPattern(Order.RANDOM, Interval.between(2, 9), 5),
            StepPattern(Order.SEQUENTIAL, Interval.fixed(3)),
            reverse_off=True,
        ),
        presence=PresenceConfig(
            PresenceMode.EARLY_OFF_WHEN_PRESENT,
            ft(22, 30),
            (Source("person.alex", SourceKind.TRACKER), Source("input_boolean.da", SourceKind.HELPER, None, False)),
        ),
        subgroups=(
            Subgroup(
                "s1",
                "Kind",
                excluded_windows=frozenset({"b"}),
                early_end={"a": BeforeEnd(60)},
                presence_mode="own",
                presence=PresenceConfig(
                    PresenceMode.ONLY_WHEN_PRESENT, None, (Source("binary_sensor.pir", SourceKind.MOTION, 30),)
                ),
            ),
            Subgroup("s2", "Aus", presence_mode="none", early_end={"b": ft(7)}),
        ),
        members=(Member("m0", "light.a", "Stern", None, 0), Member("m1", "light.b", "Kranz", "s1", 1)),
    )


@pytest.fixture
async def rt(hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry) -> Any:
    freezer.move_to(at(12))
    bench.add("light.a", "light.b", "light.c")
    hass.states.async_set("person.alex", "home")
    hass.states.async_set("binary_sensor.pir", "off")
    hass.states.async_set("input_boolean.da", "on")
    store(rich_group(), evening(("light.d",), gid="plain", name="Schlicht"))
    bench.add("light.d")
    return await setup(hass, entry)


async def test_document_round_trip_is_lossless_and_idempotent(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    original = copy.deepcopy(config)
    report = await ok(call, "config/validate", config=config, revision=config["revision"])
    assert report["valid"] and report["diff"] == [] and report["affected"] == []
    applied = await ok(call, "config/apply", config=config, revision=config["revision"])
    assert applied["changed"] is False and rt.revision == config["revision"]
    assert (await ok(call, "config/get")) == original
    rich = next(g for g in config["groups"] if g["id"] == "rich")
    assert rich["season"]["start"] == {"type": "movable", "anchor": "advent_1", "offset_days": 0}
    assert rich["subgroups"][0]["early_end"]["a"] == {"type": "before_end", "minutes": 60}
    assert rich["pattern"]["off"]["reverse"] is True and rich["pattern"]["on"]["interval"]["type"] == "random"


async def test_text_view_and_preview_cover_all_parts(rt: Any, call: Call) -> None:
    text = (await ok(call, "group/text", group_id="rich"))["text"]
    for part in (
        "season:",
        "subgroup Kind",
        "window Früh",
        "sunset-30min",
        "device light.b as 'Kranz' in s1",
        "presence:",
    ):
        assert part in text
    state = await ok(call, "state")
    assert state["groups"]["rich"]["automation"]["subgroups"] == {"s1": True, "s2": True}
    assert state["groups"]["rich"]["members"][1]["subgroup_id"] == "s1"


async def test_validate_reports_planner_errors_and_conflicts_with_paths(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    rich = next(g for g in config["groups"] if g["id"] == "rich")
    rich["subgroups"][0]["excluded_windows"] = ["gibtsnicht"]
    rich["presence"]["sources"] = []
    plain = next(g for g in config["groups"] if g["id"] == "plain")
    plain["members"].append({"id": "dup", "entity_id": "light.a"})  # steckt in „rich“
    report = await ok(call, "config/validate", config=config)
    codes = {(e["path"], e["code"].split(":")[0]) for e in report["errors"]}
    assert ("groups.rich.subgroups.s1", "unknown_window") in codes
    assert ("groups.rich.presence", "presence_without_source") in codes
    assert ("groups.rich.members.m0", "member_conflict") in codes
    assert await fail(call, "config/apply", config=config, revision=1) == "invalid_config"


async def test_validate_warns_but_stays_valid_and_apply_creates_new_group(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    new = copy.deepcopy(next(g for g in config["groups"] if g["id"] == "plain"))
    new.update(id="neu-1", name="Neu", members=[])
    new["windows"][0]["weekdays"] = [0]
    new["windows"][0]["end_next_day"] = False
    new["windows"][0]["end"] = {"type": "time", "time": "17:00"}  # Ende vor Beginn → entfällt an jedem Tag
    config["groups"].append(new)
    report = await ok(call, "config/validate", config=config)
    assert report["valid"] and any(w["code"] == "window_never_valid" for w in report["warnings"])
    assert report["schedule"]["neu-1"]["today"] == []
    await ok(call, "config/apply", config=config, revision=config["revision"])
    assert "neu-1" in rt.engine.groups
    config = await ok(call, "config/get")
    config["groups"] = [g for g in config["groups"] if g["id"] != "neu-1"]
    deleted = await ok(call, "config/apply", config=config, revision=rt.revision, delete_missing=True)
    assert deleted["removed_groups"] == ["neu-1"] and "neu-1" not in rt.engine.groups


async def test_unknown_ids_are_reported_per_command(rt: Any, call: Call) -> None:
    cases: list[tuple[str, dict[str, Any], str]] = [
        ("group/update", {"group": {"id": "x"}, "revision": 1}, "unknown_group"),
        ("group/duplicate", {"group_id": "x"}, "unknown_group"),
        ("group/save_template", {"group_id": "x", "name": "T"}, "unknown_group"),
        ("group/text", {"group_id": "x"}, "unknown_group"),
        ("group/restore", {"group_id": "x"}, "unknown_group"),
        ("group/archive", {"group_id": "x"}, "unknown_group"),
        ("member/add", {"group_id": "x", "entity_id": "light.c"}, "unknown_group"),
        ("member/add", {"group_id": "plain", "entity_id": "light.c", "subgroup_id": "x"}, "unknown_subgroup"),
        ("member/add", {"group_id": "plain", "entity_id": "light.d"}, "device_conflict"),  # schon in dieser Gruppe
        ("member/move", {"group_id": "x", "member_id": "m0", "target_group_id": "plain"}, "unknown_group"),
        ("member/move", {"group_id": "rich", "member_id": "zz", "target_group_id": "plain"}, "unknown_member"),
        (
            "member/move",
            {"group_id": "rich", "member_id": "m0", "target_group_id": "plain", "subgroup_id": "q"},
            "unknown_subgroup",
        ),
        ("member/set", {"group_id": "x", "member_id": "m0"}, "unknown_group"),
        ("member/set", {"group_id": "rich", "member_id": "zz"}, "unknown_member"),
        ("member/reorder", {"group_id": "x", "member_ids": []}, "unknown_group"),
        ("names/reset", {"group_id": "x"}, "unknown_group"),
        ("season/end", {"occasion": "weihnachten", "group_ids": ["x"]}, "unknown_group"),
        ("repairs/resolve", {"group_id": "x", "member_id": "m", "action": "remove"}, "unknown_member"),
        ("preview", {"group_id": "x"}, "unknown_group"),
        ("command/switch", {"group_id": "x", "state": True}, "unknown_group"),
        ("command/switch", {"group_id": "rich", "state": True, "subgroup_id": "q"}, "unknown_subgroup"),
        ("command/automation", {"group_id": "x", "enabled": True}, "unknown_group"),
        ("device/explain", {"entity_id": "light.gibtsnicht"}, ""),
    ]
    for name, payload, code in cases:
        if code:
            assert await fail(call, name, **payload) == code, name
        else:
            assert (await ok(call, name, **payload))["chains"] == []


async def test_archived_groups_cannot_be_edited_but_are_visible_and_deletable(rt: Any, call: Call) -> None:
    await ok(call, "group/archive", group_id="rich", with_devices=True)
    state = await ok(call, "state")
    archived = state["archived"]["rich"]
    assert archived["with_devices"] is True and len(archived["members"]) == 2 and archived["archived_at"]
    group_cfg = archived["config"]
    assert await fail(call, "group/update", group=group_cfg, revision=1) == "group_archived"
    config = await ok(call, "config/get")
    assert [g["id"] for g in config["archived"]] == ["rich"] and all(g["id"] != "rich" for g in config["groups"])
    config["groups"].append(group_cfg)  # Archiviertes über das Dokument ändern ist nicht möglich
    report = await ok(call, "config/validate", config=config)
    assert any(e["code"] == "group_archived" for e in report["errors"])
    assert "Reich" in (await ok(call, "group/text", group_id="rich"))["text"]
    assert (await ok(call, "group/duplicate", group_id="rich", name="Kopie"))["group_id"]
    found = (await ok(call, "device/search", query="Stern"))["results"]
    assert found[0]["assignments"][0]["archived"] is True and found[0]["line"] is None
    await ok(call, "member/set", group_id="plain", member_id="m0", decor_name="Z")
    dry = await ok(call, "names/reset", include_archived=True, dry_run=True)
    assert {n["decor_name"] for n in dry["names"]} == {"Stern", "Kranz", "Z"}
    await ok(call, "names/reset", include_archived=True)
    assert all(m.decor_name == "" for m in rt.engine.archived["rich"].members)
    await ok(call, "group/delete", group_id="rich")
    assert "rich" not in rt.engine.archived


async def test_failed_command_shows_in_member_view_and_problem(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    from tests.ha.conftest import settle

    await settle(hass, freezer, at(12, 1, 1))
    rt.engine.failed.add("light.d")  # nach den Wiederholungen (10 s, 60 s) meldet die Engine „fehlgeschlagen“
    state = await ok(call, "state")
    assert state["groups"]["plain"]["members"][0]["execution"] == "failed"
    assert {"kind": "failed", "entity_id": "light.d"} in state["problems"]
    assert state["groups"]["plain"]["status"] == "problem"


async def test_subscription_reports_removed_groups_and_global_changes(hass: HomeAssistant, rt: Any, call: Call) -> None:
    client = call.client  # type: ignore[attr-defined]
    await client.send_json({"id": 200, "type": f"{DOMAIN}/subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"]["type"] == "snapshot"
    rt.delete_group("plain")
    rt.master_switch(False)
    await hass.async_block_till_done(wait_background_tasks=True)
    seen: dict[str, Any] = {}
    while "removed_groups" not in seen or "master" not in seen:
        event = (await client.receive_json())["event"]
        seen.update(event)
    assert seen["removed_groups"] == ["plain"] and seen["master"] is False


async def test_search_matches_area_and_ha_group_blocking(hass: HomeAssistant, rt: Any, call: Call) -> None:
    area = ar.async_get(hass).async_create("Wohnzimmer")
    registry = er.async_get(hass)
    entry = registry.async_get_or_create("light", "demo", "wz1", suggested_object_id="wz")
    registry.async_update_entity(entry.entity_id, area_id=area.id)
    hass.states.async_set(entry.entity_id, "off")
    hass.states.async_set("light.gruppe", "off", {"entity_id": ["light.a", "light.c"]})
    by_area = (await ok(call, "device/search", query="wohnzimmer"))["results"]
    assert [r["entity_id"] for r in by_area] == ["light.wz"] and by_area[0]["area"] == "Wohnzimmer"
    group = next(
        r for r in (await ok(call, "device/search", query="gruppe"))["results"] if r["entity_id"] == "light.gruppe"
    )
    assert group["ha_group_members"] == ["light.a", "light.c"] and group["blocked_by_groups"] == ["rich"]


async def test_history_filters_by_group_and_days(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    from tests.ha.conftest import settle

    await settle(hass, freezer, at(12, 1, 5))
    await ok(call, "member/set", group_id="rich", member_id="m0", decor_name="X")
    only_rich = (await ok(call, "history/list", group_id="rich", days=1, config_only=True))["entries"]
    assert only_rich and all(e["group_id"] == "rich" and e["kind"] == "config" for e in only_rich)
    assert (await ok(call, "history/list", group_id="plain", config_only=True))["entries"] == []
    assert (await ok(call, "history/list", group_id="rich"))["entries"] == []  # keine Geräteereignisse


async def test_diagnostics_do_not_leak_config_snapshots(hass: HomeAssistant, rt: Any, call: Call) -> None:
    from custom_components.decor_scheduler.diagnostics import async_get_config_entry_diagnostics

    await ok(call, "member/set", group_id="rich", member_id="m0", decor_name="X")
    entry = hass.config_entries.async_loaded_entries(DOMAIN)[0]
    data = await async_get_config_entry_diagnostics(hass, entry)
    assert data["store"]["config_history"] and all("config" not in e for e in data["store"]["config_history"])
    assert "person.alex" not in str(data) and data["store"]["tour_seen"] == {"users": 0}


async def test_member_set_moves_between_subgroups_and_names_reset_scopes(rt: Any, call: Call) -> None:
    await ok(call, "member/set", group_id="rich", member_id="m0", subgroup_id="s1", decor_name="A")
    assert rt.engine.groups["rich"].member("m0").subgroup_id == "s1"
    await ok(call, "member/set", group_id="rich", member_id="m0", subgroup_id=None)
    assert rt.engine.groups["rich"].member("m0").subgroup_id is None
    dry_sub = await ok(call, "names/reset", group_id="rich", subgroup_id="s1", dry_run=True)
    assert [n["decor_name"] for n in dry_sub["names"]] == ["Kranz"]
    dry_main = await ok(call, "names/reset", group_id="rich", only_main=True, dry_run=True)
    assert [n["decor_name"] for n in dry_main["names"]] == ["A"]


async def test_history_stops_at_the_requested_age(rt: Any, call: Call) -> None:
    import time as _time

    rt.history.entries.insert(0, [_time.time() - 40 * 86400, "rich", "m0", "command", "on:old"])
    assert all(e["detail"] != "on:old" for e in (await ok(call, "history/list", days=30, limit=1000))["entries"])
    assert any(e["detail"] == "on:old" for e in (await ok(call, "history/list", limit=1000))["entries"])
    assert not (await ok(call, "device/history", entity_id="light.a", days=30))["entries"] or all(
        e["detail"] != "on:old" for e in (await ok(call, "device/history", entity_id="light.a", days=30))["entries"]
    )


async def test_admin_helpers_reject_unknown_groups_directly(rt: Any) -> None:
    from custom_components.decor_scheduler import admin
    from custom_components.decor_scheduler.runtime import DecorError

    with pytest.raises(DecorError):
        admin.season_end(rt, ["x"], turn_off=False, user_id=None)
    with pytest.raises(DecorError):
        admin.season_start(rt, ["x"], user_id=None)


async def test_commands_fail_cleanly_when_unloaded_and_subscriptions_end(
    hass: HomeAssistant, entry: MockConfigEntry, rt: Any, call: Call
) -> None:
    client = call.client  # type: ignore[attr-defined]
    assert await ok(call, "subscribe") is None
    assert (await client.receive_json())["event"]["type"] == "snapshot"
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    # Beim Entladen endet das Abo sofort (keine hängenden Listener, die die alte Runtime festhalten)
    assert (await client.receive_json())["event"] == {"type": "closed"}
    assert await fail(call, "state") == "not_loaded"
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    entry.runtime_data.master_switch(False)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (await ok(call, "state"))["master"] is False


async def test_history_templates_and_tour_survive_a_restart(
    hass: HomeAssistant, entry: MockConfigEntry, rt: Any, call: Call
) -> None:
    await ok(call, "member/set", group_id="rich", member_id="m0", decor_name="Neu")
    await ok(call, "group/save_template", group_id="rich", name="Meine")
    await ok(call, "settings/tour", seen=True)
    revision, history = rt.revision, copy.deepcopy(rt.config_history)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    again = entry.runtime_data
    assert again.revision == revision and again.config_history == history
    assert [t["name"] for t in again.templates] == ["Meine"] and again.tour_seen
    assert again.last_doc == again.snapshot_doc()  # kein Phantom-Eintrag nach dem Neustart
    assert again.commit_config("noop") is False


async def test_offline_gap_survives_reload(hass: HomeAssistant, freezer: Any, entry: MockConfigEntry, rt: Any) -> None:
    from homeassistant.const import EVENT_HOMEASSISTANT_STOP

    assert not rt.history.gaps(at(12), 1)
    freezer.move_to(at(13))
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.history.entries[-1][3] == "ha_stop"
    assert await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(at(15))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert entry.runtime_data.history.gaps(at(15), 1) == [
        {"start": at(13).timestamp(), "end": at(15).timestamp(), "kind": "offline"}
    ]


async def test_registry_rename_after_move_is_searchable(hass: HomeAssistant, rt: Any, call: Call) -> None:
    registry = er.async_get(hass)
    entity = registry.async_get_or_create("light", "demo", "deko", suggested_object_id="registered")
    hass.states.async_set(entity.entity_id, "off")
    added = await ok(call, "member/add", group_id="rich", entity_id=entity.entity_id, decor_name="Polarlicht")
    moved = await ok(call, "member/move", group_id="rich", member_id=added["member_id"], target_group_id="plain")
    registry.async_update_entity(entity.entity_id, new_entity_id="light.neu")
    await hass.async_block_till_done(wait_background_tasks=True)
    hits = (await ok(call, "device/search", query="Polarlicht"))["results"]
    assert [r["entity_id"] for r in hits] == ["light.neu"]
    assert [(a["group_id"], a["member_id"]) for a in hits[0]["assignments"]] == [("plain", moved["member_id"])]


async def test_automation_hold_says_why_nothing_is_controlled(rt: Any, call: Call, freezer: Any) -> None:
    async def hold(gid: str) -> str | None:
        return (await ok(call, "state"))["groups"][gid]["automation"]["hold"]

    assert (await hold("rich"), await hold("plain")) == (None, None)

    # Eine pausierte Untergruppe hält die Gruppe nicht an, solange der Hauptteil gesteuert wird
    await ok(call, "command/automation", group_id="rich", enabled=False, subgroup_id="s1")
    assert await hold("rich") is None
    await ok(call, "member/set", group_id="rich", member_id="m0", subgroup_id="s1")
    assert await hold("rich") == "subgroup_paused"  # jetzt stecken alle Geräte in der pausierten Untergruppe
    await ok(call, "command/automation", group_id="rich", enabled=True, subgroup_id="s1")
    assert await hold("rich") is None

    # Vorübergehend und Handbetrieb überschreiben die Automatik, halten sie aber nicht an
    await ok(call, "command/temporary", group_id="plain", state=True, duration_s=3600)
    assert await hold("plain") is None
    await ok(call, "command/pause", group_id="plain", duration_s=3600)
    assert await hold("plain") == "paused_until"
    await ok(call, "command/automation", group_id="plain", enabled=False)
    assert await hold("plain") == "paused"
    await ok(call, "command/master", enabled=False)
    assert (await hold("rich"), await hold("plain")) == ("master_off", "master_off")
    await ok(call, "command/master", enabled=True)
    assert (await hold("rich"), await hold("plain")) == (None, "paused")

    freezer.move_to(at(12, day=11).replace(year=2027, month=2))  # Saison endet am 06.01.
    assert await hold("rich") == "off_season"
    await ok(call, "command/automation", group_id="rich", enabled=False, subgroup_id="s1")
    assert await hold("rich") == "off_season"  # der Grund, der für alle gilt, unabhängig von der Reihenfolge der Geräte


async def test_automation_hold_ignores_missing_devices(rt: Any, call: Call) -> None:
    """Das fehlende Gerät des Hauptteils steuert niemand, das vorhandene steckt in der pausierten Untergruppe."""
    await ok(call, "command/automation", group_id="rich", enabled=False, subgroup_id="s1")
    rt.engine.set_device("light.a", None, exists=False)
    group = (await ok(call, "state"))["groups"]["rich"]
    assert [m["decision"]["code"] for m in group["members"]] == ["missing", "not_controlled"]
    assert group["automation"]["hold"] == "subgroup_paused"


async def test_automation_hold_of_an_empty_group(rt: Any, call: Call) -> None:
    created = await ok(call, "group/create", name="Leer", occasion="winter")
    group = (await ok(call, "state"))["groups"][created["group_id"]]
    assert group["members"] == [] and group["automation"]["hold"] is None
    await ok(call, "command/automation", group_id=created["group_id"], enabled=False)
    assert (await ok(call, "state"))["groups"][created["group_id"]]["automation"]["hold"] == "paused"


async def test_ignored_subgroup_rules_through_the_api(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    rich = next(g for g in config["groups"] if g["id"] == "rich")
    assert all("rules_enabled" not in s for s in rich["subgroups"])
    before = copy.deepcopy(rich)
    revision = (await ok(call, "state"))["groups"]["rich"]["revision"]

    rich["subgroups"][0]["rules_enabled"] = False
    await ok(call, "group/update", group=rich, revision=revision)
    state = (await ok(call, "state"))["groups"]["rich"]
    assert [s.get("rules_enabled") for s in state["config"]["subgroups"]] == [False, None]
    assert state["automation"]["subgroups"] == {"s1": True, "s2": True}  # die Automatik bleibt davon unberührt
    assert state["config"]["subgroups"][0]["early_end"] == before["subgroups"][0]["early_end"]
    assert "subgroup Kind: presence=own, early_end=['a'] (rules ignored)" in (
        await ok(call, "group/text", group_id="rich")
    )["text"].replace("  ", "")

    # Rückgängig stellt die Regeln wieder her
    entries = (await ok(call, "config/history"))["entries"]
    baseline = next(e for e in entries if e["action"] == "baseline")
    await ok(call, "config/restore", history_id=baseline["id"], revision=rt.revision, dry_run=False)
    assert rt.engine.groups["rich"].subgroups[0].rules_enabled is True


async def test_rules_enabled_must_be_a_boolean(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    next(g for g in config["groups"] if g["id"] == "rich")["subgroups"][0]["rules_enabled"] = "nein"
    report = await ok(call, "config/validate", config=config)
    assert not report["valid"] and any("rules_enabled" in e["path"] for e in report["errors"])


async def test_stored_data_stays_readable_for_older_versions(
    hass: HomeAssistant, rt: Any, call: Call, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    """Das neue Feld steht nur in der Datei, wenn es benutzt wird; sonst könnte 1.2.0 sie nicht mehr laden."""

    async def stored() -> list[Any]:
        assert await hass.config_entries.async_unload(entry.entry_id)
        rich = next(g for g in hass_storage[CONFIG_STORE_KEY]["data"]["groups"] if g["id"] == "rich")
        return [s.get("rules_enabled", "fehlt") for s in rich["subgroups"]]

    config = await ok(call, "config/get")
    rich = next(g for g in config["groups"] if g["id"] == "rich")
    rich["name"] = "Neu"
    await ok(call, "group/update", group=rich, revision=1)
    assert await stored() == ["fehlt", "fehlt"]

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    rich["subgroups"][1]["rules_enabled"] = False
    await ok(call, "group/update", group=rich, revision=2)
    assert await stored() == ["fehlt", False]
