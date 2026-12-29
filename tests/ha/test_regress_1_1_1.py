"""HA-Regressionen für Decor Scheduler 1.1.1."""

from datetime import timedelta

import pytest

from custom_components.decor_scheduler.const import EVENT_SWITCH
from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import Group, Interval, Order, Pattern, StepPattern
from tests.conftest import ft, members, win
from tests.ha.conftest import settle, setup
from tests.ha.wsutil import at


@pytest.mark.parametrize("case", ["single", "overnight", "sequence", "restart"])
async def test_b01_last_window(hass, freezer, bench, store, entry, case):
    overnight = case == "overnight"
    end = at(1, day=12) if overnight else at(23)
    windows = (
        (win("morning", ft(6), ft(9)), win("evening", ft(18), ft(1), next_day=True))
        if overnight
        else (win("evening", ft(18), ft(23)),)
    )
    pattern = Pattern(StepPattern(Order.SEQUENTIAL, Interval.fixed(60))) if case == "sequence" else Pattern()
    freezer.move_to(at(17))
    bench.add("light.a", "light.b")
    store(
        Group(
            "g1",
            "Test",
            windows=windows,
            members=members("light.a", "light.b"),
            pattern=pattern,
            season=Season(FixedDate(12, 1), FixedDate(12, 11)),
        )
    )
    await setup(hass, entry)
    for moment in (at(17, 2), at(18), at(18, 1), at(18, 5)):
        await settle(hass, freezer, moment)
    assert bench.state("light.a") == bench.state("light.b") == "on"
    events = []
    hass.bus.async_listen(EVENT_SWITCH, events.append)
    if case == "restart":
        assert await hass.config_entries.async_unload(entry.entry_id)
        freezer.move_to(end + timedelta(minutes=5))
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done(wait_background_tasks=True)
        bench.register()
        await settle(hass, freezer, end + timedelta(minutes=7))
    else:
        await settle(hass, freezer, end)
    assert bench.state("light.a") == bench.state("light.b") == "off"
    assert [(e.data["reason"], e.data["window"]) for e in events] == [("season_end", "")] * 2


@pytest.fixture
async def rt(hass, freezer, bench, store, entry):
    freezer.move_to(at(12))
    bench.add("light.a", "light.b", "light.c", "light.d")
    store(Group("g1", "Test", windows=(win("abend", ft(18), ft(23)),), members=members("light.a", "light.b")))
    runtime = await setup(hass, entry)
    await settle(hass, freezer, at(12, 2))
    return runtime


async def test_b03_templates(hass, rt, call, hass_storage):
    from homeassistant.helpers.dispatcher import async_dispatcher_connect

    from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, SIGNAL_UPDATE
    from tests.ha.wsutil import ok

    updates = []
    unsub = async_dispatcher_connect(hass, SIGNAL_UPDATE, lambda: updates.append(len(rt.templates)))
    result = await ok(call, "group/save_template", group_id="g1", name="Test")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass_storage[CONFIG_STORE_KEY]["data"]["templates"] == rt.templates
    await ok(call, "template/delete", template_id=result["template_id"])
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass_storage[CONFIG_STORE_KEY]["data"]["templates"] == []
    unsub()
    assert updates == [1, 0]


async def test_b03_tour(hass, rt, call, hass_storage):
    from custom_components.decor_scheduler.const import CONFIG_STORE_KEY
    from tests.ha.wsutil import ok

    await ok(call, "settings/tour", seen=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass_storage[CONFIG_STORE_KEY]["data"]["tour_seen"] == rt.tour_seen


async def test_b03_history(rt):
    snapshot = rt.collect()
    rt.config_history.append({"id": 123})
    assert not snapshot["config_history"]


@pytest.mark.parametrize("via_flow", [False, True])
@pytest.mark.parametrize("action", ["remove", "replace"])
async def test_b04_repairs(hass, rt, call, via_flow, action):
    from custom_components.decor_scheduler.repairs import async_create_fix_flow
    from tests.ha.wsutil import ok

    rev = rt.revision
    key = {"group_id": "g1", "member_id": "m1"}
    data = {"entity_id": "light.c"} if action == "replace" else {}
    if via_flow:
        flow = await async_create_fix_flow(hass, "entity_missing_g1_m1", key)
        flow.hass = hass
        step = getattr(flow, "async_step_" + action)
        await step(data)
        await step(data)
    else:
        await ok(call, "repairs/resolve", action=action, **key, **data)
    assert rt.revision == rev + 1
    assert len(rt.config_history) == 2
    change = rt.config_history[-1]
    assert change["action"] == "member_" + action
    assert bool(change["user_id"]) is not via_flow
    assert change["config"] == rt.snapshot_doc()


@pytest.mark.parametrize("reverse", [False, True])
async def test_b05_swap_restore(rt, call, hass, bench, reverse):
    from tests.ha.wsutil import ok

    rt.apply_groups({"g2": Group("g2", "Tag", windows=(win("tag", ft(9), ft(16)),), members=members("light.c"))})
    rt.commit_config("group_create")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.c") == "on"
    doc = await ok(call, "config/get")
    a, b = doc["groups"]
    a["members"][0], b["members"][0] = b["members"][0], a["members"][0]
    if reverse:
        doc["groups"].reverse()
    await ok(call, "config/apply", config=doc, revision=doc["revision"])
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (bench.state("light.a"), bench.state("light.c")) == ("on", "off")
    await ok(call, "config/restore", history_id=doc["revision"], revision=rt.revision)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (bench.state("light.a"), bench.state("light.c")) == ("off", "on")


async def test_b05_inflight(rt, hass, bench):
    from dataclasses import replace

    from homeassistant.util import dt as dt_util

    old = rt.engine.groups["g1"]
    pending = rt.engine.switch("g1", True, dt_util.utcnow(), members=["m0"])[0]
    new = Group("g2", "Tag", windows=(win("tag", ft(9), ft(16)),), members=(old.members[0],))
    rt.apply_groups({"g2": new, "g1": replace(old, members=old.members[1:])})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.a") == ["turn_on"]
    assert rt.engine.pending["light.a"].cmd.ctx_id != pending.ctx_id
    assert not rt.engine.overrides


async def test_b05_late_echo(rt, hass, bench):
    from dataclasses import replace

    from homeassistant.util import dt as dt_util

    old = rt.engine.groups["g1"]
    bench.ignore.add("light.a")
    await rt._async_send(rt.engine.switch("g1", True, dt_util.utcnow(), members=["m0"]))
    assert bench.sent("light.a") == ["turn_on"]
    bench.ignore.clear()
    new = replace(old, id="g2", members=(old.members[0],))
    rt.apply_groups({"g1": replace(old, members=old.members[1:]), "g2": new})
    bench.hand("light.a", "on", user_id=None)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not rt.engine.overrides
    assert bench.state("light.a") == "off"


@pytest.mark.parametrize("how", ["create", "rename", "same", "late"])
async def test_b06_registry(hass, hass_storage, freezer, bench, store, entry, how):
    from homeassistant.helpers import entity_registry as er
    from homeassistant.helpers import issue_registry as ir

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.test_registry_ids import _boot_with_rid, _entry

    reg = er.async_get(hass)
    old = _entry(hass, "old", "a")
    if how == "late":
        reg.async_remove("light.a")
        _entry(hass, "new", "a")
    runtime = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, old.id)
    hass.states.async_remove("light.a")
    if how != "late":
        reg.async_remove("light.a")
        await hass.async_block_till_done(wait_background_tasks=True)
        if how == "rename":
            _entry(hass, "new", "b")
            reg.async_update_entity("light.b", new_entity_id="light.a")
        else:
            new = _entry(hass, "old" if how == "same" else "new", "a")
            if how == "same":
                assert new.id == old.id
    bench.add("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    if how == "same":
        assert not runtime.unconfirmed and runtime.engine.devices["light.a"].exists
        return
    assert runtime.unconfirmed == {("g1", "m0")}
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    assert not runtime.engine.devices["light.a"].exists
    await settle(hass, freezer, at(18, 1))
    assert not bench.sent("light.a")
    runtime.confirm_member("g1", "m0")
    await hass.async_block_till_done(wait_background_tasks=True)
    runtime._check_registry_ids()
    assert not runtime.unconfirmed
    assert bench.sent("light.a") == ["turn_on"]


async def test_b07_snapshot(hass, freezer, bench, store, entry, monkeypatch):
    from time import process_time

    from custom_components.decor_scheduler import admin, planner
    from custom_components.decor_scheduler.dates import MovableDate
    from tests.conftest import w_abends, w_frueh

    freezer.move_to(at(12))
    groups = []
    for i in range(5):
        ids = [f"light.l{i}_{j}" for j in range(8)]
        bench.add(*ids)
        groups.append(
            Group(
                f"g{i}",
                f"Test {i}",
                windows=(w_abends(), w_frueh(5, 0)),
                members=members(*ids),
                season=Season(MovableDate("advent_1", 0), FixedDate(1, 6)),
            )
        )
    store(*groups)
    runtime = await setup(hass, entry)
    await settle(hass, freezer, at(12, 2))
    admin.state_snapshot(runtime)
    start = process_time()
    for _ in range(3):
        admin.state_snapshot(runtime)
    print("Snapshot ms:", round((process_time() - start) * 1000 / 3, 2))
    count = 0
    original = planner.plan_day_windows

    def counted(*args):
        nonlocal count
        count += 1
        return original(*args)

    monkeypatch.setattr(planner, "plan_day_windows", counted)
    for group in groups:
        planner.season_phase(group, at(12), runtime.engine.ctx)
    assert count == 0


def test_b08_overlapping_secrets():
    from custom_components.decor_scheduler.diagnostics import _scrub

    class ShortFirst(set):
        def __iter__(self):
            return iter(sorted(super().__iter__(), key=len))

    assert _scrub({"note": "person.anna, person.ann"}, ShortFirst({"person.ann", "person.anna"})) == {
        "note": "**REDACTED**, **REDACTED**"
    }


def _presence_group(runtime, source="input_boolean.here", kind="helper"):
    from dataclasses import replace

    from custom_components.decor_scheduler.model import PresenceConfig, PresenceMode, Source, SourceKind

    return replace(
        runtime.engine.groups["g1"],
        windows=(win("day", ft(9), ft(16)),),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source(source, SourceKind(kind)),)),
    )


@pytest.mark.parametrize("how", ["validate", "apply", "save"])
async def test_b09_new_source(hass, rt, call, bench, how):
    from custom_components.decor_scheduler.configdoc import group_to_doc
    from tests.ha.wsutil import ok

    source = "input_boolean.here"
    hass.states.async_set(source, "off")
    group = _presence_group(rt)
    doc = {"groups": [group_to_doc(group)]}
    if how == "validate":
        for state in ("off", "on", "off"):
            hass.states.async_set(source, state)
            report = await ok(call, "config/validate", config=doc)
            assert report["valid"]
            assert len(report["affected"]) == (2 if state == "on" else 0)
            assert source not in rt.engine.sources
    elif how == "apply":
        await ok(call, "config/apply", config=doc, revision=rt.revision)
        assert not rt.engine.kinds("command")
    else:
        rt.async_save_group(group)
        assert not rt.engine.kinds("command")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not bench.sent("light.a")


async def test_b09_away_and_reuse(hass, rt, freezer):
    from dataclasses import replace

    from custom_components.decor_scheduler.model import PresenceConfig

    source = "person.a"
    hass.states.async_set(source, "not_home")
    group = _presence_group(rt, source, "tracker")
    rt.async_save_group(group)
    since = rt.engine.sources[source].last_changed
    await settle(hass, freezer, at(12, 20))
    hass.states.async_set(source, "work")
    await hass.async_block_till_done(wait_background_tasks=True)
    rt.async_save_group(replace(group, name="New"))
    assert rt.engine.sources[source].last_changed == since
    rt.async_save_group(replace(group, presence=PresenceConfig()))
    assert source not in rt.engine.sources
    hass.states.async_set(source, "home")
    rt.async_save_group(group)
    assert rt.engine.sources[source].state == "home"


@pytest.mark.parametrize("endpoint", ["config/validate", "preview", "group/update"])
@pytest.mark.parametrize(
    "case", ["apr", "feb", "leap", "time", "limit", "offset", "days", "interval", "fixed", "absence", "jitter"]
)
async def test_b10_invalid_draft(rt, call, endpoint, case):
    from tests.ha.wsutil import ok

    before = rt.collect()
    group = (await ok(call, "config/get"))["groups"][0]
    start = group["windows"][0]["start"]
    step = group["pattern"]["on"]
    huge = 10**15
    code = "out_of_range"
    if case in ("apr", "feb", "leap", "days"):
        start_date = {"type": "fixed", "month": 4 if case == "apr" else 2, "day": 29 if case == "leap" else 31}
        if case == "days":
            start_date = {"type": "movable", "anchor": "advent_1", "offset_days": huge}
        else:
            code = "invalid_day"
        group["season"] = {"start": start_date, "end": {"type": "fixed", "month": 12, "day": 31}}
    elif case in ("time", "limit"):
        start["time" if case == "time" else "not_before"] = "16:00Z"
        code = "invalid_time"
    elif case == "offset":
        group["windows"][0]["start"] = {"type": "sun", "event": "sunset", "offset_min": huge}
    elif case == "absence":
        group["presence"] = {
            "mode": "only_when_present",
            "sources": [{"kind": "tracker", "entity_id": "person.a", "absent_after_min": huge}],
        }
    elif case == "jitter":
        step["jitter_min"] = huge
    elif case == "fixed":
        step["interval"] = {"type": "fixed", "seconds": huge}
    else:
        step["interval"] = {"type": "random", "min_s": 50, "max_s": 10}
        code = "invalid_interval"
    if endpoint == "group/update":
        msg = await call(endpoint, group=group, revision=rt.meta["g1"].revision)
        assert not msg["success"] and msg["error"]["code"] == "invalid_group", msg
        assert code in str(msg["error"]) and ":" in msg["error"]["message"]
    else:
        report = await ok(call, endpoint, config={"groups": [group]} if endpoint == "config/validate" else group)
        if endpoint == "config/validate":
            assert not report["valid"] and not report["schedule"]
            issues = report["errors"]
        else:
            assert not report["days"]
            issues = report["issues"]
        assert any(issue["path"] and code in issue["code"] for issue in issues)
    assert rt.collect() == before


async def test_b11_panel_scope(hass, rt, call, bench):
    from homeassistant.util import dt as dt_util

    from tests.ha.wsutil import ok

    rt._go(rt.engine.switch_temporarily("g1", True, dt_util.utcnow(), duration=timedelta(hours=1)))
    await hass.async_block_till_done(wait_background_tasks=True)
    await ok(call, "command/clear_override", group_id="g1", member_ids=["m0"])
    await hass.async_block_till_done(wait_background_tasks=True)
    assert (bench.state("light.a"), bench.state("light.b")) == ("off", "on")
    assert set(rt.engine.temps) == {("g1", "m1")}


@pytest.mark.parametrize("how", ["device", "area", "empty", "mixed"])
async def test_b12_targets(hass, rt, how):
    from homeassistant.exceptions import ServiceValidationError
    from homeassistant.helpers import area_registry as ar
    from homeassistant.helpers import device_registry as dr
    from homeassistant.helpers import entity_registry as er

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.conftest import entity_id_of

    deko = entity_id_of(hass, "switch", "g1_decor")
    auto = entity_id_of(hass, "switch", "g1_automation")
    master = entity_id_of(hass, "switch", "central_master")
    reg = er.async_get(hass)
    device = reg.async_get(deko).device_id
    target = {"device_id": device}
    if how == "area":
        area = ar.async_get(hass).async_create("Kitchen")
        dr.async_get(hass).async_update_device(device, area_id=area.id)
        target = {"area_id": area.id}
    if how in ("empty", "mixed"):
        target = {"device_id": reg.async_get(master).device_id} if how == "empty" else {"entity_id": [deko, auto]}
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(
                DOMAIN, "switch_temporarily", {"state": True, "duration": "00:05:00"}, target=target, blocking=True
            )
        assert not rt.engine.temps
        return
    response = await hass.services.async_call(DOMAIN, "get_plan", target=target, blocking=True, return_response=True)
    assert list(response) == [deko] and response[deko]["plan"]
    await hass.services.async_call(
        DOMAIN, "switch_temporarily", {"state": True, "duration": "00:05:00"}, target=target, blocking=True
    )
    assert len(rt.engine.temps) == 2
    await hass.services.async_call(DOMAIN, "clear_override", target=target, blocking=True)
    assert not rt.engine.temps
    await hass.services.async_call(DOMAIN, "pause", {"duration": "00:05:00"}, target=target, blocking=True)
    assert rt.engine.groups["g1"].paused_until is not None


async def test_b14_partial_settings(call):
    from tests.ha.wsutil import ok

    response = await ok(call, "settings/set", history_days=60, echo_s=120, settle_s=200)
    expected = {**response["settings"], "dawn_rule": False}
    for values in ({"dawn_rule": False}, {}):
        doc = await ok(call, "config/get")
        await ok(call, "config/apply", config={"groups": doc["groups"], "settings": values}, revision=doc["revision"])
        assert (await ok(call, "settings/get"))["settings"] == expected


@pytest.mark.parametrize(
    ("cmd", "data"),
    [
        ("member/add", {"group_id": "g1", "entity_id": "light.c", "decor_name": "x" * 81}),
        ("member/set", {"group_id": "g1", "member_id": "m0", "decor_name": "x" * 81}),
        ("group/create", {"occasion": "sonstiges", "name": "x" * 81}),
        ("group/create", {"occasion": "sonstiges", "name": ""}),
        (
            "group/create",
            {"occasion": "sonstiges", "name": "New", "members": [{"entity_id": "light.c", "decor_name": "x" * 81}]},
        ),
        ("group/duplicate", {"group_id": "g1", "name": ""}),
        ("group/duplicate", {"group_id": "g1", "name": "x" * 81}),
        ("group/save_template", {"group_id": "g1", "name": "x" * 81}),
    ],
)
async def test_b15_names(rt, call, cmd, data):
    before = rt.collect()
    result = await call(cmd, **data)
    assert not result["success"] and result["error"]["code"] == "invalid_format"
    assert rt.collect() == before


async def test_b15_boundary(call):
    from tests.ha.wsutil import ok

    for name in ("x" * 80, ""):
        await ok(call, "member/set", group_id="g1", member_id="m0", decor_name=name)


async def test_b16_wait_outside_semaphore(rt, bench):
    import asyncio

    from homeassistant.util import dt as dt_util

    blocked = []
    rt._sem = asyncio.Semaphore(1)

    async def sleep(delay):
        blocked.append(rt._sem.locked())

    rt.sleep = sleep
    await rt._async_send(rt.engine.switch("g1", True, dt_util.utcnow()))
    assert blocked == [False]
    assert len(bench.calls) == 2


@pytest.mark.parametrize("hand", [False, True])
async def test_b16_latest_only(hass, rt, bench, hand):
    from homeassistant.util import dt as dt_util
    from pytest_homeassistant.common import async_capture_events

    events = async_capture_events(hass, EVENT_SWITCH)
    now = dt_util.utcnow()
    old = rt.engine.switch("g1", True, now)
    if hand:
        bench.hand("light.b", "on")
        bench.hand("light.b", "off")
        await hass.async_block_till_done(wait_background_tasks=True)
    else:
        await rt._async_send(rt.engine.switch("g1", False, now, members=["m1"]))
    await rt._async_send(old)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.state("light.b") == "off"
    assert bench.sent("light.b") == ([] if hand else ["turn_off"])
    assert [event.context.id for event in events] == [ctx.id for _, _, ctx in bench.calls]


async def test_b16_discarded_catchup(hass, rt):
    from homeassistant.util import dt as dt_util

    from custom_components.decor_scheduler.const import EVENT_CATCHUP

    events = []
    hass.bus.async_listen(EVENT_CATCHUP, events.append)
    rt.engine.set_device("light.a", "on")
    cmds = rt.engine.reconcile_all(dt_util.utcnow())
    assert cmds
    rt.engine.set_device("light.a", "off")
    await rt._async_send(cmds)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not events


async def test_b17_sources(hass, rt, freezer):
    from dataclasses import replace

    from homeassistant.helpers import entity_registry as er

    from custom_components.decor_scheduler import admin
    from custom_components.decor_scheduler.model import Subgroup

    reg = er.async_get(hass)
    reg.async_get_or_create("person", "demo", "uid", suggested_object_id="a")
    hass.states.async_set("person.a", "not_home")
    group = _presence_group(rt, "person.a", "tracker")
    group = replace(group, subgroups=(Subgroup("s", presence_mode="own", presence=group.presence),))
    rt.async_save_group(group)
    rt.async_save_group(replace(group, id="archive", members=()))
    rt.archive_group("archive")
    rt.commit_config("group_update")
    admin.save_template(rt, "g1", "Test", None)
    before = rt.collect()
    since = rt.engine.sources["person.a"].last_changed
    await settle(hass, freezer, at(12, 10))
    reg.async_update_entity("person.a", new_entity_id="person.b")
    hass.states.async_set("person.b", "work")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert "person.a" not in rt.engine.sources
    source = rt.engine.sources["person.b"]
    assert (source.state, source.last_changed) == ("work", since)
    for g in (rt.engine.groups["g1"], rt.engine.archived["archive"]):
        assert g.presence.sources[0].entity_id == g.subgroups[0].presence.sources[0].entity_id == "person.b"
    assert "person.a" not in str(rt.templates) + str(rt.config_history)
    assert "person.a" in str(before["templates"]) and "person.a" in str(before["config_history"])
    hass.states.async_set("person.b", "home")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.engine.sources["person.b"].state == "home"


async def test_b17_undo_member(hass, rt, call, bench):
    from tests.ha.wsutil import ok

    rev = rt.revision
    bench.add("light.new")
    rt._follow_rename("light.a", "light.new")
    assert rt.revision == rev + 1
    assert "light.a" not in str(rt.config_history)
    await ok(call, "config/restore", history_id=rev, revision=rt.revision)
    assert rt.engine.groups["g1"].members[0].entity_id == "light.new"


async def test_b18_settings_history(rt, freezer, call):
    from custom_components.decor_scheduler.configdoc import diff_docs, summarize
    from tests.ha.wsutil import ok

    rev = rt.revision
    initial = rt.snapshot_doc()
    await ok(call, "settings/set", history_days=20)
    freezer.move_to(at(12, 12))
    await ok(call, "settings/set", echo_s=60)
    assert len(rt.config_history) == 2
    latest = rt.config_history[-1]
    assert latest["id"] == rt.revision == rev + 2
    assert latest["config"] == rt.snapshot_doc()
    assert latest["summary"] == summarize(diff_docs(initial, rt.snapshot_doc()))
    freezer.move_to(at(12, 23))
    await ok(call, "settings/set", echo_s=70)
    assert len(rt.config_history) == 3
    await ok(call, "member/set", group_id="g1", member_id="m0", decor_name="X")
    await ok(call, "settings/set", echo_s=80)
    assert len(rt.config_history) == 5
    rt.apply_settings({"echo_s": 90})
    rt.commit_config("settings", "other")
    assert len(rt.config_history) == 6


async def test_b19_save_deadline(hass, freezer, hass_storage):
    from custom_components.decor_scheduler.const import EVENTS_STORE_KEY
    from custom_components.decor_scheduler.engine import LogEntry
    from custom_components.decor_scheduler.store import HistoryStore

    history = HistoryStore(hass)
    for minute in range(5):
        await settle(hass, freezer, at(12, minute))
        history.add([LogEntry(at(12, minute), "command", "g1", "m0", str(minute))])
        history.async_schedule_save(at(12, minute))
    await settle(hass, freezer, at(12, 5, 1))
    assert EVENTS_STORE_KEY in hass_storage
    assert hass_storage[EVENTS_STORE_KEY]["data"]["entries"] == history.entries


@pytest.mark.parametrize("legacy", [False, True])
async def test_b20_archive_profiles(rt, legacy):
    from dataclasses import replace

    from custom_components.decor_scheduler.model import LightPoint

    group = rt.engine.groups["g1"]
    window = replace(group.windows[0], light_profiles={"m0": (LightPoint(50),)})
    rt.async_save_group(replace(group, windows=(window,)))
    rt.archive_group("g1", with_devices=False)
    if legacy:
        rt.engine.archived["g1"] = replace(rt.engine.archived["g1"], windows=(window,))
        rt.restore_group("g1")
        group = rt.engine.groups["g1"]
    else:
        group = rt.engine.archived["g1"]
    assert not group.members
    assert not group.windows[0].light_profiles


@pytest.mark.parametrize("early", [True, False])
async def test_b21_appearing(hass, freezer, bench, store, entry, early):
    freezer.move_to(at(19))
    store(Group("g1", "Test", windows=(win("w", ft(18), ft(22)),), members=members("light.a")))
    runtime = await setup(hass, entry)
    if not early:
        await settle(hass, freezer, at(19, 2))
    bench.add("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    if early:
        assert not bench.calls
        await settle(hass, freezer, at(19, 2))
    assert bench.state("light.a") == "on"
    bench.hand("light.a", "off")
    await hass.async_block_till_done(wait_background_tasks=True)
    hass.states.async_remove("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    bench.add("light.a", state="on")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert runtime.engine.overrides[("g1", "m0")].state is False
    assert bench.state("light.a") == "off"


async def test_b21_failed_rename(rt, hass, bench):
    rt.engine.failed.add("light.a")
    rt._follow_rename("light.a", "light.new")
    assert rt.engine.failed == {"light.new"}
    bench.add("light.new", state="unavailable")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.engine.failed == {"light.new"}
    bench.add("light.new", state="off")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not rt.engine.failed


@pytest.mark.parametrize("case", ["on", "off", "offline", "ignore", "controlled", "settling"])
async def test_b22_restore_once(hass, freezer, bench, store, entry, case):
    freezer.move_to(at(19))
    state = "unavailable" if case == "offline" else ("off" if case == "off" else "on")
    bench.add("light.a", state=state)
    if case == "ignore":
        bench.ignore.add("light.a")
    expiry = at(19, 0, 20) if case == "settling" else at(18, 30)
    store(
        Group(
            "g1",
            "Test",
            automation_enabled=case == "controlled",
            windows=(win("w", ft(18), ft(22)),),
            members=members("light.a"),
        ),
        temporaries=[
            {
                "group": "g1",
                "member": "m0",
                "state": state != "off",
                "until": expiry.isoformat(),
                "restore": state == "off",
            }
        ],
    )
    runtime = await setup(hass, entry)
    await settle(hass, freezer, at(19, 0, 40))
    assert not bench.calls
    await settle(hass, freezer, at(19, 1, 1))
    assert not runtime.engine.temps
    if case == "offline":
        bench.add("light.a", state="on")
    await settle(hass, freezer, at(19, 4))
    expected = [] if case in ("controlled", "offline") else ["turn_on" if case == "off" else "turn_off"]
    assert bench.sent("light.a") == expected


@pytest.mark.parametrize("case", ["manual", "temporary", "paused", "master", "away", "subgroup", "season", "empty"])
async def test_b23_timed_window(hass, freezer, rt, case):
    from dataclasses import replace

    from homeassistant.util import dt as dt_util

    from custom_components.decor_scheduler.model import Subgroup

    freezer.move_to(at(19))
    now = dt_util.utcnow()
    engine = rt.engine
    group = engine.groups["g1"]
    if case == "manual":
        engine.switch("g1", False, now)
    elif case == "temporary":
        engine.switch_temporarily("g1", False, now, duration=timedelta(hours=1))
    elif case == "paused":
        engine.pause("g1", now + timedelta(hours=1), now)
    elif case == "master":
        engine.set_master(False, now)
    elif case == "away":
        engine.groups["g1"] = replace(group, presence=_presence_group(rt).presence)
        engine.source_changed("input_boolean.here", "off", now)
    elif case == "subgroup":
        engine.groups["g1"] = replace(
            group,
            subgroups=(Subgroup("s", automation_enabled=False, early_end={"abend": ft(20)}),),
            members=members("light.a", subgroup="s"),
        )
        assert rt.in_window("g1")
        freezer.move_to(at(20))
    elif case == "season":
        engine.groups["g1"] = replace(group, season=Season(FixedDate(1, 1), FixedDate(1, 2)))
    else:
        engine.groups["g1"] = replace(group, members=())
    assert rt.in_window("g1") is (case not in ("subgroup", "season", "empty"))
    freezer.move_to(at(23))
    assert not rt.in_window("g1")


@pytest.mark.parametrize(
    ("domain", "kind", "value"),
    [
        ("person", "tracker", "not_home"),
        ("device_tracker", "tracker", "not_home"),
        ("binary_sensor", "motion", "off"),
        ("input_boolean", "helper", "off"),
    ],
)
async def test_r04_source_gap(hass, rt, bench, freezer, domain, kind, value):
    from homeassistant.helpers import entity_registry as er

    old, new = f"{domain}.before", f"{domain}.after"
    reg = er.async_get(hass)
    reg.async_get_or_create(domain, "demo", "uid", suggested_object_id="before")
    hass.states.async_set(old, value)
    rt.async_save_group(_presence_group(rt, old, kind))
    since = rt.engine.sources[old].last_changed
    await settle(hass, freezer, at(14))
    before = bench.sent("light.a")
    reg.async_update_entity(old, new_entity_id=new)
    hass.states.async_remove(old)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert ("source", new) in rt.problems()
    assert rt.engine.sources[new].state is None
    assert bench.sent("light.a") == before
    hass.states.async_set(new, value)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert ("source", new) not in rt.problems()
    assert rt.engine.sources[new].last_changed == since
    assert bench.sent("light.a") == before


async def test_r04_source_changed_on_rename(hass, rt, freezer, bench):
    from homeassistant.helpers import entity_registry as er

    reg = er.async_get(hass)
    reg.async_get_or_create("input_boolean", "demo", "uid", suggested_object_id="here")
    hass.states.async_set("input_boolean.here", "off")
    rt.async_save_group(_presence_group(rt))
    await settle(hass, freezer, at(13))
    reg.async_update_entity("input_boolean.here", new_entity_id="input_boolean.new")
    hass.states.async_remove("input_boolean.here")
    hass.states.async_set("input_boolean.new", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.engine.sources["input_boolean.new"].last_changed == at(13)
    assert bench.state("light.a") == "on"


async def test_r04_long_source_gap(hass, rt, freezer):
    from homeassistant.helpers import entity_registry as er

    reg = er.async_get(hass)
    reg.async_get_or_create("person", "demo", "uid", suggested_object_id="x")
    hass.states.async_set("person.x", "not_home")
    rt.async_save_group(_presence_group(rt, "person.x", "tracker"))
    await settle(hass, freezer, at(13))
    reg.async_update_entity("person.x", new_entity_id="person.y")
    hass.states.async_remove("person.x")
    await settle(hass, freezer, at(14))
    assert ("source", "person.y") in rt.problems()
    hass.states.async_set("person.y", "not_home")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.engine.sources["person.y"].last_changed == at(14)


@pytest.mark.parametrize("preview", [False, True])
async def test_r05_archive_swap(hass, hass_storage, freezer, bench, store, entry, preview):
    from homeassistant.helpers import entity_registry as er
    from homeassistant.helpers import issue_registry as ir

    from custom_components.decor_scheduler import admin
    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.test_registry_ids import _boot_with_rid, _entry

    old = _entry(hass, "old", "a")
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, old.id)
    rt.archive_group("g1")
    await settle(hass, freezer, at(19))
    hass.states.async_remove("light.a")
    er.async_get(hass).async_remove("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert _entry(hass, "new", "a").id != old.id
    bench.add("light.a")
    if preview:
        dry = admin.restore_check(rt, "g1")
        assert not dry["would_switch"]
    rt.restore_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not bench.sent("light.a")
    assert rt.unconfirmed == {("g1", "m0")}
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    rt.confirm_member("g1", "m0")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.a") == ["turn_on"]


async def test_r08_restart_after_temporary_and_season(hass, freezer, bench, store, entry):
    freezer.move_to(at(19, 5))
    bench.add("light.a", state="on")
    group = Group(
        "g1",
        "Test",
        windows=(win("day", ft(16), ft(19)),),
        members=members("light.a"),
        season=Season(FixedDate(12, 1), FixedDate(12, 11)),
    )
    store(
        group,
        season_end_pending={"g1": at(19).isoformat()},
        temporaries=[{"group": "g1", "member": "m0", "state": True, "until": at(18, 30).isoformat(), "restore": False}],
    )
    rt = await setup(hass, entry)
    bench.ignore.add("light.a")
    await settle(hass, freezer, at(19, 6, 1))
    assert not rt.engine.temps
    assert bench.sent("light.a") == ["turn_off"]
    bench.ignore.clear()
    await settle(hass, freezer, at(19, 7, 30))
    assert bench.sent("light.a") == ["turn_off", "turn_off"]
    assert bench.state("light.a") == "off"


@pytest.mark.parametrize("endpoint", ["config/validate", "preview", "group/update"])
@pytest.mark.parametrize("mode", ["inherit", "none"])
@pytest.mark.parametrize("case", ["offset", "time", "absence", "incomplete"])
async def test_r09_dormant_presence(rt, call, endpoint, mode, case):
    from tests.ha.wsutil import ok

    group = (await ok(call, "config/get"))["groups"][0]
    rule = {"mode": "early_off_when_present", "sources": []}
    if case == "offset":
        rule["early_off_at"] = {"type": "sun", "event": "sunset", "offset_min": 10**15}
    elif case == "time":
        rule["early_off_at"] = {"type": "time", "time": "16:00Z"}
    elif case == "absence":
        rule["sources"] = [{"kind": "tracker", "entity_id": "person.a", "absent_after_min": 10**15}]
    group["subgroups"] = [{"id": "s", "name": "S", "presence": mode, "presence_config": rule}]
    args = {"config": {"groups": [group]} if endpoint == "config/validate" else group}
    if endpoint == "group/update":
        args = {"group": group, "revision": rt.meta["g1"].revision}
    msg = await call(endpoint, **args)
    if case == "incomplete":
        assert msg["success"]
        assert "presence_without_source" not in str(msg)
        assert "early_off_without_time" not in str(msg)
        assert "early_off_never_effective" not in str(msg)
    elif endpoint == "group/update":
        assert not msg["success"] and msg["error"]["code"] == "invalid_group"
        assert ("invalid_time" if case == "time" else "out_of_range") in msg["error"]["message"]
    else:
        assert msg["success"]
        report = msg["result"]
        issues = report["errors" if endpoint == "config/validate" else "issues"]
        assert [i["code"] for i in issues] == ["invalid_time" if case == "time" else "out_of_range"]


async def test_r10_no_unsent_echo(rt, hass, bench, freezer):
    e = rt.engine
    old = e.switch("g1", True, at(12, 2), members=["m0"])
    await rt._async_send(e.switch("g1", False, at(12, 2), members=["m0"]))
    await rt._async_send(old)
    assert bench.sent("light.a") == ["turn_off"]
    freezer.move_to(at(12, 2, 5))
    bench.hand("light.a", "on", user_id=None)
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(12, 2, 18))
    assert bench.state("light.a") == "on"
    assert ("g1", "m0") in e.overrides


@pytest.mark.parametrize("target", ["group.deko", "switch.deko_gruppe"])
async def test_r12_group_target(hass, rt, target):
    from types import SimpleNamespace

    from homeassistant.helpers.group import GenericGroup

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.conftest import entity_id_of

    deko = entity_id_of(hass, "switch", "g1_decor")
    if target.startswith("switch."):
        entity = SimpleNamespace(hass=hass, entity_id=target)
        entity.group = GenericGroup(entity, [deko])
        entity.group.async_added_to_hass()
    hass.states.async_set(target, "off", {"entity_id": [deko]})
    await hass.services.async_call(
        DOMAIN,
        "switch_temporarily",
        {"state": True, "duration": "00:05:00"},
        target={"entity_id": target},
        blocking=True,
    )
    assert len(rt.engine.temps) == 2


async def test_r12_denied_wrong_target(hass, rt, hass_read_only_user):
    from homeassistant.core import Context
    from homeassistant.exceptions import Unauthorized

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.conftest import entity_id_of

    auto = entity_id_of(hass, "switch", "g1_automation")
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN,
            "switch_temporarily",
            {"state": True, "duration": "00:05:00"},
            target={"entity_id": auto},
            blocking=True,
            context=Context(user_id=hass_read_only_user.id),
        )
    assert not rt.engine.temps


async def test_r12_unavailable_matching_target(hass, rt, monkeypatch):
    from custom_components.decor_scheduler.const import DOMAIN
    from custom_components.decor_scheduler.switch import DekoSwitch
    from tests.ha.conftest import entity_id_of

    deko = entity_id_of(hass, "switch", "g1_decor")
    monkeypatch.setattr(DekoSwitch, "available", property(lambda self: False))
    await hass.services.async_call(
        DOMAIN,
        "switch_temporarily",
        {"state": True, "duration": "00:05:00"},
        target={"entity_id": deko},
        blocking=True,
    )
    assert not rt.engine.temps


async def test_r13_failed_attribute_change(hass, rt, bench):
    rt.engine.failed.add("light.a")
    assert bench.state("light.a") == "off"
    hass.states.async_set("light.a", "off", {"linkquality": 99})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert ("failed", "light.a") in rt.problems()
    bench.hand("light.a", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert ("failed", "light.a") not in rt.problems()


async def test_r14_restore_dry_run_presence(hass, rt, call, bench):
    from tests.ha.wsutil import ok

    source = "input_boolean.here"
    hass.states.async_set(source, "off")
    rt.async_save_group(_presence_group(rt))
    rt.archive_group("g1")
    assert source not in rt.engine.sources
    dry = await ok(call, "group/restore", group_id="g1", dry_run=True)
    assert not dry["would_switch"]
    assert source not in rt.engine.sources
    rt.restore_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not bench.sent("light.a")


@pytest.mark.parametrize("how", ["create", "edit", "restore", "remove"])
async def test_r15_last_season_window(hass, freezer, bench, store, entry, how):
    from dataclasses import replace

    freezer.move_to(at(22, 57))
    bench.add("light.a")
    group = Group("g1", "Test", windows=(win("abend", ft(18), ft(23)),), members=members("light.a"))
    seasonal = replace(group, season=Season(FixedDate(12, 1), FixedDate(12, 11)))
    if how == "create":
        store()
    else:
        store(seasonal if how == "remove" else group)
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(22, 58, 5))
    if how == "remove":
        assert "g1" in rt.engine.season_end_pending
        rt.async_save_group(group)
        assert "g1" not in rt.engine.season_end_pending
        return
    if how == "restore":
        rt.archive_group("g1")
        rt.engine.archived["g1"] = seasonal
        rt.restore_group("g1")
    else:
        rt.async_save_group(seasonal)
    assert rt.engine.season_end_pending.get("g1") == at(23)
    await hass.async_block_till_done(wait_background_tasks=True)
    if how == "restore":
        # Reaktivierte Entitäten lösen nach einigen Sekunden einen HA-Reload aus.
        await settle(hass, freezer, at(22, 58, 40))
        assert entry.runtime_data.engine.season_end_pending["g1"] == at(23)
    assert bench.state("light.a") == "on"
    await settle(hass, freezer, at(23, 0, 5))
    assert bench.state("light.a") == "off"


@pytest.mark.parametrize("reverse", [True, False])
async def test_r16_move_unconfirmed(hass, hass_storage, freezer, bench, store, entry, reverse):
    from dataclasses import replace

    from homeassistant.helpers import entity_registry as er

    from tests.ha.test_registry_ids import _boot_with_rid, _entry

    old = _entry(hass, "old", "a")
    er.async_get(hass).async_remove("light.a")
    _entry(hass, "new", "a")
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, old.id)
    assert rt.unconfirmed == {("g1", "m0")}
    g2 = Group("g2", "Tag", windows=(win("day", ft(9), ft(16)),), members=members("light.a"))
    g1 = replace(rt.engine.groups["g1"], members=())
    rt.apply_groups({"g2": g2, "g1": g1} if reverse else {"g1": g1, "g2": g2})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not rt.unconfirmed
    assert bench.sent("light.a") == ["turn_on"]


async def test_r17_history_clock_jump(hass, freezer, hass_storage):
    from custom_components.decor_scheduler.const import EVENTS_STORE_KEY
    from custom_components.decor_scheduler.engine import LogEntry
    from custom_components.decor_scheduler.store import HistoryStore

    history = HistoryStore(hass)
    for hour in (13, 12):
        now = at(hour)
        freezer.move_to(now)
        history.add([LogEntry(now, "command", "g1", "m0", str(hour))])
        history.async_schedule_save(now)
    await settle(hass, freezer, at(12, 5, 1))
    assert EVENTS_STORE_KEY in hass_storage
    assert hass_storage[EVENTS_STORE_KEY]["data"]["entries"] == history.entries


@pytest.mark.parametrize("how", ["plan", "manual", "temporary"])
@pytest.mark.parametrize("swap", ["live", "restart", "late"])
async def test_s01_archive_does_not_block_active(hass, hass_storage, freezer, bench, store, entry, swap, how):
    from homeassistant.helpers import entity_registry as er
    from homeassistant.helpers import issue_registry as ir

    from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN
    from tests.ha.test_registry_ids import _entry

    freezer.move_to(at(12))
    old = _entry(hass, "old", "a")
    current = old
    if swap != "live":
        er.async_get(hass).async_remove("light.a")
        current = _entry(hass, "new", "a")
    if swap != "late":
        bench.add("light.a")
    store(*(Group(g, g, windows=(win("evening", ft(18), ft(23)),), members=members("light.a")) for g in ("g1", "g2")))
    active, archived = hass_storage[CONFIG_STORE_KEY]["data"]["groups"]
    active["members"][0]["registry_id"] = current.id
    archived["members"][0]["registry_id"] = old.id
    archived["status"] = "archived"
    archived["archive"] = {"at": at(11).isoformat(), "with_devices": True, "enabled": []}
    rt = await setup(hass, entry)
    if swap == "late":
        bench.add("light.a")
    await settle(hass, freezer, at(12, 2))
    if swap == "live":
        hass.states.async_remove("light.a")
        er.async_get(hass).async_remove("light.a")
        await hass.async_block_till_done(wait_background_tasks=True)
        _entry(hass, "new", "a")
        bench.add("light.a")
        await hass.async_block_till_done(wait_background_tasks=True)
        assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
        rt.confirm_member("g1", "m0")
    assert not ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g2_m0")
    assert not bench.calls
    if how == "plan":
        await settle(hass, freezer, at(18, 1))
    elif how == "manual":
        rt.deko_switch("g1", True)
    else:
        rt.switch_temporarily("g1", True, duration=timedelta(minutes=10))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.a") == ["turn_on"]


@pytest.mark.parametrize("restart", [False, True])
async def test_s01_restore_requires_confirmation(hass, hass_storage, freezer, bench, store, entry, restart):
    from homeassistant.helpers import entity_registry as er
    from homeassistant.helpers import issue_registry as ir

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.test_registry_ids import _boot_with_rid, _entry

    old = _entry(hass, "old", "a")
    rt = await _boot_with_rid(hass, hass_storage, freezer, bench, store, entry, old.id)
    rt.archive_group("g1")
    await settle(hass, freezer, at(19))
    hass.states.async_remove("light.a")
    er.async_get(hass).async_remove("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    _entry(hass, "new", "a")
    bench.add("light.a")
    await hass.async_block_till_done(wait_background_tasks=True)
    rt.restore_group("g1")
    assert not any(e[3] == "command" for e in rt.history.entries)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not bench.sent("light.a")
    assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    if restart:
        # HA lädt nach Aktivierung der Entitäten den Konfigurationseintrag neu.
        await settle(hass, freezer, at(19, 0, 40))
        assert entry.runtime_data is not rt
        rt = entry.runtime_data
        bench.register()
        await settle(hass, freezer, at(19, 2))
        assert not bench.sent("light.a")
        assert ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    rt.confirm_member("g1", "m0")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not ir.async_get(hass).async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    assert bench.sent("light.a") == ["turn_on"]


@pytest.mark.parametrize("how", ["edit", "archive", "undo"])
async def test_s02_old_season_end(hass, rt, freezer, bench, call, entry, how):
    from dataclasses import replace

    from tests.ha.wsutil import ok

    group = replace(rt.engine.groups["g1"], season=Season(FixedDate(12, 1), FixedDate(12, 11)))
    rt.apply_groups({"g1": group})
    rt.commit_config("season")
    rev = rt.revision
    await settle(hass, freezer, at(12, 10))
    assert rt.engine.season_end_pending["g1"] == at(23)
    if how == "edit":
        rt.apply_groups({"g1": replace(group, season=Season(FixedDate(4, 1), FixedDate(4, 10)))})
        bench.hand("light.a", "on")
        await settle(hass, freezer, at(20))
        await settle(hass, freezer, at(23, 6))
    elif how == "archive":
        rt.archive_group("g1")
        await hass.async_block_till_done(wait_background_tasks=True)
        november = at(15, day=20).replace(year=2027, month=11)
        await settle(hass, freezer, november)
        bench.hand("light.a", "on")
        await hass.async_block_till_done(wait_background_tasks=True)
        rt.restore_group("g1")
        await hass.async_block_till_done(wait_background_tasks=True)
        await settle(hass, freezer, november + timedelta(seconds=40))
        assert entry.runtime_data is not rt
        bench.register()
        await settle(hass, freezer, november + timedelta(minutes=3))
    else:
        await ok(call, "group/delete", group_id="g1")
        await settle(hass, freezer, at(12, day=13))
        bench.hand("light.a", "on")
        await hass.async_block_till_done(wait_background_tasks=True)
        await ok(call, "config/restore", history_id=rev, revision=rt.revision)
        await settle(hass, freezer, at(12, 6, day=13))
    assert bench.state("light.a") == "on"
    assert not bench.sent("light.a")


async def test_s02_archived_deadline_from_110(hass, hass_storage, freezer, bench, store, entry):
    from custom_components.decor_scheduler.const import CONFIG_STORE_KEY

    freezer.move_to(at(12, day=13))
    bench.add("light.a", state="on")
    group = Group(
        "g1",
        "Test",
        windows=(win("abend", ft(18), ft(23)),),
        members=members("light.a"),
        season=Season(FixedDate(12, 1), FixedDate(12, 11)),
        automation_enabled=False,
    )
    store(group, season_end_pending={"g1": at(23).isoformat()})
    raw = hass_storage[CONFIG_STORE_KEY]["data"]["groups"][0]
    raw["status"] = "archived"
    raw["archive"] = {"at": at(11).isoformat(), "with_devices": True, "enabled": []}
    rt = await setup(hass, entry)
    assert "g1" in rt.engine.archived
    assert not rt.collect()["season_end_pending"]
    rt.restore_group("g1")
    await settle(hass, freezer, at(12, 2, day=13))
    assert not bench.calls
    assert bench.state("light.a") == "on"


@pytest.mark.parametrize("service", ["pause", "switch_temporarily", "clear_override", "get_plan"])
@pytest.mark.parametrize("mixed", [False, True])
async def test_s03_archived_target(hass, rt, caplog, mixed, service):
    from homeassistant.exceptions import HomeAssistantError

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.conftest import entity_id_of

    rt.async_save_group(Group("g2", "Test2", windows=(win("abend", ft(18), ft(23)),), members=members("light.c")))
    await hass.async_block_till_done(wait_background_tasks=True)
    kind = "automation" if service == "pause" else "decor"
    active, archived = (entity_id_of(hass, "switch", f"{g}_{kind}") for g in ("g1", "g2"))
    rt.archive_group("g2")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get(archived) is None
    data = {"duration": "00:10:00"} if service in ("pause", "switch_temporarily") else {}
    if service == "switch_temporarily":
        data["state"] = True
    if service == "clear_override":
        rt.deko_switch("g1", True)
        assert len(rt.engine.overrides) == 2
    caplog.clear()
    request = hass.services.async_call(
        DOMAIN,
        service,
        data,
        target={"entity_id": [archived, active] if mixed else [archived]},
        blocking=True,
        return_response=service == "get_plan",
    )
    if service == "get_plan" and not mixed:
        with pytest.raises(HomeAssistantError, match="did not match any entities"):
            await request
    else:
        response = await request
        if service == "get_plan":
            assert list(response) == [active] and response[active]["plan"]
        elif service == "pause":
            assert (rt.engine.groups["g1"].paused_until is not None) == mixed

        elif service == "switch_temporarily":
            assert len(rt.engine.temps) == (2 if mixed else 0)
        else:
            assert len(rt.engine.overrides) == (0 if mixed else 2)
    assert any(r.name == "homeassistant.helpers.service" and archived in r.message for r in caplog.records)


async def test_s03_wrong_archived_switch(hass, rt):
    from homeassistant.exceptions import ServiceValidationError

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.conftest import entity_id_of

    wrong = entity_id_of(hass, "switch", "g1_decor")
    rt.archive_group("g1")
    await hass.async_block_till_done(wait_background_tasks=True)
    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(
            DOMAIN, "pause", {"duration": "00:10:00"}, target={"entity_id": wrong}, blocking=True
        )
    assert err.value.translation_key == "wrong_target"


async def test_s04_transfer_presence_source_on_delete(hass, rt, freezer, bench, call):
    from dataclasses import replace

    from custom_components.decor_scheduler.configdoc import group_to_doc
    from tests.ha.wsutil import ok

    source = "person.a"
    hass.states.async_set(source, "not_home")
    group = _presence_group(rt, source, "tracker")
    rt.apply_groups({"g2": replace(group, id="g2", name="Test2", members=members("light.c"))})
    rt.commit_config("create")
    since = rt.engine.sources[source].last_changed
    await settle(hass, freezer, at(12, 30))
    hass.states.async_set(source, "work")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert rt.engine.sources[source].last_changed == since
    await ok(call, "config/apply", config={"groups": [group_to_doc(group)]}, revision=rt.revision, delete_missing=True)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert set(rt.engine.groups) == {"g1"}
    assert rt.engine.sources[source].last_changed == since
    assert not bench.sent("light.a")


@pytest.mark.parametrize("initial", ["off", None])
async def test_s07_back_online_while_settling(hass, freezer, bench, store, entry, initial):
    freezer.move_to(at(19))
    if initial:
        bench.add("light.a", state=initial)
    store(Group("g1", "Test", windows=(win("abend", ft(18), ft(23)),), members=members("light.a")))
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(19, 0, 10))
    bench.add("light.a", state="unavailable")
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(19, 0, 20))
    bench.add("light.a", state="off")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not bench.calls
    assert not rt.engine.pending
    assert [e[3] for e in rt.history.entries if e[3] in ("unavailable", "back_online")] == [
        "unavailable",
        "back_online",
    ]
    await settle(hass, freezer, at(19, 2))
    assert bench.sent("light.a") == ["turn_on"]
    assert sum(e[3] == "back_online" for e in rt.history.entries) == 1


@pytest.mark.parametrize("identified", [False, True])
async def test_s01_archive_rename_does_not_redirect_active(
    hass, hass_storage, freezer, bench, store, entry, identified
):
    from custom_components.decor_scheduler.const import CONFIG_STORE_KEY
    from tests.ha.test_registry_ids import _entry

    freezer.move_to(at(12))
    current = _entry(hass, "current", "a")
    moved = _entry(hass, "old", "b")
    bench.add("light.a", "light.b")
    store(*(Group(g, g, windows=(win("evening", ft(18), ft(23)),), members=members("light.a")) for g in ("g1", "g2")))
    active, archived = hass_storage[CONFIG_STORE_KEY]["data"]["groups"]
    active["members"][0]["registry_id"] = current.id if identified else None
    archived["members"][0]["registry_id"] = moved.id
    archived["status"] = "archived"
    archived["archive"] = {"at": at(11).isoformat(), "with_devices": True, "enabled": []}
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(12, 2))
    await settle(hass, freezer, at(18, 1))
    assert rt.engine.archived["g2"].members[0].entity_id == "light.b"
    assert bench.sent("light.b") == []
    assert bench.sent("light.a") == ["turn_on"]
    assert not rt.config_history


@pytest.fixture
async def named(hass, rt):
    """Zwei aktive Gruppen und eine archivierte mit je mehreren Deko-Namen, g1 auch mit Untergruppe."""
    from dataclasses import replace

    from custom_components.decor_scheduler.model import Subgroup

    group = rt.engine.groups["g1"]
    a, b = group.members
    subgroups = (Subgroup("s", "Balkon"),)
    rt.apply_groups(
        {
            "g1": replace(
                group,
                subgroups=subgroups,
                members=(
                    replace(a, decor_name="A"),
                    replace(b, decor_name="B"),
                    replace(a, id="s0", entity_id="light.s0", decor_name="S0", subgroup_id="s", order=2),
                    replace(a, id="s1", entity_id="light.s1", decor_name="S1", subgroup_id="s", order=3),
                ),
            ),
            "g2": replace(
                group,
                id="g2",
                name="Zwei",
                members=tuple(replace(m, entity_id=f"light.g2{m.id}", decor_name=m.id) for m in group.members),
            ),
            "g3": replace(
                group,
                id="g3",
                name="Drei",
                members=tuple(replace(m, entity_id=f"light.g3{m.id}", decor_name=m.id) for m in group.members),
            ),
        }
    )
    rt.archive_group("g3")
    rt.commit_config("setup")
    await hass.async_block_till_done(wait_background_tasks=True)
    return rt


@pytest.mark.parametrize(
    ("scope", "touched", "left"),
    [
        ({"group_id": "g1"}, {"g1"}, 0),
        ({"group_id": "g1", "only_main": True}, {"g1"}, 2),
        ({"group_id": "g1", "subgroup_id": "s"}, {"g1"}, 2),
        ({"group_id": "g1", "member_id": "m0"}, {"g1"}, 3),
        ({}, {"g1", "g2"}, 0),
        ({"include_archived": True}, {"g1", "g2", "g3"}, 0),
    ],
)
async def test_t01_names_reset_revision(named, call, scope, touched, left):
    from tests.ha.wsutil import ok

    before = {gid: meta.revision for gid, meta in named.meta.items()}
    revision, entries = named.revision, len(named.config_history)
    await ok(call, "names/reset", **scope, dry_run=True)
    assert {gid: meta.revision for gid, meta in named.meta.items()} == before
    await ok(call, "names/reset", **scope)
    assert {gid: meta.revision - before[gid] for gid, meta in named.meta.items()} == {
        gid: int(gid in touched) for gid in before
    }
    assert named.revision == revision + 1 and len(named.config_history) == entries + 1
    assert sum(bool(m.decor_name) for m in named.engine.groups["g1"].members) == left
    # Ohne verbleibende Namen ist nichts betroffen.
    before = {gid: meta.revision for gid, meta in named.meta.items()}
    await ok(call, "names/reset", **scope)
    assert {gid: meta.revision for gid, meta in named.meta.items()} == before


@pytest.mark.parametrize("how", ["add", "move", "remove", "replace"])
async def test_t01_member_commands_revision(named, call, bench, how):
    from tests.ha.wsutil import fail, ok

    before = {gid: meta.revision for gid, meta in named.meta.items()}
    touched = {"g1"}
    bench.add("light.new")
    if how == "add":
        await ok(call, "member/add", group_id="g1", entity_id="light.new", move=True)
    elif how == "move":
        await ok(call, "member/add", group_id="g1", entity_id="light.g2m0", move=True)
        touched = {"g1", "g2"}
    elif how == "remove":
        await ok(call, "member/remove", group_id="g1", member_id="m0", turn_off=True)
    else:
        # Aus einer anderen Gruppe lässt sich ein Gerät nicht ersetzend übernehmen.
        assert await fail(call, "member/replace", group_id="g1", member_id="m0", entity_id="light.g2m0")
        assert {gid: meta.revision for gid, meta in named.meta.items()} == before
        await ok(call, "member/replace", group_id="g1", member_id="m0", entity_id="light.new")
    assert {gid: meta.revision - before[gid] for gid, meta in named.meta.items()} == {
        gid: int(gid in touched) for gid in before
    }


# ------------------------------------------------ Runde 4: echte Entitäten statt gesetzter Zustände


async def _real(hass, freezer, store, entry, house, group, now, *, settled=True, order="entity"):
    """Hersteller-Integration und Zeitplan starten; Gruppe wie im Panel gespeichert (mit Registry-IDs)."""
    from tests.ha.realdev import registry_order

    freezer.move_to(now)
    store()
    await house.load()
    rt = await setup(hass, entry)
    rt.async_save_group(group)
    rt.commit_config("group_update")
    await house.idle()
    registry_order(hass, rt._registry_updated, first=order == "decor")
    if settled:
        await settle(hass, freezer, now + timedelta(minutes=2))
    else:
        freezer.tick(timedelta(seconds=10))
    return rt


def _evening(*devices, **kwargs):
    return Group("g1", "Test", windows=(win("abend", ft(16), ft(23)),), members=members(*devices), **kwargs)


ORDERS = [("switch", "entity"), ("light", "decor"), ("switch", "readd"), ("light", "readd")]


@pytest.mark.parametrize("settled", [True, False])
@pytest.mark.parametrize(("domain", "order"), ORDERS)
@pytest.mark.parametrize("case", ["on", "failed", "hand", "temporary", "unavailable"])
async def test_t03_rename_continues_device(hass, freezer, store, entry, domain, order, case, settled):
    from tests.ha.realdev import House

    house = House(hass, readd=order == "readd")
    state = {"on": "on", "hand": "on", "temporary": "on"}.get(case, case if case == "unavailable" else "off")
    old, new = house.add(domain, "a", state), f"{domain}.neu"
    if case == "failed":
        house.ignore.add("a")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(19), settled=settled, order=order)
    if case == "hand":
        rt.command_switch("g1", False, members=["m0"])
    elif case == "temporary":
        rt.command_temporarily("g1", False, duration=timedelta(hours=1), members=["m0"])
    elif case == "failed" and settled:
        for moment in (at(19, 2, 15), at(19, 3, 20), at(19, 4)):
            await settle(hass, freezer, moment)
    elif case == "failed":
        rt.engine.failed.add(old)
    await house.idle()
    if settled:
        await settle(hass, freezer, at(19, 6))
    assert rt.engine.failed == ({old} if case == "failed" else set())
    before = (dict(rt.engine.overrides), dict(rt.engine.temps), house.sent("a"), rt.engine.devices[old])
    assert bool(before[0]) == (case == "hand") and bool(before[1]) == (case == "temporary")
    seen = len(rt.history.entries)

    house.rename(old, new)
    await house.idle()
    assert hass.states.get(old) is None and hass.states.get(new).state == before[3].state
    assert rt.engine.groups["g1"].members[0].entity_id == new
    assert (rt.engine.overrides, rt.engine.temps, house.sent("a"), rt.engine.devices[new]) == before
    assert old not in rt.engine.devices
    assert rt.engine.failed == ({new} if case == "failed" else set())
    assert [e[3] for e in rt.history.entries[seen:]] == ["config"]
    await settle(hass, freezer, at(19, 10))
    if not (case == "failed" and not settled):  # das Ende der Beruhigungszeit gleicht regulär ab
        assert house.sent("a") == before[2]
    # Unter dem neuen Namen geht es normal weiter.
    house.ignore.clear()
    if case == "unavailable":
        await house.set("a", "off")
    elif case == "hand":
        rt.command_clear_override("g1")
    elif case == "failed" and settled:
        rt.command_switch("g1", True)
    await settle(hass, freezer, at(20, 30))
    assert house.state["a"] == "on" and not rt.engine.failed
    await settle(hass, freezer, at(23))
    assert house.state["a"] == "off"


@pytest.mark.parametrize("settled", [True, False])
@pytest.mark.parametrize(("domain", "order"), ORDERS)
@pytest.mark.parametrize(
    ("was", "now", "kind"),
    [("on", "off", "manual_detected"), ("on", "unavailable", "unavailable"), ("unavailable", "off", "back_online")],
)
async def test_t03_rename_with_new_state(hass, freezer, store, entry, domain, order, was, now, kind, settled):
    from tests.ha.realdev import House

    house = House(hass, readd=order == "readd")
    old = house.add(domain, "a", was)
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(19), settled=settled, order=order)
    seen = len(rt.history.entries)
    house.state["a"] = now
    house.rename(old, f"{domain}.neu")
    await house.idle()
    kinds = [e[3] for e in rt.history.entries[seen:]]
    assert kinds == ["config", kind, *(["command"] if kind == "back_online" and settled else [])]
    assert [o.state for o in rt.engine.overrides.values()] == ([False] if kind == "manual_detected" else [])
    await settle(hass, freezer, at(19, 5))
    assert house.sent("a") == (["turn_on"] if kind == "back_online" else [])


@pytest.mark.parametrize("late", [False, True])
@pytest.mark.parametrize("hand", [False, True])
async def test_t03_rename_without_state(hass, freezer, store, entry, late, hand):
    from tests.ha.realdev import House

    house = House(hass, readd=True)
    old = house.add("switch", "a", "on")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(19))
    if hand:
        rt.command_switch("g1", False)
        await house.idle()
    calls = house.sent("a")
    house.gate.clear()
    house.rename(old, "switch.neu")
    await house.idle()
    assert hass.states.get("switch.neu") is None
    assert rt.engine.devices["switch.neu"].exists and not rt.engine.devices["switch.neu"].available
    assert (("offline", "switch.neu") in rt.problems()) is not hand
    if late:
        freezer.move_to(at(19, 3))
        house.state["a"] = "off"
    house.gate.set()
    await house.idle()
    assert bool(rt.engine.overrides) is hand
    # Nach langer Lücke ist es eine Rückkehr: Abgleich auf den Plan, Handbetrieb gilt weiter.
    assert house.sent("a") == calls + (["turn_on"] if late and not hand else [])
    assert bool([e for e in rt.history.entries if e[3] == "back_online"]) is late


@pytest.mark.parametrize("answer", [True, False])
@pytest.mark.parametrize("order", ["entity", "decor", "readd"])
async def test_t03_rename_with_open_command(hass, freezer, store, entry, order, answer):
    from tests.ha.realdev import House

    house = House(hass, readd=order == "readd")
    old = house.add("switch", "a", "off")
    house.ignore.add("a")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(15), order=order)
    await settle(hass, freezer, at(16))
    assert house.sent("a") == ["turn_on"]
    house.rename(old, "switch.neu")
    await house.idle()
    if answer:  # späte Rückmeldung ohne Context: eigener Befehl, kein Handbetrieb
        await settle(hass, freezer, at(16, 0, 8))
        freezer.tick(timedelta(seconds=6))
        await house.set("a", "on")
        assert not rt.engine.overrides
    for moment in (at(16, 0, 20), at(16, 1, 30), at(16, 3)):
        await settle(hass, freezer, moment)
    assert rt.engine.failed == (set() if answer else {"switch.neu"})
    assert set(house.sent("a")) == {"turn_on"} and (answer or len(house.sent("a")) == 3)
    assert not [e for e in rt.history.entries if e[3] in ("back_online", "manual_detected")]


SOURCES = [
    ("binary_sensor", "motion", "entity"),
    ("binary_sensor", "motion", "decor"),
    ("binary_sensor", "motion", "readd"),
    ("input_boolean", "helper", "entity"),
    ("input_boolean", "helper", "decor"),
    ("person", "tracker", "entity"),
    ("person", "tracker", "decor"),
    ("device_tracker", "tracker", "entity"),
    ("device_tracker", "tracker", "decor"),
    ("device_tracker", "tracker", "readd"),
]


async def _real_source(hass, freezer, store, entry, domain, kind, order, state, *, settled):
    """Echte Anwesenheitsquelle seit 17:00 im Zustand ``state``; der Zeitplan läuft seit 17:30."""
    from homeassistant.setup import async_setup_component

    from custom_components.decor_scheduler.model import PresenceConfig, PresenceMode, Source, SourceKind
    from tests.ha.realdev import House

    freezer.move_to(at(17))
    house = House(hass, readd=order == "readd")
    light, source = house.add("light", "a", "off"), f"{domain}.q"
    if domain == "input_boolean":
        config = {"input_boolean": {"q": {"initial": state == "on"}}}
        assert await async_setup_component(hass, "input_boolean", config)

        async def report(value):
            service = "turn_on" if value == "on" else "turn_off"
            await hass.services.async_call("input_boolean", service, {"entity_id": "all"}, blocking=True)
    elif domain == "person":
        hass.states.async_set("device_tracker.phone", state)
        config = {"person": [{"id": "q", "name": "q", "device_trackers": ["device_tracker.phone"]}]}
        assert await async_setup_component(hass, "person", config)

        async def report(value):
            hass.states.async_set("device_tracker.phone", value)
    else:
        assert house.add(domain, "q", state) == source

        async def report(value):
            await house.set("q", value)

    await house.idle()
    presence = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source(source, SourceKind(kind), 20),))
    group = _evening(light, presence=presence)
    # Quelle und Lampe gibt es schon vor dem Zeitplan; „seit“ stammt aus HA.
    freezer.move_to(at(17))
    await house.load()
    freezer.move_to(at(17, 30))

    async def no_load():
        pass

    load, house.load = house.load, no_load
    rt = await _real(hass, freezer, store, entry, house, group, at(17, 30), settled=settled, order=order)
    house.load = load
    assert rt.engine.sources[source].state == hass.states.get(source).state == state
    assert rt.engine.sources[source].last_changed == at(17)
    return house, rt, report, source


@pytest.mark.parametrize("settled", [True, False])
@pytest.mark.parametrize("present", [True, False])
@pytest.mark.parametrize(("domain", "kind", "order"), SOURCES)
async def test_t02_rename_continues_source(hass, freezer, store, entry, domain, kind, order, present, settled):
    yes, no = ("home", "not_home") if kind == "tracker" else ("on", "off")
    house, rt, report, old = await _real_source(
        hass, freezer, store, entry, domain, kind, order, yes if present else no, settled=settled
    )
    if settled:
        await settle(hass, freezer, at(18))  # auch der Melder ist seit Start lange genug ohne Erkennung
    view, calls, light = rt.engine.sources[old], house.sent("a"), house.state["a"]
    if settled:
        assert light == ("on" if present else "off")
    new = f"{domain}.neu"
    house.rename(old, new)
    await house.idle()
    assert hass.states.get(old) is None and hass.states.get(new).last_changed > view.last_changed
    assert old not in rt.engine.sources
    assert rt.engine.sources[new] == view
    assert house.sent("a") == calls and ("source", new) not in rt.problems()
    await settle(hass, freezer, at(18, 5))
    assert house.state["a"] == ("on" if present else "off")
    if settled:
        assert house.sent("a") == calls
    # Die Quelle wirkt unter dem neuen Namen normal weiter.
    await report(no if present else yes)
    await house.idle()
    await settle(hass, freezer, at(18, 30))
    assert house.state["a"] == ("off" if present else "on")


@pytest.mark.parametrize("settled", [True, False])
@pytest.mark.parametrize("order", ["entity", "decor", "readd"])
@pytest.mark.parametrize(("was", "now"), [("off", "on"), ("on", "off"), ("off", "unavailable")])
async def test_t02_rename_with_new_state(hass, freezer, store, entry, order, was, now, settled):
    house, rt, _, old = await _real_source(
        hass, freezer, store, entry, "binary_sensor", "motion", order, was, settled=settled
    )
    if settled:
        await settle(hass, freezer, at(18))
    calls = house.sent("a")
    house.state["q"] = now
    house.rename(old, "binary_sensor.neu")
    await house.idle()
    view = rt.engine.sources["binary_sensor.neu"]
    assert (view.state, view.last_changed) == (now, hass.states.get("binary_sensor.neu").last_changed)
    if not settled:
        assert house.sent("a") == calls
        await settle(hass, freezer, at(17, 32))
    # Anwesend, eben erst gegangen oder unklar: Der Zeitplan gilt.
    assert house.state["a"] == "on"


@pytest.mark.parametrize("order", ["entity", "decor"])
async def test_t02_rename_keeps_since_across_zones(hass, freezer, store, entry, order):
    house, rt, report, old = await _real_source(
        hass, freezer, store, entry, "person", "tracker", order, "not_home", settled=True
    )
    await report("work")
    await house.idle()
    house.rename(old, "person.neu")
    await house.idle()
    await report("not_home")
    await house.idle()
    assert (rt.engine.sources["person.neu"].state, rt.engine.sources["person.neu"].last_changed) == (
        "not_home",
        at(17),
    )
    assert not house.sent("a")


@pytest.mark.parametrize("late", [False, True])
async def test_t02_rename_without_state(hass, freezer, store, entry, late):
    house, rt, _, old = await _real_source(
        hass, freezer, store, entry, "binary_sensor", "motion", "readd", "off", settled=True
    )
    await settle(hass, freezer, at(18))
    assert house.state["a"] == "off"
    calls, new = house.sent("a"), "binary_sensor.neu"
    house.gate.clear()
    house.rename(old, new)
    await house.idle()
    assert rt.engine.sources[new].state is None and ("source", new) in rt.problems()
    if late:
        freezer.move_to(at(18, 1))
    house.gate.set()
    await house.idle()
    assert rt.engine.sources[new].last_changed == (at(18, 1) if late else at(17))
    assert ("source", new) not in rt.problems()
    # Nach langer Lücke zählt die Abwesenheit neu, bis dahin gilt der Zeitplan.
    assert house.sent("a") == calls + (["turn_on"] if late else [])


@pytest.mark.parametrize("hand", [False, True])
@pytest.mark.parametrize("how", ["same_id", "renamed", "same_device"])
async def test_t05_replaced_device(hass, freezer, store, entry, how, hand):
    """Löschen und neu anlegen: anderes Gerät erst nach Bestätigung, dasselbe Gerät sofort wieder."""
    from homeassistant.helpers import issue_registry as ir

    from custom_components.decor_scheduler.const import DOMAIN
    from tests.ha.realdev import House

    house = House(hass)
    old = house.add("switch", "a", "on")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(19))
    if hand:
        rt.command_switch("g1", False)
        await house.idle()
    calls = house.sent("a")
    issues = ir.async_get(hass)
    await house.delete("a")
    assert ("missing", old) in rt.problems() and issues.async_get_issue(DOMAIN, "entity_missing_g1_m0")
    freezer.move_to(at(19, 5))
    if how == "same_device":
        assert await house.pair("switch", "a", "off") == old
    elif how == "same_id":
        assert await house.pair("switch", "b", "off", name="a") == old
    else:
        house.rename(await house.pair("switch", "b", "off"), old)
        await house.idle()
    assert issues.async_get_issue(DOMAIN, "entity_missing_g1_m0") is None
    assert bool(rt.engine.overrides) is hand
    expected = [] if hand else ["turn_on"]
    if how == "same_device":
        assert not rt.unconfirmed and house.sent("a") == calls + expected
        return
    # Das fremde Gerät bleibt unberührt, auch wenn es sich meldet, und über Schaltpunkte hinweg.
    assert rt.unconfirmed == {("g1", "m0")} and issues.async_get_issue(DOMAIN, "entity_replaced_g1_m0")
    await house.set("b", "on")
    await house.set("b", "off")
    await settle(hass, freezer, at(19, 10))
    assert not house.sent("b") and house.sent("a") == calls
    rt.confirm_member("g1", "m0")
    await house.idle()
    assert house.sent("b") == expected and not rt.unconfirmed
    assert issues.async_get_issue(DOMAIN, "entity_replaced_g1_m0") is None


@pytest.mark.parametrize("both", [False, True])
@pytest.mark.parametrize("order", ["entity", "decor", "readd"])
async def test_t05_swap_by_renaming(hass, freezer, store, entry, order, both):
    """Zwei Geräte tauschen ihre Namen: Die Gruppe folgt dem Gerät, nicht dem Namen."""
    from tests.ha.realdev import House

    house = House(hass, readd=order == "readd")
    a, b = house.add("switch", "a", "on"), house.add("switch", "b", "off")
    rt = await _real(hass, freezer, store, entry, house, _evening(*((a, b) if both else (a,))), at(19), order=order)
    if both:
        rt.command_switch("g1", False, members=["m1"])
        await house.idle()
    calls, seen = list(house.calls), len(rt.history.entries)
    for old, new in ((a, "switch.tmp"), (b, a), ("switch.tmp", b)):
        house.rename(old, new)
    await house.idle()
    assert [m.entity_id for m in rt.engine.groups["g1"].members] == ([b, a] if both else [b])
    assert {e: v.state for e, v in rt.engine.devices.items()} == ({b: "on", a: "off"} if both else {b: "on"})
    assert {e[3] for e in rt.history.entries[seen:]} == {"config"} and not rt.unconfirmed
    assert set(rt.engine.overrides) == ({("g1", "m1")} if both else set())
    await settle(hass, freezer, at(23))
    assert house.calls == [*calls, ("a", "turn_off")]


@pytest.mark.parametrize("returns", ["on", "off"])
@pytest.mark.parametrize("hand", [None, False, True])
@pytest.mark.parametrize("how", ["reload", "disable", "state_removed", "rename_unloaded"])
async def test_t05_integration_gone_and_back(hass, freezer, store, entry, how, hand, returns):
    """Fehlt das Gerät mitten im Fenster, wird nichts gesendet; danach gilt der Plan bzw. der Handzustand."""
    from homeassistant.helpers import entity_registry as er

    from tests.ha.realdev import House

    house = House(hass)
    old = house.add("switch", "a", "on")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(19))
    if hand is not None:
        rt.command_switch("g1", hand)
        await house.idle()
    calls, reg, name = house.sent("a"), er.async_get(hass), old
    overrides = dict(rt.engine.overrides)
    if how == "disable":
        reg.async_update_entity(old, disabled_by=er.RegistryEntryDisabler.USER)
        await house.idle()
        assert hass.states.get(old) is None
    elif how == "state_removed":
        await house.live["a"].async_remove(force_remove=True)  # Zustand ganz weg, Registry-Eintrag bleibt
        await house.idle()
    else:
        await house.unload()
        assert hass.states.get(old).state == "unavailable"
        if how == "rename_unloaded":
            name = "switch.neu"
            house.rename(old, name)
            await house.idle()
            assert hass.states.get(name).state == "unavailable"
    await settle(hass, freezer, at(19, 10))
    assert (("offline", name) in rt.problems()) is (hand is not False)
    assert house.sent("a") == calls and rt.engine.overrides == overrides
    house.state["a"] = returns
    if how == "disable":
        reg.async_update_entity(old, disabled_by=None)
        await settle(hass, freezer, at(19, 10, 31))  # HA lädt die Integration nach 30 s selbst neu
    elif how == "state_removed":
        house._create("switch", ["a"])
        await house.idle()
    else:
        await house.load()
    target = "on" if hand is None else ("on" if hand else "off")
    assert house.state["a"] == hass.states.get(name).state == target
    assert house.sent("a") == calls + ([] if returns == target else [f"turn_{target}"])
    assert rt.engine.overrides == overrides and not rt.unconfirmed
    await settle(hass, freezer, at(19, 20))
    assert ("offline", name) not in rt.problems()
    await settle(hass, freezer, at(23))
    assert house.state["a"] == "off"


async def test_t05_gone_over_window_end(hass, freezer, store, entry):
    """Neuladen über das Fensterende hinweg: Das verpasste Aus wird nachgeholt."""
    from tests.ha.realdev import House

    house = House(hass)
    old = house.add("switch", "a", "on")
    await _real(hass, freezer, store, entry, house, _evening(old), at(19))
    await house.unload()
    await settle(hass, freezer, at(23))
    await settle(hass, freezer, at(23, 10))
    assert not house.sent("a")
    await house.load()
    assert house.sent("a") == ["turn_off"]


async def test_t05_reload_with_open_command(hass, freezer, store, entry):
    """Neuladen, während ein Befehl unbestätigt ist: danach genau ein neuer Befehl, kein Fehlerstatus."""
    from tests.ha.realdev import House

    house = House(hass)
    old = house.add("switch", "a", "off")
    house.ignore.add("a")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(15))
    await settle(hass, freezer, at(16))
    assert house.sent("a") == ["turn_on"]
    house.ignore.clear()
    freezer.tick(timedelta(seconds=5))
    await house.reload()
    for moment in (at(16, 0, 20), at(16, 1, 30), at(16, 3)):
        await settle(hass, freezer, moment)
    assert house.state["a"] == "on" and house.sent("a") == ["turn_on", "turn_on"]
    assert not rt.engine.failed and not rt.engine.overrides


@pytest.mark.parametrize("returns", ["on", "off"])
@pytest.mark.parametrize("known", [False, True])
@pytest.mark.parametrize("moment", [at(19, 0, 30), at(19, 5)])
@pytest.mark.parametrize("hand", [False, True])
async def test_t05_integration_starts_late(hass, freezer, store, entry, returns, known, moment, hand):
    """HA-Start: Der Zeitplan läuft schon, das Gerät erscheint in oder nach der Beruhigungszeit."""
    from homeassistant.helpers import entity_registry as er

    from tests.ha.realdev import House

    house = House(hass)
    old = house.add("switch", "a", "on")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(18))
    if hand:
        rt.command_switch("g1", False)
        await house.idle()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await house.unload()
    if not known:  # HA schreibt „nicht verfügbar“ nur für Einträge, die es beim Start schon kennt
        hass.states.async_remove(old)
    house.calls.clear()
    house.state["a"] = returns
    freezer.move_to(at(19))
    rt = await setup(hass, entry)
    assert (er.async_get(hass).async_get(old) is not None) and rt.engine.devices[old].exists
    if moment > at(19, 2):
        await settle(hass, freezer, at(19, 2))
    freezer.move_to(moment)
    await house.load()
    if moment < at(19, 1):
        assert not house.calls
        await settle(hass, freezer, at(19, 1, 1))
    target = "off" if hand else "on"
    assert house.sent("a") == ([] if returns == target else [f"turn_{target}"])
    assert not rt.unconfirmed and bool(rt.engine.overrides) is hand


@pytest.mark.parametrize("how", ["reload", "disable", "replace", "late"])
@pytest.mark.parametrize("domain", ["binary_sensor", "device_tracker"])
async def test_t05_source_gone_and_back(hass, freezer, store, entry, domain, how):
    """Fehlende Quelle: Zeitplan gilt mit Hinweis; kommt sie zurück, zählt die Abwesenheit neu."""
    from homeassistant.helpers import entity_registry as er

    kind, no = ("motion", "off") if domain == "binary_sensor" else ("tracker", "not_home")
    house, rt, _, old = await _real_source(hass, freezer, store, entry, domain, kind, "entity", no, settled=True)
    await settle(hass, freezer, at(18))
    assert house.state["a"] == "off"
    reg = er.async_get(hass)
    if how == "disable":
        reg.async_update_entity(old, disabled_by=er.RegistryEntryDisabler.USER)
        await house.idle()
    elif how == "replace":
        await house.delete("q")
    else:
        await house.unload()
    if how == "late":
        assert await hass.config_entries.async_unload(entry.entry_id)
        rt = await setup(hass, entry)
        await settle(hass, freezer, at(18, 2))
    assert ("source", old) in rt.problems()
    freezer.move_to(at(18, 5))
    if how == "disable":
        reg.async_update_entity(old, disabled_by=None)
        await settle(hass, freezer, at(18, 5, 31))  # HA lädt die Integration nach 30 s selbst neu
    elif how == "replace":
        assert await house.pair(domain, "q2", no, name="q") == old
    else:
        await house.load()
    assert ("source", old) not in rt.problems()
    assert rt.engine.sources[old].state == no and rt.engine.sources[old].last_changed >= at(18, 5)
    await settle(hass, freezer, at(18, 6))
    assert house.state["a"] == "on"  # Dauer der Abwesenheit noch nicht belegt: Zeitplan gilt
    await settle(hass, freezer, at(18, 26))
    assert house.state["a"] == "off"


@pytest.mark.parametrize("order", ["entity", "decor", "readd"])
async def test_t03_rename_with_queued_command(hass, freezer, store, entry, order):
    """Der Befehl wartet noch in der Funk-Staffel: Er geht an das Gerät unter seinem neuen Namen."""
    import asyncio

    from pytest_homeassistant.common import async_fire_time_changed

    from tests.ha.realdev import House

    house, gate = House(hass, readd=order == "readd"), asyncio.Event()
    a, b = house.add("switch", "a", "off"), house.add("switch", "b", "off")
    rt = await _real(hass, freezer, store, entry, house, _evening(a, b), at(15), order=order)
    rt.sleep = lambda _seconds: gate.wait()
    freezer.move_to(at(16))
    async_fire_time_changed(hass, at(16))
    for _ in range(50):
        await asyncio.sleep(0)
    assert house.calls == [("a", "turn_on")]
    for old in (a, b):
        house.rename(old, f"{old}_neu")
    gate.set()
    await house.idle()
    for moment in (at(16, 0, 20), at(16, 1, 30), at(16, 3)):
        await settle(hass, freezer, moment)
    assert house.calls == [("a", "turn_on"), ("b", "turn_on")]
    assert not rt.engine.failed and not rt.engine.overrides


@pytest.mark.parametrize("case", ["switch_point", "retry"])
async def test_t03_missed_while_renaming(hass, freezer, store, entry, case):
    """Schaltpunkt oder Wiederholung in der Lücke vor dem ersten Zustand: Das Verpasste wird nachgeholt."""
    from pytest_homeassistant.common import async_fire_time_changed

    from tests.ha.realdev import House

    house = House(hass, readd=True)
    old = house.add("switch", "a", "off")
    if case == "retry":
        house.ignore.add("a")
    rt = await _real(hass, freezer, store, entry, house, _evening(old), at(15))
    renamed, due = (at(15, 59, 59), at(16)) if case == "switch_point" else (at(16, 0, 9), at(16, 0, 11))
    if case == "retry":
        await settle(hass, freezer, at(16))
        house.ignore.clear()
    calls = house.sent("a")
    freezer.move_to(renamed)
    house.gate.clear()
    house.rename(old, "switch.neu")
    await house.idle()
    freezer.move_to(due)
    async_fire_time_changed(hass, due)
    await house.idle()
    assert house.sent("a") == calls
    house.gate.set()
    await house.idle()
    assert house.sent("a") == [*calls, "turn_on"] and house.state["a"] == "on"
    assert not rt.engine.failed and not rt.engine.overrides


@pytest.mark.parametrize("case", ["source", "failed", "hand"])
async def test_t06_rename_twice_before_first_state(hass, freezer, store, entry, case):
    """a → b → c, bevor sich die Entität unter b gemeldet hat: Es gilt weiter der Stand vor der ersten Umbenennung."""
    from tests.ha.realdev import House

    if case == "source":
        house, rt, _, first = await _real_source(
            hass, freezer, store, entry, "binary_sensor", "motion", "readd", "off", settled=True
        )
        await settle(hass, freezer, at(18))
    else:
        house = House(hass, readd=True)
        first = house.add("switch", "a", "off" if case == "failed" else "on")
        if case == "failed":
            house.ignore.add("a")
        rt = await _real(hass, freezer, store, entry, house, _evening(first), at(19))
        for moment in (at(19, 2, 15), at(19, 3, 20), at(19, 4), at(19, 6)):
            await settle(hass, freezer, moment)
        assert (first in rt.engine.failed) is (case == "failed")
    calls, entries = list(house.calls), len(rt.history.entries)
    second, third = f"{first}_b", f"{first}_c"
    house.gate.clear()
    try:
        house.rename(first, second)
        await house.idle()
        assert hass.states.get(second) is None
        freezer.tick(timedelta(seconds=1))
        house.rename(second, third)
        await house.idle()
        if case == "hand":  # am Gerät ausgeschaltet, während es in HA fehlt
            house.state["a"] = "off"
    finally:
        house.gate.set()
    await house.idle()
    await settle(hass, freezer, at(18, 1) if case == "source" else at(19, 7))
    assert house.calls == calls
    assert "back_online" not in [e[3] for e in rt.history.entries[entries:]]
    if case == "source":
        assert rt.engine.sources[third].last_changed == at(17)
    elif case == "failed":
        assert rt.engine.failed == {third}
    else:
        assert rt.engine.overrides[("g1", "m0")].state is False
    assert not rt._renamed_devices and not rt._renamed_sources


async def test_t06_renames_without_state_do_not_pile_up(hass, freezer, store, entry):
    from homeassistant.helpers import entity_registry as er

    from tests.ha.realdev import House

    house = House(hass, readd=True)
    name = house.add("switch", "a", "on")
    rt = await _real(hass, freezer, store, entry, house, _evening(name), at(19))
    er.async_get(hass).async_update_entity(name, disabled_by=er.RegistryEntryDisabler.USER)
    await house.idle()
    for i in range(5):
        house.rename(name, f"switch.neu_{i}")
        name = f"switch.neu_{i}"
        await house.idle()
        freezer.tick(timedelta(seconds=10))
    assert len(rt._renamed_devices) <= 1
