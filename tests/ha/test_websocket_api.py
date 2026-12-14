"""WebSocket-API (Schritt 3): Admin-Prüfung an jedem Befehl, Gruppen, Geräte, Saison, Befehle, Suche, Prüfkette,
Konfigurationsdokument (validate/apply/history/restore) und der Adapter bei späteren HA-Gruppenänderungen."""

from __future__ import annotations

import copy
import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.decor_scheduler.admin import DEVIATION_KINDS
from custom_components.decor_scheduler.const import DOMAIN
from custom_components.decor_scheduler.model import Group, Member
from custom_components.decor_scheduler.websocket_api import COMMAND_TYPES
from tests.conftest import ft, members, win
from tests.ha.conftest import Bench, entity_id_of, settle, setup
from tests.ha.wsutil import Call, at, fail, ok

TZ = ZoneInfo("Europe/Berlin")
ROOT = Path(__file__).parent.parent.parent


def evening(entities: tuple[str, ...] = ("light.a", "light.b"), gid: str = "g1", name: str = "Stube") -> Group:
    return Group(gid, name, windows=(win("abend", ft(18), ft(23)),), members=members(*entities))


@pytest.fixture
async def rt(hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry) -> Any:
    freezer.move_to(at(12))
    bench.add("light.a", "light.b", "light.c", "light.d")
    store(evening())
    runtime = await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    return runtime


# --- Admin-Prüfung ----------------------------------------------------------------------------

MINIMAL: dict[str, dict[str, Any]] = {
    "state": {},
    "subscribe": {},
    "device/search": {},
    "device/explain": {"entity_id": "light.a"},
    "device/history": {"entity_id": "light.a"},
    "history/list": {},
    "preview": {"group_id": "g1"},
    "group/create": {"name": "X", "occasion": "sonstiges"},
    "group/update": {"group": {"id": "g1"}, "revision": 1},
    "group/delete": {"group_id": "g1"},
    "group/duplicate": {"group_id": "g1"},
    "group/archive": {"group_id": "g1"},
    "group/restore": {"group_id": "g1"},
    "group/text": {"group_id": "g1"},
    "group/save_template": {"group_id": "g1", "name": "T"},
    "template/list": {},
    "template/delete": {"template_id": "t"},
    "member/add": {"group_id": "g1", "entity_id": "light.c"},
    "member/remove": {"group_id": "g1", "member_id": "m0"},
    "member/move": {"group_id": "g1", "member_id": "m0", "target_group_id": "g2"},
    "member/replace": {"group_id": "g1", "member_id": "m0", "entity_id": "light.c"},
    "member/set": {"group_id": "g1", "member_id": "m0"},
    "member/reorder": {"group_id": "g1", "member_ids": ["m0", "m1"]},
    "names/reset": {},
    "season/end": {"occasion": "weihnachten"},
    "season/start": {"occasion": "weihnachten"},
    "command/switch": {"group_id": "g1", "state": True},
    "command/temporary": {"group_id": "g1", "state": True, "duration_s": 60},
    "command/pause": {"group_id": "g1", "duration_s": 60},
    "command/clear_override": {"group_id": "g1"},
    "command/automation": {"group_id": "g1", "enabled": False},
    "command/master": {"enabled": False},
    "settings/get": {},
    "settings/set": {"dawn_rule": False},
    "settings/tour": {"seen": True},
    "repairs/list": {},
    "repairs/resolve": {"group_id": "g1", "member_id": "m0", "action": "remove"},
    "config/get": {},
    "config/validate": {"config": {"groups": []}},
    "config/apply": {"config": {"groups": []}, "revision": 1, "delete_missing": True},
    "config/history": {},
    "config/restore": {"history_id": 1, "revision": 1},
}


def test_every_command_has_an_admin_probe() -> None:
    assert sorted(f"{DOMAIN}/{k}" for k in MINIMAL) == sorted(COMMAND_TYPES)


async def test_every_command_requires_admin_server_side(
    hass: HomeAssistant, rt: Any, hass_ws_client: WebSocketGenerator, hass_read_only_access_token: str, call: Call
) -> None:
    """Auch Lesen und Abos: ein Nicht-Admin bekommt auf **jedem** Befehl ``unauthorized`` – ohne Wirkung."""
    before = copy.deepcopy(rt.collect())
    client = await hass_ws_client(hass, hass_read_only_access_token)
    for i, (name, payload) in enumerate(MINIMAL.items(), start=1):
        await client.send_json({"id": i, "type": f"{DOMAIN}/{name}", **payload})
        msg = await client.receive_json()
        assert not msg["success"] and msg["error"]["code"] == "unauthorized", (name, msg)
    assert rt.collect() == before and rt.engine.master and rt.revision == before["revision"]
    assert not client.client.session.closed  # Verbindung bleibt, nur der Befehl wird abgelehnt


# --- Lesen, Abo -------------------------------------------------------------------------------


async def test_state_contains_groups_members_and_reasons(call: Call) -> None:
    state = await ok(call, "state")
    group = state["groups"]["g1"]
    assert state["group_order"] == ["g1"] and group["name"] == "Stube" and group["status"] == "off_schedule"
    assert [m["entity_id"] for m in group["members"]] == ["light.a", "light.b"]
    first = group["members"][0]
    assert first["decision"]["code"] == "schedule" and first["state"] == "off" and first["execution"] is None
    assert group["plan"]["today"] and group["config"]["windows"][0]["id"] == "abend"
    assert {o["id"] for o in state["occasions"]} >= {"weihnachten", "fasching"}
    assert [t["id"] for t in state["templates"][:4]] == ["evening", "morning_evening", "all_night", "custom"]


async def test_subscribe_sends_snapshot_then_deltas_and_stops(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    client = call.client  # type: ignore[attr-defined]
    await client.send_json({"id": 100, "type": f"{DOMAIN}/subscribe"})
    result = await client.receive_json()
    assert result["id"] == 100 and result["success"] and result["result"] is None
    snapshot = await client.receive_json()
    assert snapshot["event"]["type"] == "snapshot" and "g1" in snapshot["event"]["state"]["groups"]
    rt.deko_switch("g1", True, user_id="u1")
    await hass.async_block_till_done(wait_background_tasks=True)
    delta = await client.receive_json()
    event = delta["event"]
    assert event["type"] == "delta" and "g1" in event["groups"] and "revision" not in event
    assert event["groups"]["g1"]["deko_on"] is True or event["groups"]["g1"]["members"][0]["override"] is not None
    await client.send_json({"id": 101, "type": "unsubscribe_events", "subscription": 100})
    reply = await client.receive_json()
    while reply.get("id") != 101:  # noch unterwegs befindliche Events
        reply = await client.receive_json()
    assert reply["success"]
    rt.deko_switch("g1", False)
    await hass.async_block_till_done(wait_background_tasks=True)
    await client.send_json({"id": 102, "type": "ping"})
    assert (await client.receive_json())["type"] == "pong"  # kein weiteres Event nach dem Abmelden


# --- Gruppen ----------------------------------------------------------------------------------


async def test_group_lifecycle_create_update_duplicate_archive_restore_delete(
    hass: HomeAssistant, bench: Bench, rt: Any, call: Call
) -> None:
    created = await ok(
        call,
        "group/create",
        name="Weihnachten Fenster",
        occasion="weihnachten",
        template="evening",
        members=[{"entity_id": "light.c", "decor_name": "Sterne"}],
    )
    gid = created["group_id"]
    await hass.async_block_till_done(wait_background_tasks=True)
    group = rt.engine.groups[gid]
    assert group.windows[0].id == "abend" and group.members[0].decor_name == "Sterne"
    assert hass.states.get(entity_id_of(hass, "switch", f"{gid}_decor")) is not None  # Entitäten der neuen Gruppe
    revision = rt.meta[gid].revision
    cfg = (await ok(call, "config/get"))["groups"][-1]
    assert cfg["id"] == gid
    cfg["name"] = "Fenster"
    updated = await ok(call, "group/update", group=cfg, revision=revision)
    assert updated["group_revision"] == revision + 1 and rt.engine.groups[gid].name == "Fenster"
    assert await fail(call, "group/update", group=cfg, revision=revision) == "stale_revision"
    copy_id = (await ok(call, "group/duplicate", group_id=gid, name="Kopie"))["group_id"]
    assert rt.engine.groups[copy_id].members == () and rt.engine.groups[copy_id].windows  # nur Einstellungen
    text = (await ok(call, "group/text", group_id=gid))["text"]
    assert "Fenster" in text and "light.c" in text and "Sterne" in text
    await ok(call, "group/archive", group_id=gid, turn_off=False)
    assert gid in rt.engine.archived and gid not in rt.engine.groups
    check = await ok(call, "group/restore", group_id=gid, dry_run=True)
    assert check["blocked"] is False and check["missing"] == []
    restored = await ok(call, "group/restore", group_id=gid)
    assert restored["restored"] is True and gid in rt.engine.groups
    await ok(call, "group/delete", group_id=copy_id)
    assert copy_id not in rt.engine.groups
    assert await fail(call, "group/delete", group_id="gibtsnicht") == "unknown_group"


async def test_restore_is_blocked_and_reports_conflicting_device(rt: Any, call: Call) -> None:
    await ok(call, "group/archive", group_id="g1")
    other = await ok(call, "group/create", name="Neu", occasion="sonstiges", members=[{"entity_id": "light.a"}])
    check = await ok(call, "group/restore", group_id="g1", dry_run=True)
    assert check["blocked"] and check["conflicts"][0]["group_id"] == other["group_id"]
    assert check["conflicts"][0]["entity_id"] == "light.a"
    assert await fail(call, "group/restore", group_id="g1") == "device_conflict"
    assert "g1" in rt.engine.archived


async def test_invalid_group_is_refused_with_paths(call: Call) -> None:
    config = await ok(call, "config/get")
    config["groups"][0]["members"].append({"id": "x", "entity_id": "light.c", "subgroup_id": "gibtsnicht"})
    report = await ok(call, "config/validate", config=config)
    assert not report["valid"]
    assert any(
        e["path"] == "groups.g1.members.x.subgroup_id" and "unknown_subgroup" in e["code"] for e in report["errors"]
    )
    assert await fail(call, "group/create", name="", occasion="sonstiges") == "invalid_format"
    assert await fail(call, "group/create", name="X", occasion="gibtsnicht") == "invalid_format"


# --- Geräte -----------------------------------------------------------------------------------


async def test_member_commands(hass: HomeAssistant, bench: Bench, rt: Any, call: Call) -> None:
    added = await ok(call, "member/add", group_id="g1", entity_id="light.c", decor_name="Stern")
    assert rt.engine.groups["g1"].member(added["member_id"]).decor_name == "Stern"  # type: ignore[union-attr]
    assert await fail(call, "member/add", group_id="g1", entity_id="light.c") == "device_conflict"
    await ok(call, "member/set", group_id="g1", member_id=added["member_id"], decor_name="Sonne", order=0)
    assert rt.engine.groups["g1"].member(added["member_id"]).decor_name == "Sonne"  # type: ignore[union-attr]
    await ok(call, "member/reorder", group_id="g1", member_ids=[added["member_id"], "m1", "m0"])
    ordered = sorted(rt.engine.groups["g1"].members, key=lambda m: m.order)
    assert [m.entity_id for m in ordered] == ["light.c", "light.b", "light.a"]
    assert await fail(call, "member/reorder", group_id="g1", member_ids=["nope"]) == "unknown_member"
    other = (await ok(call, "group/create", name="Zwei", occasion="sonstiges"))["group_id"]
    # „hierher verschieben“: Deko-Name bleibt, kein Zwischen-Aus
    moved = await ok(call, "member/add", group_id=other, entity_id="light.c", move=True)
    assert rt.engine.groups[other].member(moved["member_id"]).decor_name == "Sonne"  # type: ignore[union-attr]
    assert all(m.entity_id != "light.c" for m in rt.engine.groups["g1"].members)
    assert bench.sent("light.c") == []
    new_id = (await ok(call, "member/move", group_id=other, member_id=moved["member_id"], target_group_id="g1"))[
        "member_id"
    ]
    assert rt.engine.groups["g1"].member(new_id) is not None and rt.engine.groups[other].members == ()
    assert await fail(call, "member/move", group_id="g1", member_id=new_id, target_group_id="g1") == "same_group"
    await ok(call, "member/replace", group_id="g1", member_id=new_id, entity_id="light.d")
    assert rt.engine.groups["g1"].member(new_id).entity_id == "light.d"  # type: ignore[union-attr]
    await ok(call, "member/remove", group_id="g1", member_id=new_id)
    assert rt.engine.groups["g1"].member(new_id) is None
    assert await fail(call, "member/set", group_id="g1", member_id="m0", subgroup_id="gibtsnicht") == "unknown_subgroup"


async def test_names_reset_scopes_with_preview(rt: Any, call: Call) -> None:
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="A")
    await ok(call, "member/set", group_id="g1", member_id="m1", decor_name="B")
    preview = await ok(call, "names/reset", group_id="g1", member_id="m0", dry_run=True)
    assert [n["decor_name"] for n in preview["names"]] == ["A"]
    assert rt.engine.groups["g1"].member("m0").decor_name == "A"  # type: ignore[union-attr]  # Vorschau ändert nichts
    await ok(call, "names/reset", group_id="g1", member_id="m0")
    names = {m.id: m.decor_name for m in rt.engine.groups["g1"].members}
    assert names == {"m0": "", "m1": "B"}
    await ok(call, "names/reset")  # alle Gruppen
    assert all(m.decor_name == "" for m in rt.engine.groups["g1"].members)
    assert (await ok(call, "names/reset", dry_run=True))["names"] == []


# --- Saison -----------------------------------------------------------------------------------


async def test_season_end_and_start(hass: HomeAssistant, bench: Bench, rt: Any, call: Call) -> None:
    gid = (
        await ok(
            call,
            "group/create",
            name="Advent",
            occasion="weihnachten",
            members=[{"entity_id": "light.c", "decor_name": "Stern"}],
        )
    )["group_id"]
    bench.add("light.c", state="on")
    await hass.async_block_till_done(wait_background_tasks=True)
    candidates = await ok(call, "season/end", occasion="weihnachten", dry_run=True)
    assert [c["group_id"] for c in candidates["groups"]] == [gid] and candidates["groups"][0]["names"] == 1
    assert (await ok(call, "season/start", occasion="weihnachten", dry_run=True))["groups"] == []
    ended = await ok(call, "season/end", occasion="weihnachten", turn_off=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert ended["group_ids"] == [gid]
    group = rt.engine.groups[gid]
    assert group.automation_enabled is False and group.members[0].decor_name == ""
    assert bench.state("light.c") == "off"
    assert await fail(call, "season/end", occasion="weihnachten", group_ids=[gid]) == "unknown_group"  # schon beendet
    started = await ok(call, "season/start", occasion="weihnachten")
    assert started["group_ids"] == [gid] and rt.engine.groups[gid].automation_enabled


# --- Befehle ----------------------------------------------------------------------------------


async def test_commands_switch_temporary_pause_clear_automation_master(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    await ok(call, "command/switch", group_id="g1", state=True, member_ids=["m0"])
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "on" and bench.state("light.b") == "off"
    override = rt.engine.overrides[("g1", "m0")]
    assert override.state is True and override.user_id  # Context trägt den Benutzer
    await ok(call, "command/clear_override", group_id="g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == "off" and not rt.engine.overrides
    await ok(call, "command/temporary", group_id="g1", state=True, duration_s=600)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.a") == bench.state("light.b") == "on" and len(rt.engine.temps) == 2
    assert await fail(call, "command/temporary", group_id="g1", state=True) == "duration_or_until"
    until = (at(12, 30)).isoformat()
    await ok(call, "command/temporary", group_id="g1", state=False, until=until)
    assert await fail(call, "command/temporary", group_id="g1", state=True, until=at(11).isoformat()) == "until_in_past"
    paused = await ok(call, "command/pause", group_id="g1", duration_s=3600)
    assert paused["paused_until"] and rt.engine.groups["g1"].paused_until is not None
    dawn = await ok(call, "command/pause", group_id="g1", until_dawn=True)
    assert datetime.fromisoformat(dawn["paused_until"]) > datetime.fromisoformat(paused["paused_until"]) - timedelta(
        days=1
    )
    assert await fail(call, "command/pause", group_id="g1") == "duration_or_until"
    assert await fail(call, "command/pause", group_id="nope", duration_s=60) == "unknown_group"
    await ok(call, "command/automation", group_id="g1", enabled=False)
    assert rt.engine.groups["g1"].automation_enabled is False and rt.engine.groups["g1"].paused_until is None
    await ok(call, "command/automation", group_id="g1", enabled=True)
    assert await fail(call, "command/automation", group_id="g1", enabled=True, subgroup_id="x") == "unknown_subgroup"
    await ok(call, "command/master", enabled=False)
    assert rt.engine.master is False
    await ok(call, "command/master", enabled=True)
    assert await fail(call, "command/switch", group_id="g1", state=True, member_ids=["zz"]) == "unknown_member"
    # Befehle sind Laufzeit: keine Konfigurationsänderung, keine Historie
    assert rt.config_history == []


# --- Suche, Prüfkette, Verlauf ------------------------------------------------------------------


async def test_search_explain_and_history(hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call) -> None:
    hass.states.async_set("light.c", "off", {"friendly_name": "Fenstersterne"})
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="Fensterstern")
    found = (await ok(call, "device/search", query="fenster"))["results"]
    assert {r["entity_id"] for r in found} == {"light.a", "light.c"}
    assigned = next(r for r in found if r["entity_id"] == "light.a")
    assert assigned["assignments"][0]["group_name"] == "Stube" and assigned["line"]["code"] == "schedule"
    free = next(r for r in found if r["entity_id"] == "light.c")
    assert free["assignments"] == [] and free["line"] is None
    explain = await ok(call, "device/explain", entity_id="light.a")
    chain = explain["chains"][0]
    assert chain["decision"]["stage"] == 5 and [c["result"] for c in chain["chain"]][4] == "applies"
    assert chain["chain"][0]["result"] == "passed" and chain["chain"][7]["result"] == "not_reached"
    assert chain["control"]["controlled"] is True and explain["assignments"][0]["archived"] is False
    await settle(hass, freezer, at(18, 0, 5))
    history = (await ok(call, "device/history", entity_id="light.a"))["entries"]
    assert [e["kind"] for e in history if e["kind"] == "command"] and all(
        e["member_id"] == "m0" for e in history if e["kind"] != "config"
    )
    # Konfigurationsänderungen mit Urheber stehen getrennt im Verlauf
    only_config = (await ok(call, "history/list", config_only=True))["entries"]
    assert only_config and only_config[0]["kind"] == "config" and only_config[0]["detail"].startswith("member_set:")
    assert all(e["kind"] != "config" for e in (await ok(call, "history/list"))["entries"])
    bench.hand("light.b", "off")
    await hass.async_block_till_done(wait_background_tasks=True)
    deviations = (await ok(call, "history/list", only_deviations=True))["entries"]
    assert any(e["kind"] == "manual_detected" and e["member_id"] == "m1" for e in deviations)
    assert {e["kind"] for e in deviations} <= DEVIATION_KINDS and all(e["kind"] != "command" for e in deviations)


async def test_preview_for_saved_group_and_draft(rt: Any, call: Call) -> None:
    saved = await ok(call, "preview", group_id="g1", date="2026-12-12", days=2)
    assert [d["date"] for d in saved["days"]] == ["2026-12-12", "2026-12-13"]
    assert saved["days"][0]["windows"][0]["start"].startswith("2026-12-12T18:00")
    assert {c["state"] for c in saved["days"][0]["commands"]} == {"on", "off"}
    draft = (await ok(call, "config/get"))["groups"][0]
    draft["windows"][0]["start"] = {"type": "time", "time": "17:00"}
    drafted = await ok(call, "preview", config=draft, date="2026-12-12")
    assert drafted["days"][0]["windows"][0]["start"].startswith("2026-12-12T17:00")
    assert rt.engine.groups["g1"].windows[0].start.ref.at.hour == 18  # type: ignore[union-attr]  # nichts gespeichert
    assert await fail(call, "preview") == "group_or_config"


# --- Einstellungen, Rundgang, Reparaturen -----------------------------------------------------


async def test_settings_tour_and_repairs(hass: HomeAssistant, rt: Any, call: Call) -> None:
    assert (await ok(call, "settings/get"))["settings"]["dawn_rule"] is True
    result = await ok(call, "settings/set", dawn_rule=False, history_days=7, echo_s=60)
    assert result["settings"] == {"dawn_rule": False, "history_days": 7, "echo_s": 60, "settle_s": 60}
    assert rt.engine.settings.dawn_rule is False and rt.history.days == 7
    assert await fail(call, "settings/set", history_days=0) == "invalid_format"
    assert (await ok(call, "settings/tour"))["seen"] is False
    assert (await ok(call, "settings/tour", seen=True))["seen"] is True
    assert rt.tour_seen  # je Benutzer, nicht Teil der Konfiguration
    assert "tour_seen" not in (await ok(call, "config/get"))
    assert (await ok(call, "settings/tour", seen=False))["seen"] is False
    # Reparatur: Gerät verschwindet → API-Befehl wie der Reparatur-Dialog
    hass.states.async_remove("light.b")
    await hass.async_block_till_done(wait_background_tasks=True)
    issues = (await ok(call, "repairs/list"))["issues"]
    assert issues and issues[0]["kind"] == "entity_missing" and issues[0]["member_id"] == "m1"
    assert await fail(call, "repairs/resolve", group_id="g1", member_id="m1", action="replace") == "entity_required"
    await ok(call, "repairs/resolve", group_id="g1", member_id="m1", action="remove")
    assert rt.engine.groups["g1"].member("m1") is None
    assert not (await ok(call, "repairs/list"))["issues"]


# --- Konfigurationsdokument -------------------------------------------------------------------


async def test_config_get_validate_apply_with_diff_and_affected_devices(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    config = await ok(call, "config/get")
    assert config["revision"] == 1 and config["archived"] == [] and config["version"] == 1
    assert "automation" not in config["groups"][0] and "registry_id" not in config["groups"][0]["members"][0]
    config["groups"][0]["windows"][0]["start"] = {"type": "time", "time": "11:00"}  # liegt vor „jetzt“ (12:01)
    report = await ok(call, "config/validate", config=config, revision=1)
    assert report["valid"] and report["errors"] == []
    assert any(d["path"].startswith("groups.g1.windows.abend.start") for d in report["diff"])
    assert report["schedule"]["g1"]["today"] and report["schedule"]["g1"]["tomorrow"]
    assert {a["entity_id"] for a in report["affected"]} == {"light.a", "light.b"}  # würden sofort an gehen
    assert all(a["state"] == "on" for a in report["affected"])
    assert bench.state("light.a") == "off" and rt.revision == 1  # Trockenlauf ändert nichts
    stale = await call("config/apply", config=config, revision=7)
    assert stale["error"]["code"] == "stale_revision"
    applied = await ok(call, "config/apply", config=config, revision=1)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert applied["applied"] and applied["changed"] and applied["revision"] == 2
    assert bench.state("light.a") == bench.state("light.b") == "on"
    assert rt.engine.groups["g1"].windows[0].start.ref.at.hour == 11  # type: ignore[union-attr]
    # derselbe Stand noch einmal: keine neue Revision
    again = await ok(call, "config/apply", config=await ok(call, "config/get"), revision=2)
    assert again["changed"] is False and rt.revision == 2


async def test_config_apply_is_atomic_and_blocks_new_conflicts(rt: Any, call: Call) -> None:
    config = await ok(call, "config/get")
    second = copy.deepcopy(config["groups"][0])
    second.update(id="g2", name="Zwei", members=[{"id": "n0", "entity_id": "light.a"}])  # Gerät steckt schon in g1
    config["groups"][0]["name"] = "Umbenannt"
    config["groups"].append(second)
    report = await ok(call, "config/validate", config=config)
    assert not report["valid"] and any(e["code"] == "member_conflict" for e in report["errors"])
    assert await fail(call, "config/apply", config=config, revision=1) == "invalid_config"
    assert rt.engine.groups["g1"].name == "Stube" and "g2" not in rt.engine.groups  # nichts halb übernommen
    # Geräte dürfen im selben Dokument wandern: g1 gibt light.a ab, g2 nimmt es
    config["groups"][0]["members"] = [m for m in config["groups"][0]["members"] if m["entity_id"] != "light.a"]
    applied = await ok(call, "config/apply", config=config, revision=1)
    assert applied["applied"] and rt.engine.groups["g2"].members[0].entity_id == "light.a"
    assert rt.engine.groups["g1"].name == "Umbenannt"


async def test_config_validation_errors_carry_paths(call: Call) -> None:
    config = await ok(call, "config/get")
    config["groups"][0]["windows"][0]["start"] = {"type": "time", "time": "25:99"}
    config["groups"][0]["pattern"]["on"]["mode"] = "wild"
    config["groups"].append({"id": "g2"})
    report = await ok(call, "config/validate", config=config)
    paths = {e["path"] for e in report["errors"]}
    assert "groups.g1.windows.abend.start.time" in paths and "groups.g1.pattern.on.mode" in paths
    assert any(p.startswith("groups.g2") for p in paths) and not report["valid"]
    bad_id = {"groups": [{**(await ok(call, "config/get"))["groups"][0], "id": "bad id!"}]}
    assert any(e["code"] == "invalid_id" for e in (await ok(call, "config/validate", config=bad_id))["errors"])
    archived = await ok(call, "config/validate", config={"groups": [], "version": 2})
    assert not archived["valid"]


async def test_config_history_restore_and_limit(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    await ok(call, "group/archive", group_id="g1")
    await ok(call, "group/restore", group_id="g1")
    created = (await ok(call, "group/create", name="Neu", occasion="sonstiges", members=[{"entity_id": "light.c"}]))[
        "group_id"
    ]
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="Hand")
    # Laufzeitzustand, der nie zurückgespielt wird
    await ok(call, "command/switch", group_id="g1", state=True, member_ids=["m1"])
    history = await ok(call, "config/history")
    actions = [e["action"] for e in history["entries"]]
    assert actions[0] == "member_set" and "baseline" in actions and actions[-1] == "baseline"
    assert all("config" not in e for e in history["entries"]) and all(
        e["user_id"] or e["action"] == "baseline" for e in history["entries"]
    )
    assert history["entries"][0]["user_id"] is not None  # Urheber
    full = await ok(call, "config/history", include_config=True)
    forbidden = {"overrides", "temporaries", "automation", "paused_until", "tour_seen"}
    assert forbidden.isdisjoint(json.dumps(full))
    before_create = next(e for e in full["entries"] if e["action"] == "group_restore")
    # Trockenlauf: dieselbe Prüfung/Vorschau wie Speichern
    dry = await ok(call, "config/restore", history_id=before_create["id"], dry_run=True)
    assert dry["valid"] and dry["removed_groups"] == [created]
    assert any(d["path"] == f"groups.{created}" for d in dry["diff"])
    assert await fail(call, "config/restore", history_id=before_create["id"]) == "revision_required"
    assert await fail(call, "config/restore", history_id=999, revision=rt.revision) == "unknown_history"
    stale = await call("config/restore", history_id=before_create["id"], revision=rt.revision - 1)
    assert stale["error"]["code"] == "stale_revision"
    restored = await ok(call, "config/restore", history_id=before_create["id"], revision=rt.revision)
    assert restored["applied"] and created not in rt.engine.groups
    assert rt.engine.groups["g1"].member("m0").decor_name == ""  # type: ignore[union-attr]
    # Laufzeitzustände bleiben, wie sie sind (nicht zurückgespielt, nicht verworfen)
    assert ("g1", "m1") in rt.engine.overrides  # Handbetrieb bleibt
    assert (await ok(call, "config/history"))["entries"][0]["action"] == f"restore:{before_create['id']}"
    await ok(call, "command/pause", group_id="g1", duration_s=3600)
    # und „rückgängig“ ist selbst rückgängig zu machen
    older = (await ok(call, "config/history"))["entries"][1]["id"]
    undo = await ok(call, "config/restore", history_id=older, revision=rt.revision)
    assert undo["applied"] and created in rt.engine.groups
    assert rt.engine.groups["g1"].paused_until is not None  # Pausen werden weder zurückgespielt noch aufgehoben


async def test_config_history_keeps_only_last_20(rt: Any, call: Call) -> None:
    for i in range(25):
        await ok(call, "member/set", group_id="g1", member_id="m0", decor_name=f"n{i}")
    assert len(rt.config_history) == 20
    ids = [e["id"] for e in rt.config_history]
    assert ids == sorted(ids) and ids[-1] == rt.revision
    store = rt.collect()
    from custom_components.decor_scheduler.serialize import CONFIG_DATA_SCHEMA, validate

    assert len(validate(CONFIG_DATA_SCHEMA, store, "config")["config_history"]) == 20


async def test_restore_skips_groups_that_are_archived_meanwhile(rt: Any, call: Call) -> None:
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="x")
    entry_id = rt.config_history[-1]["id"]
    await ok(call, "group/archive", group_id="g1")
    dry = await ok(call, "config/restore", history_id=entry_id, dry_run=True)
    assert dry["skipped"] == [{"group_id": "g1", "reason": "group_archived"}] and dry["valid"]
    assert "g1" in rt.engine.archived  # wird nur über „Wiederherstellen“ reaktiviert


async def test_templates_are_saved_and_used(rt: Any, call: Call) -> None:
    tid = (await ok(call, "group/save_template", group_id="g1", name="Meine"))["template_id"]
    assert tid in {t["id"] for t in (await ok(call, "template/list"))["templates"] if not t["builtin"]}
    gid = (await ok(call, "group/create", name="Aus Vorlage", occasion="sonstiges", template=tid))["group_id"]
    assert rt.engine.groups[gid].windows == rt.engine.groups["g1"].windows and rt.engine.groups[gid].members == ()
    await ok(call, "template/delete", template_id=tid)
    assert await fail(call, "template/delete", template_id=tid) == "unknown_template"
    assert await fail(call, "group/create", name="X", occasion="sonstiges", template="nope") == "unknown_template"
    default = (await ok(call, "group/create", name="Standard", occasion="sonstiges"))["group_id"]
    assert [w.id for w in rt.engine.groups[default].windows] == ["frueh", "abend"]  # „Früh und abends“ (8.2)


# --- Adapter: spätere HA-Gruppenänderungen --------------------------------------------------------


async def test_later_ha_group_change_creates_member_conflict_and_clears(
    hass: HomeAssistant, freezer: Any, bench: Bench, rt: Any, call: Call
) -> None:
    gid = (
        await ok(call, "group/create", name="Alle", occasion="sonstiges", members=[{"entity_id": "light.deko_alle"}])
    )["group_id"]
    hass.states.async_set("light.deko_alle", "off", {"entity_id": ["light.c", "light.d"]})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.member_conflicts == []
    # später nimmt jemand light.a (steckt einzeln in g1) in die HA-Gruppe auf
    hass.states.async_set("light.deko_alle", "off", {"entity_id": ["light.c", "light.d", "light.a"]})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert [(c.group_id, c.other_group_id) for c in rt.member_conflicts] == [("g1", gid)] or [
        (c.group_id, c.other_group_id) for c in rt.member_conflicts
    ] == [(gid, "g1")]
    problem = hass.states.get(entity_id_of(hass, "binary_sensor", "central_problem"))
    assert problem is not None and problem.state == "on"
    assert {"kind": "member_conflict", "entity_id": "light.a"} in problem.attributes["problems"] or {
        "kind": "member_conflict",
        "entity_id": "light.deko_alle",
    } in problem.attributes["problems"]
    assert (await ok(call, "state"))["conflicts"]
    issues = [
        i for (d, _), i in ir.async_get(hass).issues.items() if d == DOMAIN and i.translation_key == "member_conflict"
    ]
    assert len(issues) == 1 and issues[0].is_fixable is False
    assert any(
        e["kind"] == "member_conflict" for e in (await ok(call, "history/list", only_deviations=True))["entries"]
    )
    # ein weiteres Speichern, das mit dem Konflikt nichts zu tun hat, bleibt möglich (kein „neuer“ Konflikt)
    await ok(call, "member/set", group_id=gid, member_id=rt.engine.groups[gid].members[0].id, decor_name="Alle Sterne")
    # neuer Konflikt über die API bleibt gesperrt
    assert await fail(call, "member/add", group_id=gid, entity_id="light.b") != ""
    # HA-Gruppe wird wieder bereinigt → Konflikt und Hinweis verschwinden
    hass.states.async_set("light.deko_alle", "off", {"entity_id": ["light.c", "light.d"]})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.member_conflicts == []
    problem = hass.states.get(entity_id_of(hass, "binary_sensor", "central_problem"))
    assert problem is not None and problem.state == "off"
    assert not [
        i for (d, _), i in ir.async_get(hass).issues.items() if d == DOMAIN and i.translation_key == "member_conflict"
    ]


async def test_ha_group_removed_or_appearing_late_is_rechecked(hass: HomeAssistant, rt: Any, call: Call) -> None:
    gid = (await ok(call, "group/create", name="Alle", occasion="sonstiges", members=[{"entity_id": "light.spaet"}]))[
        "group_id"
    ]
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.member_conflicts == []  # Entität gibt es noch nicht
    hass.states.async_set("light.spaet", "off", {"entity_id": ["light.a"]})  # HA-Gruppe taucht später auf
    await hass.async_block_till_done(wait_background_tasks=True)
    assert len(rt.member_conflicts) == 1
    hass.states.async_remove("light.spaet")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.member_conflicts == [] and gid in rt.engine.groups


async def test_nested_ha_groups_are_expanded(hass: HomeAssistant, rt: Any, call: Call) -> None:
    hass.states.async_set("light.innen", "off", {"entity_id": ["light.a"]})
    hass.states.async_set("light.aussen", "off", {"entity_id": ["light.innen", "light.c"]})
    assert (
        await fail(call, "group/create", name="N", occasion="sonstiges", members=[{"entity_id": "light.aussen"}])
        == "device_conflict"
    )


# --- Dokumentation, Schema, llms.txt -------------------------------------------------------------


def test_docs_describe_every_command_and_llms_txt_points_to_them() -> None:
    docs = (ROOT / "docs" / "automation-api.md").read_text(encoding="utf-8")
    missing = [t for t in COMMAND_TYPES if f"`{t}`" not in docs]
    assert not missing, missing
    llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
    assert "docs/automation-api.md" in llms and "schema/decor_scheduler-config.v1.json" in llms
    assert "config/validate" in docs and "config/apply" in docs and "require_admin" in docs


def test_json_schema_matches_real_documents() -> None:
    jsonschema = pytest.importorskip("jsonschema")
    schema = json.loads((ROOT / "schema" / "decor_scheduler-config.v1.json").read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator.check_schema(schema)
    from custom_components.decor_scheduler.configdoc import group_to_doc
    from custom_components.decor_scheduler.model import (
        Occasion,
        Pattern,
        PresenceConfig,
        PresenceMode,
        Source,
        SourceKind,
    )
    from custom_components.decor_scheduler.serialize import GroupMeta

    rich = Group(
        "g9",
        "Reich",
        Occasion.CHRISTMAS,
        windows=(win("a", ft(18), ft(23)),),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (Source("person.x", SourceKind.TRACKER),)),
        pattern=Pattern(),
        members=(Member("m", "light.a", "Name", None, 0),),
    )
    doc = {
        "version": 1,
        "revision": 3,
        "settings": {"dawn_rule": True},
        "groups": [group_to_doc(rich, GroupMeta())],
        "archived": [],
    }
    jsonschema.validate(doc, schema)
    doc["groups"][0]["pattern"]["on"]["mode"] = "wild"
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(doc, schema)


def test_json_schema_and_probatio_agree_on_group_fields() -> None:
    from custom_components.decor_scheduler.configdoc import DOC_GROUP_SCHEMA

    schema = json.loads((ROOT / "schema" / "decor_scheduler-config.v1.json").read_text(encoding="utf-8"))
    group = schema["properties"]["groups"]["items"]
    assert {str(k) for k in DOC_GROUP_SCHEMA.schema} == set(group["properties"])
    assert {str(k) for k in DOC_GROUP_SCHEMA.schema if type(k).__name__ == "Required"} == set(group["required"])
