"""Regressionen für Decor Scheduler 1.1.1."""

from dataclasses import replace
from datetime import timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import Member, Subgroup
from tests.conftest import L, ft, simple_group, win
from tests.sim import make_sim


def test_b00_sim_rejects_obsolete(flat_ctx):
    sim = make_sim(flat_ctx, L(2026, 12, 24, 18))
    sim.add_group(simple_group((win("abend", ft(17), ft(19)),)))
    sim.boot(settle=False)
    sim.now = L(2026, 12, 24, 18, 5)
    commands = sim.engine.tick(sim.now)
    assert commands and commands[0].target
    sim.now = L(2026, 12, 24, 19, 5)
    sim.execute(commands)
    assert not sim.sent


def _season_sim(ctx, **kwargs):
    sim = make_sim(ctx, L(2026, 12, 24, 18))
    sim.add_group(
        simple_group((win("abend", ft(17), ft(19)),), season=Season(FixedDate(12, 1), FixedDate(12, 24)), **kwargs),
        state="on",
    )
    sim.boot()
    return sim


def test_b01_retries(flat_ctx):
    sim = _season_sim(flat_ctx)
    sim.devices["switch.z00"].ignore = True
    end = L(2026, 12, 24, 19)
    sim.advance_to(end + timedelta(seconds=71))
    assert sim.sent_for("switch.z00") == [(end + timedelta(seconds=s), False) for s in (0, 10, 70)]


@pytest.mark.parametrize("state", [True, False])
def test_b01_temporary(flat_ctx, state):
    sim = _season_sim(flat_ctx)
    sim.execute(sim.engine.switch_temporarily("g1", state, sim.now, until=L(2026, 12, 24, 20)))
    sim.advance_to(L(2026, 12, 24, 19, 30))
    assert sim.state("switch.z00") == ("on" if state else "off")
    sim.advance_to(L(2026, 12, 24, 20, 1))
    assert sim.state("switch.z00") == "off"


@pytest.mark.parametrize("hand", [True, False])
def test_b01_superseded(flat_ctx, hand):
    sim = _season_sim(flat_ctx)
    sim.now = L(2026, 12, 24, 19)
    commands = sim.engine.tick(sim.now)
    assert commands and commands[0].reason == "season_end"
    if hand:
        sim.hand("switch.z00", "off", user="x")
        sim.hand("switch.z00", "on", user="x")
    else:
        sim.execute(sim.engine.switch("g1", True, sim.now))
    sim.execute(commands)
    assert not sim.sent_for("switch.z00") or all(t for _, t in sim.sent_for("switch.z00"))


def test_b01_protected(flat_ctx):
    sim = _season_sim(flat_ctx, subgroups=(Subgroup("s", automation_enabled=False),))
    engine = sim.engine
    group = engine.groups["g1"]
    engine.groups["g1"] = replace(group, members=group.members + (Member("m1", "switch.other", subgroup_id="s"),))
    sim.add_device("switch.other", "on")
    engine.set_device("switch.z00", "on", exists=False)
    assert not engine.tick(L(2026, 12, 24, 19))


def test_b02_weekdays(flat_ctx):
    from custom_components.decor_scheduler.serialize import GroupMeta, check_group, group_from_json, group_to_json

    data = group_to_json(simple_group((win("abend", ft(17), ft(19)),)), GroupMeta(), archived=False)
    window = data["windows"][0]
    assert window["weekdays"] is None
    assert group_from_json(data)[0].windows[0].weekdays == frozenset(range(7))
    del window["weekdays"]
    assert group_from_json(data)[0].windows[0].weekdays == frozenset(range(7))
    window["weekdays"] = []
    assert check_group(group_from_json(data)[0], flat_ctx) == ["windows.abend.weekdays: invalid_weekdays"]


@pytest.mark.parametrize("how", ["switch", "temporary", "end", "release"])
def test_b06_no_direct(flat_ctx, how):
    sim = _season_sim(flat_ctx)
    engine = sim.engine
    engine.set_device("switch.z00", "on", exists=False)
    if how == "switch":
        assert not engine.switch("g1", False, sim.now)
    elif how == "temporary":
        assert not engine.switch_temporarily("g1", False, sim.now, duration=timedelta(minutes=1))
    elif how == "end":
        assert not engine.end_season(["g1"], sim.now, turn_off=True)
    else:
        commands, results = engine.release("g1", sim.now, turn_off=True)
        assert not commands and results[0].result == "not_reached"


def test_b07_year_and_drafts(flat_ctx):
    from custom_components.decor_scheduler.planner import season_phase
    from tests.test_consistency import random_group

    groups = [
        replace(random_group(i), id="same", season=Season(FixedDate(12, 21), FixedDate(12, 27))) for i in range(4)
    ]
    for day in range(365):
        now = L(2026, 1, 1, 18) + timedelta(days=day)
        for group in groups:
            assert season_phase(group, now, flat_ctx) == season_phase(group, now, replace(flat_ctx))


def test_b07_reuse(flat_ctx, monkeypatch):
    from custom_components.decor_scheduler import planner
    from custom_components.decor_scheduler.model import Pattern, StepPattern

    calls = []
    original = planner.plan_day_windows

    def counted(group, day, ctx):
        calls.append(day)
        return original(group, day, ctx)

    monkeypatch.setattr(planner, "plan_day_windows", counted)
    group = _season_sim(flat_ctx).engine.groups["g1"]
    now = L(2026, 12, 24, 18)
    expected = planner.season_phase(group, now, flat_ctx)
    calls.clear()
    assert planner.season_phase(group, now, flat_ctx) == expected
    assert not calls
    for other in (
        replace(group, id="new"),
        replace(group, pattern=Pattern(StepPattern(jitter_min=15))),
        replace(group, windows=(win("abend", ft(17), ft(22)),)),
    ):
        calls.clear()
        planner.season_phase(other, now, flat_ctx)
        assert calls


@pytest.mark.parametrize("enabled", [True, False])
def test_b11_clear_temporary(flat_ctx, enabled):
    sim = _season_sim(flat_ctx, automation_enabled=enabled)
    if not enabled:
        sim.hand("switch.z00", "off")
    sim.execute(sim.engine.switch_temporarily("g1", not enabled, sim.now, duration=timedelta(hours=1)))
    sim.advance(seconds=1)
    assert sim.state("switch.z00") == ("off" if enabled else "on")
    sim.execute(sim.engine.clear_override("g1", sim.now))
    sim.advance(seconds=1)
    assert sim.state("switch.z00") == ("on" if enabled else "off")
    assert not sim.engine.temps


def test_b13_early_end_without_presence():
    from custom_components.decor_scheduler.planner import Decision, GroupStatus, group_status

    early = Decision(False, 6, "early_end")
    assert group_status([early]) == GroupStatus.OFF_SCHEDULE
    assert group_status([early, Decision(True, 4, "manual")]) == GroupStatus.PARTLY_MANUAL
    assert group_status([early, Decision(False, 7, "early_off_present")]) == GroupStatus.EARLY_OFF


def test_b16_retry_after_stagger(flat_ctx):
    sim = make_sim(flat_ctx, L(2026, 12, 24, 18))
    sim.add_group(simple_group((win("abend", ft(17), ft(19)),), n_members=80))
    cmds = sim.engine.switch("g1", True, sim.now)
    last = cmds[-1]
    assert last.delay_ms > 10000
    assert sim.engine.pending[last.entity_id].due == sim.now + timedelta(seconds=10, milliseconds=last.delay_ms)
    assert all(c.entity_id != last.entity_id for c in sim.engine.tick(sim.now + timedelta(seconds=10)))


@pytest.mark.parametrize("new_owner", [False, True])
def test_b16_release(flat_ctx, new_owner):
    sim = _season_sim(flat_ctx)
    group = sim.engine.groups["g1"]
    commands, _ = sim.engine.release("g1", sim.now, turn_off=True)
    if new_owner:
        assert sim.engine.add_group(
            replace(group, id="g2", season=None, windows=(win("other", ft(8), ft(9)),)), sim.now
        )
    assert sim.engine.still_valid(commands[0], sim.now) is not new_owner


def test_b19_presence_noise(flat_ctx):
    from custom_components.decor_scheduler.model import PresenceConfig, PresenceMode, Source, SourceKind

    sim = make_sim(flat_ctx, L(2026, 12, 24, 12))
    sensor = "binary_sensor.motion"
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source(sensor, SourceKind.MOTION, 10),))
    sim.add_group(simple_group((win("abend", ft(17), ft(19)),), presence=cfg))
    engine = sim.engine
    engine.source_changed(sensor, "on", sim.now)
    sim.boot()
    for _ in range(3):
        engine.source_changed(sensor, "off", sim.now)
        engine.source_changed(sensor, "on", sim.now)
    assert not engine.kinds("presence_changed")
    engine.source_changed(sensor, "off", sim.now)
    sim.advance(minutes=11)
    assert len(engine.kinds("presence_changed")) == 1
    engine.source_changed(sensor, "unknown", sim.now)
    engine.source_changed(sensor, "on", sim.now)
    assert len(engine.kinds("presence_changed")) == 2
    sim.advance_to(L(2026, 12, 24, 18))
    engine.source_changed(sensor, "off", sim.now)
    sim.advance(minutes=11)
    assert engine.source_changed(sensor, "unknown", sim.now)
    assert len(engine.kinds("presence_changed")) == 4


def test_b21_failed_cleared(flat_ctx):
    sim = _season_sim(flat_ctx)
    sim.engine.failed.add("switch.z00")
    sim.hand("switch.z00", "off", user="x")
    assert not sim.engine.failed


def test_r06_season_replaces_pending_off(flat_ctx):
    from custom_components.decor_scheduler.model import PresenceConfig, PresenceMode, Source, SourceKind

    source = "input_boolean.here"
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source(source, SourceKind.HELPER),))
    sim = _season_sim(flat_ctx, presence=cfg)
    sim.execute(sim.engine.source_changed(source, "on", sim.now))
    sim.devices["switch.z00"].ignore = True
    end = L(2026, 12, 24, 19)
    sim.advance_to(end - timedelta(seconds=5))
    sim.execute(sim.engine.source_changed(source, "off", sim.now))
    assert sim.sent[-1][3] == "presence"
    sim.advance_to(end + timedelta(seconds=71))
    assert sim.sent_for("switch.z00") == [(end + timedelta(seconds=s), False) for s in (-5, 0, 10, 70)]
    assert [cmd[3] for cmd in sim.sent[1:]] == ["season_end"] * 3


@pytest.mark.parametrize("how", ["settle", "expired", "clear"])
def test_r07_end_unconfirmed_temporary(flat_ctx, how):
    sim = make_sim(flat_ctx, L(2026, 12, 24, 18))
    sim.add_group(simple_group((win("abend", ft(17), ft(19)),), automation_enabled=False), ignore=True)
    sim.boot(settle=how != "settle")
    sim.advance(seconds=10)
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(seconds=5)))
    sim.devices["switch.z00"].ignore = False
    if how == "clear":
        sim.execute(sim.engine.clear_override("g1", sim.now))
    sim.advance(seconds=65)
    assert not sim.engine.temps
    assert sim.state("switch.z00") == "off"
    assert [cmd[3] for cmd in sim.sent] == ["temporary"]
    assert "switch.z00" not in sim.engine.pending


def test_r10_sim_only_counts_sent_commands(flat_ctx):
    sim = make_sim(flat_ctx, L(2026, 12, 24, 12))
    sim.add_group(simple_group((win("abend", ft(17), ft(19)),)))
    sim.boot()
    old = sim.engine.switch("g1", True, sim.now)
    sim.execute(sim.engine.switch("g1", False, sim.now))
    sim.execute(old)
    sim.advance(seconds=5)
    sim.hand("switch.z00", "on")
    sim.advance(seconds=10)
    assert [cmd[2] for cmd in sim.sent] == [False]
    assert ("g1", "m0") in sim.engine.overrides


@pytest.mark.parametrize("enabled", [False, True])
def test_r11_release_after_reassignment(flat_ctx, enabled):
    sim = _season_sim(flat_ctx)
    group = sim.engine.groups["g1"]
    release, _ = sim.engine.release("g1", sim.now, turn_off=True)
    assert release
    assert not sim.engine.add_group(replace(group, id="g2", automation_enabled=enabled), sim.now)
    if not enabled:
        assert not sim.engine.switch("g2", True, sim.now)
    sim.execute(release)
    sim.advance(seconds=1)
    assert not sim.sent
    assert sim.state("switch.z00") == "on"


def test_r18_history_and_target_docs():
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]
    api = (root / "docs/automation-api.md").read_text()
    history = api.split("### Configuration history (undo)")[1].split("## Conventions")[0]
    assert all(term in history.lower() for term in ("10 minutes", "settings", "revision", "same user"))
    actions = (root / "README.md").read_text().split("## Actions")[1].split("## ")[0]
    assert all(term in actions.lower() for term in ("device", "area", "floor", "label", "matching"))


@pytest.mark.parametrize("archive", [True, False])
def test_s02_drop_season_deadline(flat_ctx, archive):
    sim = _season_sim(flat_ctx)
    assert "g1" in sim.engine.season_end_pending
    if archive:
        sim.engine.archive_group("g1", sim.now)
    else:
        sim.engine.delete_group("g1", sim.now)
    assert not sim.engine.runtime_state().season_end_pending


@pytest.mark.parametrize("how", ["other_season", "no_season", "retry", "later_window"])
def test_s02_plan_change_with_pending_season_off(flat_ctx, how):
    sim = _season_sim(flat_ctx)
    sim.now = L(2026, 12, 24, 19)
    commands = sim.engine.tick(sim.now)
    assert len(commands) == 1 and commands[0].reason == "season_end"
    if how == "retry":
        sim.devices["switch.z00"].ignore = True
        sim.execute(commands)
        assert len(sim.sent) == 1
        sim.devices["switch.z00"].ignore = False
    season = None if how == "no_season" else Season(FixedDate(4, 1), FixedDate(4, 10))
    updated = replace(sim.engine.groups["g1"], season=season)
    if how == "later_window":
        updated = replace(sim.engine.groups["g1"], windows=(win("abend", ft(20), ft(22)),))
    sim.execute(sim.engine.update_group(updated, sim.now))
    if how != "retry":
        sim.execute(commands)
    sim.advance(seconds=90)
    if how in ("no_season", "later_window"):
        assert sim.state("switch.z00") == "off"
        assert sim.sent[-1][3] == "config_saved"
    else:
        assert sim.state("switch.z00") == "on"
        assert len(sim.sent) == (1 if how == "retry" else 0)
