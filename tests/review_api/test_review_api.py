"""Unabhängige Prüfung WebSocket-API / Konfiguration / Datenhaltung.

Tests, die einen Befund belegen, sind ROT, solange der Fehler besteht (Assertion = Soll laut Spezifikation/Doku).
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.const import DOMAIN, HISTORY_PER_DEVICE, HISTORY_TOTAL
from custom_components.decor_scheduler.engine import LogEntry
from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.store import HistoryStore
from tests.conftest import ft, members, win
from tests.ha.conftest import Bench, settle, setup
from tests.ha.wsutil import Call, at, fail, ok


def evening(entities: tuple[str, ...] = ("light.a", "light.b"), gid: str = "g1", name: str = "Stube") -> Group:
    return Group(gid, name, windows=(win("abend", ft(18), ft(23)),), members=members(*entities))


@pytest.fixture
async def rt(hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry) -> Any:
    freezer.move_to(at(12))
    bench.add("light.a", "light.b", "light.c", "light.d")
    store(evening(), evening(("light.d",), gid="g2", name="Flur"))
    runtime = await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    return runtime


def group_rev(state: dict[str, Any], gid: str) -> int:
    return int(state["groups"][gid]["revision"])


# --- Eingabevalidierung: Gerätedomäne (4.1) --------------------------------------------------


async def test_member_add_rejects_non_switch_light_entity(hass: HomeAssistant, rt: Any, call: Call) -> None:
    """4.1: auswählbar sind nur switch.* und light.*."""
    hass.states.async_set("sensor.temperatur", "21")
    msg = await call("member/add", group_id="g1", entity_id="sensor.temperatur")
    assert not msg["success"], msg
    assert all(m.entity_id != "sensor.temperatur" for m in rt.engine.groups["g1"].members)


async def test_member_add_rejects_own_integration_entity(hass: HomeAssistant, rt: Any, call: Call) -> None:
    """4.1: eigene Entitäten der Integration sind nicht auswählbar (sonst steuert die Gruppe ihren eigenen Schalter)."""
    own = sorted(
        e.entity_id for e in er.async_get(hass).entities.values() if e.platform == DOMAIN and e.domain == "switch"
    )
    assert own
    msg = await call("member/add", group_id="g2", entity_id=own[0])
    assert not msg["success"], msg


async def test_config_apply_rejects_malformed_entity_id(rt: Any, call: Call) -> None:
    doc = await ok(call, "config/get")
    doc["groups"][0]["members"].append({"id": "mx", "entity_id": "kein entity"})
    report = await ok(call, "config/validate", config=doc, revision=doc["revision"])
    assert not report["valid"], report


# --- Eingabevalidierung: definierte Fehlercodes statt Exceptions -----------------------------


async def test_group_update_with_wrong_id_type_gives_defined_error(rt: Any, call: Call) -> None:
    msg = await call("group/update", group={"id": ["g1"]}, revision=1)
    assert not msg["success"]
    assert msg["error"]["code"] != "unknown_error", msg


async def test_member_remove_unknown_member_is_an_error_and_changes_nothing(rt: Any, call: Call) -> None:
    before_state = await ok(call, "state")
    msg = await call("member/remove", group_id="g1", member_id="gibtsnicht")
    after_state = await ok(call, "state")
    assert group_rev(after_state, "g1") == group_rev(before_state, "g1"), "Gruppen-Revision ohne Änderung erhöht"
    assert not msg["success"] and msg["error"]["code"] == "unknown_member", msg


async def test_group_name_limits_are_the_same_on_every_path(rt: Any, call: Call) -> None:
    """group/create begrenzt den Namen auf 1–80 Zeichen; config/apply und group/update sollten dasselbe tun."""
    assert await fail(call, "group/create", name="x" * 81, occasion="sonstiges") == "invalid_format"
    doc = await ok(call, "config/get")
    doc["groups"][0]["name"] = ""
    report = await ok(call, "config/validate", config=doc, revision=doc["revision"])
    assert not report["valid"], "leerer Gruppenname wird über config/apply angenommen"


# --- Optimistisches Locking -------------------------------------------------------------------


async def test_names_reset_bumps_group_revision(rt: Any, call: Call) -> None:
    """names/reset ändert Konfiguration der Gruppe → ein alter group/update-Stand muss stale sein."""
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="Stern")
    state = await ok(call, "state")
    old_doc, old_rev = state["groups"]["g1"]["config"], group_rev(state, "g1")
    await ok(call, "names/reset", group_id="g1")
    assert rt.engine.groups["g1"].member("m0").decor_name == ""
    msg = await call("group/update", group=old_doc, revision=old_rev)
    assert not msg["success"] and msg["error"]["code"] == "stale_revision", (
        "veralteter Gruppenstand überschreibt das Zurücksetzen der Deko-Namen ohne stale_revision"
    )


async def test_season_end_bumps_group_revision(rt: Any, call: Call) -> None:
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="Stern")
    state = await ok(call, "state")
    old_doc, old_rev = state["groups"]["g1"]["config"], group_rev(state, "g1")
    await ok(call, "season/end", occasion=state["groups"]["g1"]["occasion"], group_ids=["g1"])
    msg = await call("group/update", group=old_doc, revision=old_rev)
    assert not msg["success"] and msg["error"]["code"] == "stale_revision", msg


async def test_registry_rename_is_a_configuration_change(hass: HomeAssistant, rt: Any, call: Call) -> None:
    """Rename über die Registry ändert das Dokument (entity_id) – ohne neue Revision spielt ein alter
    config/apply-Stand die alte, nicht mehr existierende Entity-ID zurück (Gerät verloren)."""
    registry = er.async_get(hass)
    entity = registry.async_get_or_create("light", "demo", "deko1", suggested_object_id="alt")
    hass.states.async_set(entity.entity_id, "off")
    await ok(call, "member/add", group_id="g2", entity_id=entity.entity_id)
    doc = await ok(call, "config/get")
    registry.async_update_entity(entity.entity_id, new_entity_id="light.neu")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert any(m.entity_id == "light.neu" for m in rt.engine.groups["g2"].members)
    # ein Client mit dem Stand von vorher ändert nur eine Kleinigkeit
    for g in doc["groups"]:
        if g["id"] == "g1":
            g["name"] = "Stube 2"
    msg = await call("config/apply", config=doc, revision=doc["revision"])
    if msg["success"]:
        ids = {m.entity_id for m in rt.engine.groups["g2"].members}
        assert "light.neu" in ids, f"Rename durch alten Stand zurückgedreht: {ids}"
    else:
        assert msg["error"]["code"] == "stale_revision"


# --- Diagnose ohne private Daten ---------------------------------------------------------------


async def test_diagnostics_do_not_leak_user_ids_from_history(
    hass: HomeAssistant, rt: Any, call: Call, hass_admin_user: Any
) -> None:
    from custom_components.decor_scheduler.diagnostics import async_get_config_entry_diagnostics

    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="X")
    entry = hass.config_entries.async_loaded_entries(DOMAIN)[0]
    data = await async_get_config_entry_diagnostics(hass, entry)
    assert hass_admin_user.id not in str(data), "user_id steht im Verlaufs-Detail (config:<action>:<user_id>)"


async def test_diagnostics_do_not_leak_persons_of_archived_groups(hass: HomeAssistant, rt: Any, call: Call) -> None:
    from custom_components.decor_scheduler.diagnostics import async_get_config_entry_diagnostics

    hass.states.async_set("person.anna", "home")
    doc = await ok(call, "config/get")
    doc["groups"][0]["presence"] = {
        "mode": "only_when_present",
        "sources": [{"entity_id": "person.anna", "kind": "tracker"}],
    }
    await ok(call, "config/apply", config=doc, revision=doc["revision"])
    await ok(call, "group/archive", group_id="g1")
    entry = hass.config_entries.async_loaded_entries(DOMAIN)[0]
    data = await async_get_config_entry_diagnostics(hass, entry)
    leaks = [k for k, v in data["store"].items() if "person.anna" in str(v)]
    assert leaks == [], leaks


# --- Archiv / Wiederherstellen / Abgabe --------------------------------------------------------


async def test_archive_without_devices_frees_and_restore_has_no_members(rt: Any, call: Call) -> None:
    await ok(call, "group/archive", group_id="g1", with_devices=False)
    await ok(call, "member/add", group_id="g2", entity_id="light.a")  # frei
    check = await ok(call, "group/restore", group_id="g1", dry_run=True)
    assert check["blocked"] is False
    await ok(call, "group/restore", group_id="g1")
    assert rt.engine.groups["g1"].members == ()


async def test_restore_blocked_changes_nothing(rt: Any, call: Call) -> None:
    await ok(call, "group/archive", group_id="g1")
    await ok(call, "member/add", group_id="g2", entity_id="light.a")
    rev = rt.revision
    assert await fail(call, "group/restore", group_id="g1") == "device_conflict"
    assert "g1" in rt.engine.archived and "g1" not in rt.engine.groups and rt.revision == rev


async def test_delete_archived_group_with_turn_off_does_not_touch_devices_now_used_elsewhere(
    hass: HomeAssistant, bench: Bench, rt: Any, call: Call
) -> None:
    await ok(call, "group/archive", group_id="g1")
    await ok(call, "member/add", group_id="g2", entity_id="light.a")
    bench.hand("light.a", "on")
    bench.calls.clear()
    res = await ok(call, "group/delete", group_id="g1", turn_off=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert res["results"] == [] and bench.sent("light.a") == []


async def test_validate_and_apply_give_same_errors_and_apply_changes_nothing(rt: Any, call: Call) -> None:
    doc = await ok(call, "config/get")
    doc["groups"][0]["members"][0]["subgroup_id"] = "gibtsnicht"
    doc["groups"][1]["name"] = "geändert"
    report = await ok(call, "config/validate", config=doc, revision=doc["revision"])
    assert not report["valid"]
    before = rt.snapshot_doc()
    assert await fail(call, "config/apply", config=doc, revision=doc["revision"]) == "invalid_config"
    assert rt.snapshot_doc() == before and rt.revision == doc["revision"]


async def test_unknown_top_level_and_group_fields_are_rejected(rt: Any, call: Call) -> None:
    doc = await ok(call, "config/get")
    doc["groups"][0]["automation"] = {"enabled": False}  # Laufzeitfeld gehört nicht ins Dokument
    report = await ok(call, "config/validate", config=doc)
    assert not report["valid"] and report["errors"][0]["code"] == "schema"


# --- Konfigurationshistorie ---------------------------------------------------------------------


async def test_restore_of_a_state_with_a_now_moved_device(rt: Any, call: Call) -> None:
    """Undo nach „hierher verschieben“: Gerät wandert zurück, ohne Konfliktsperre (Endzustand konfliktfrei)."""
    hist0 = (await ok(call, "config/history"))["entries"]
    await ok(call, "member/add", group_id="g2", entity_id="light.a", move=True)
    hist = (await ok(call, "config/history"))["entries"]
    baseline = hist[-1]["id"]
    report = await ok(call, "config/restore", history_id=baseline, revision=rt.revision)
    assert report["applied"]
    assert {m.entity_id for m in rt.engine.groups["g1"].members} == {"light.a", "light.b"}
    assert hist0 == [] or hist0


# --- Verlaufsgrenzen (5.5, Anhang C) ------------------------------------------------------------


def _entries(n: int, start: datetime, gid: str, mid: str) -> list[LogEntry]:
    return [LogEntry(start + timedelta(seconds=i), "skipped", gid, mid) for i in range(n)]


def test_history_trim_limits(hass: HomeAssistant) -> None:
    hs = HistoryStore(hass)
    now = datetime(2026, 12, 11, 12, tzinfo=at(12).tzinfo)
    hs.add([LogEntry(now - timedelta(days=15), "skipped", "g", "m0")])  # zu alt
    for i in range(80):  # chronologisch wie im Betrieb: ältere zuerst
        hs.add(_entries(290, now - timedelta(days=2), "g", f"x{i}"))
    hs.add(_entries(HISTORY_PER_DEVICE + 50, now - timedelta(days=1), "g", "m1"))
    hs.trim(now)
    assert HISTORY_PER_DEVICE == 300 and HISTORY_TOTAL == 20000
    assert len(hs.entries) == HISTORY_TOTAL
    assert sum(1 for e in hs.entries if e[2] == "m1") == HISTORY_PER_DEVICE
    assert all(e[2] != "m0" for e in hs.entries)


async def test_history_days_setting_is_respected(rt: Any, call: Call) -> None:
    res = await ok(call, "settings/set", history_days=3)
    assert res["settings"]["history_days"] == 3 and rt.history.days == 3
    assert await fail(call, "settings/set", history_days=0) == "invalid_format"


# --- Nachtrag: Konflikte innerhalb einer Gruppe, Verschieben ist keine Abgabe --------------------


async def test_member_replace_cannot_duplicate_a_device_inside_the_group(rt: Any, call: Call) -> None:
    """config/apply sperrt Doppelungen innerhalb einer Gruppe (find_conflicts); member/replace sollte das auch."""
    msg = await call("member/replace", group_id="g1", member_id="m0", entity_id="light.b")
    assert not msg["success"], "light.b steht jetzt zweimal in g1"
    assert [m.entity_id for m in rt.engine.groups["g1"].members] == ["light.a", "light.b"]


async def test_apply_moving_device_out_of_deleted_group_does_not_turn_it_off(
    hass: HomeAssistant, bench: Bench, rt: Any, call: Call
) -> None:
    """4.11: Verschieben ist keine Abgabe (kein Zwischen-Aus) – auch wenn die Quellgruppe im selben Dokument
    mit delete_missing + turn_off gelöscht wird."""
    bench.hand("light.a", "on")
    bench.hand("light.b", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    doc = await ok(call, "config/get")
    g2 = next(g for g in doc["groups"] if g["id"] == "g2")
    g2["members"].append({"id": "n1", "entity_id": "light.a"})
    g2["windows"][0]["start"] = {"type": "time", "time": "11:00"}  # Zielgruppe will jetzt „an“
    doc["groups"] = [g2]
    bench.calls.clear()
    res = await ok(call, "config/apply", config=doc, revision=doc["revision"], delete_missing=True, turn_off=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.b") == ["turn_off"]  # wirklich abgegeben
    assert "turn_off" not in bench.sent("light.a"), res["release_results"]
    assert all(r["entity_id"] != "light.a" for r in res["release_results"])


async def test_control_moving_device_without_delete_does_not_turn_it_off(
    hass: HomeAssistant, bench: Bench, rt: Any, call: Call
) -> None:
    """Gegenprobe zu oben: dasselbe Verschieben ohne Löschen der Quellgruppe schaltet nicht."""
    bench.hand("light.a", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    doc = await ok(call, "config/get")
    g1 = next(g for g in doc["groups"] if g["id"] == "g1")
    g2 = next(g for g in doc["groups"] if g["id"] == "g2")
    g1["members"] = [m for m in g1["members"] if m["entity_id"] != "light.a"]
    g2["members"].append({"id": "n1", "entity_id": "light.a"})
    g2["windows"][0]["start"] = {"type": "time", "time": "11:00"}  # Zielgruppe will jetzt „an“
    bench.calls.clear()
    await ok(call, "config/apply", config=doc, revision=doc["revision"], turn_off=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert "turn_off" not in bench.sent("light.a")


async def test_restore_with_move_takes_device_over_without_off_and_drop_leaves_member(
    rt: Any, call: Call, bench: Bench
) -> None:
    """4.11 „hierher verschieben“ beim Wiederherstellen: atomar, ohne Zwischen-Aus; ``drop`` lässt Mitglieder zurück."""
    await ok(call, "group/archive", group_id="g1")
    await ok(call, "member/add", group_id="g2", entity_id="light.a")
    g1 = rt.engine.archived["g1"]
    mid_a = next(m.id for m in g1.members if m.entity_id == "light.a")
    mid_b = next(m.id for m in g1.members if m.entity_id == "light.b")
    sent_before = list(bench.calls)
    # ohne move: weiter gesperrt, nichts geändert
    assert await fail(call, "group/restore", group_id="g1", drop=[mid_b]) == "device_conflict"
    assert "g1" in rt.engine.archived and len(rt.engine.archived["g1"].members) == 2
    assert any(m.entity_id == "light.a" for m in rt.engine.groups["g2"].members)
    # mit move + drop: Gerät wandert zurück, light.b bleibt draußen, kein Aus an light.a
    res = await ok(call, "group/restore", group_id="g1", move=[mid_a], drop=[mid_b])
    assert res["restored"]
    assert [m.entity_id for m in rt.engine.groups["g1"].members] == ["light.a"]
    assert all(m.entity_id != "light.a" for m in rt.engine.groups["g2"].members)
    assert ("light.a", "turn_off") not in [(e, s) for e, s, _ in bench.calls[len(sent_before) :]]
    assert await fail(call, "group/restore", group_id="g1") in ("unknown_group", "group_archived", "invalid_format")


async def test_restore_with_unknown_member_in_move_changes_nothing(rt: Any, call: Call) -> None:
    await ok(call, "group/archive", group_id="g1")
    rev = rt.revision
    assert await fail(call, "group/restore", group_id="g1", move=["nope"]) == "unknown_member"
    assert "g1" in rt.engine.archived and rt.revision == rev
