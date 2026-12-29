"""Engine: Anwesenheit (Z24), Staffel, direkte Befehle, Echo, Wiederholung, Saison, Abgabe, Archiv."""

from __future__ import annotations

from datetime import timedelta

import pytest

from custom_components.decor_scheduler.engine import ConflictError, ContextInfo
from custom_components.decor_scheduler.model import (
    Group,
    Interval,
    Member,
    Order,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
    Subgroup,
)
from custom_components.decor_scheduler.planner import GroupStatus, PlanContext, plan_edges
from tests.conftest import L, ft, hm, members, w_abends, w_nacht, win
from tests.sim import Sim, make_sim

E1, E2, E3 = "switch.a", "switch.b", "switch.c"
HELPER = Source("input_boolean.da", SourceKind.HELPER)


def boot(ctx: PlanContext, group: Group, start=None, **dev: object) -> Sim:  # type: ignore[no-untyped-def]
    sim = make_sim(ctx, start or L(2026, 12, 11, 12, 0))
    sim.add_group(group, **dev)
    sim.engine.sources["input_boolean.da"] = __import__(
        "custom_components.decor_scheduler.engine", fromlist=["x"]
    ).SourceView("on", sim.now)
    sim.boot()
    return sim


def present(sim: Sim, value: bool) -> None:
    sim.execute(sim.engine.source_changed("input_boolean.da", "on" if value else "off", sim.now))


# --- Anwesenheit ----------------------------------------------------------------


def only_present_group(**kw: object) -> Group:
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(HELPER,))
    return Group("g1", windows=(w_abends(),), members=members(E1), presence=cfg, **kw)  # type: ignore[arg-type]


def test_only_when_present_away_switches_off_and_return_switches_on(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, only_present_group())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    assert sim.state(E1) == "on"
    present(sim, False)
    sim.advance(seconds=1)
    assert sim.state(E1) == "off"
    sim.advance_to(L(2026, 12, 11, 19, 0))
    present(sim, True)
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"


def test_hand_on_outside_window_ends_when_absence_begins(flat_ctx: PlanContext) -> None:
    """Alex, 17:15: von Hand eingeschaltet, Abwesenheit beginnt → aus, auch außerhalb der Fenster."""
    sim = boot(flat_ctx, only_present_group(), start=L(2026, 12, 12, 9, 0))
    sim.hand(E1, "on", user="alex")
    assert sim.engine.overrides
    sim.advance(minutes=10)
    present(sim, False)
    sim.advance(seconds=1)
    assert sim.state(E1) == "off"
    assert sim.engine.overrides == {}


def test_hand_on_during_absence_is_respected(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, only_present_group(), start=L(2026, 12, 12, 9, 0))
    present(sim, False)
    sim.hand(E1, "on", user="haus_b")
    sim.advance(hours=2)
    assert sim.state(E1) == "on"  # nur der Beginn der Abwesenheit schaltet


def test_hand_off_stays_when_somebody_returns(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, only_present_group())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.hand(E1, "off", user="haus_b")
    present(sim, False)
    present(sim, True)
    sim.advance(minutes=5)
    assert sim.state(E1) == "off"


def test_presence_unknown_never_changes_plan(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, only_present_group())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.execute(sim.engine.source_changed("input_boolean.da", "unavailable", sim.now))
    sim.advance(hours=1)
    assert sim.state(E1) == "on"  # „Anwesenheit unklar – Zeitplan gilt“
    assert "presence_unclear" in sim.engine.decision("g1", "m0", sim.now).notes


def z24_group() -> Group:
    cfg = PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, early_off_at=ft(22, 30), sources=(HELPER,))
    return Group("g1", windows=(w_nacht(),), members=members(E1), presence=cfg)


def test_z24_present_at_e_switches_off(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, z24_group())
    sim.advance_to(L(2026, 12, 11, 22, 29))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 11, 22, 31))
    assert sim.state(E1) == "off"
    assert sim.sent[-1][3] == "early_off_time"


def test_z24_nobody_there_stays_on_all_night_and_leaving_switches_on(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, z24_group())
    sim.advance_to(L(2026, 12, 11, 20, 0))
    present(sim, False)
    sim.advance_to(L(2026, 12, 12, 3, 0))
    assert sim.state(E1) == "on"
    present(sim, True)  # jemand kommt nach E → aus
    sim.advance(seconds=1)
    assert sim.state(E1) == "off"
    present(sim, False)  # geht → wieder an bis zum normalen Ende
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 12, 8, 31))
    assert sim.state(E1) == "off"


def test_z24_hand_on_after_e_is_kept_until_window_end(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, z24_group())
    sim.advance_to(L(2026, 12, 11, 23, 0))
    assert sim.state(E1) == "off"
    sim.hand(E1, "on", user="alex")
    present(sim, False)
    present(sim, True)
    sim.advance_to(L(2026, 12, 12, 7, 0))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 12, 8, 31))
    assert sim.state(E1) == "off"


def test_z24_hand_before_e_ends_at_e(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, z24_group())
    sim.advance_to(L(2026, 12, 11, 20, 0))
    sim.hand(E1, "off", user="alex")  # Hand-aus im Fenster, Handbetrieb bis Fensterende
    sim.advance_to(L(2026, 12, 11, 22, 29))
    assert sim.engine.overrides
    sim.advance_to(L(2026, 12, 11, 22, 31))
    assert sim.engine.overrides == {}  # Uhrzeit E beendet den Handbetrieb (5.3)


def test_tracker_absence_arrives_by_timer(flat_ctx: PlanContext) -> None:
    """Person weg: erst 10 min nach dem Wegfall „sicher abwesend“ – der Wecker kommt von der Engine."""
    tracker = Source("person.alex", SourceKind.TRACKER)
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(tracker,))
    g = Group("g1", windows=(w_abends(),), members=members(E1), presence=cfg)
    sim = make_sim(flat_ctx, L(2026, 12, 11, 16, 0))
    sim.add_group(g)
    sim.engine.sources["person.alex"] = __import__(
        "custom_components.decor_scheduler.engine", fromlist=["x"]
    ).SourceView("home", sim.now)
    sim.boot()
    sim.advance(minutes=30)
    assert sim.state(E1) == "on"
    sim.execute(sim.engine.source_changed("person.alex", "not_home", sim.now))
    sim.advance(minutes=9)
    assert sim.state(E1) == "on"
    sim.advance(minutes=2)
    assert sim.state(E1) == "off"


def test_subgroup_with_own_presence(flat_ctx: PlanContext) -> None:
    other = Source("input_boolean.zimmer", SourceKind.HELPER)
    sub = Subgroup(
        "s1",
        presence_mode="own",
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(other,)),
    )
    g = Group(
        "g1",
        windows=(w_abends(),),
        members=(Member("m0", E1), Member("m1", E2, subgroup_id="s1", order=1)),
        subgroups=(sub,),
    )
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12, 0))
    sim.add_group(g)
    sim.engine.sources["input_boolean.zimmer"] = __import__(
        "custom_components.decor_scheduler.engine", fromlist=["x"]
    ).SourceView("on", sim.now)
    sim.boot()
    sim.advance_to(L(2026, 12, 11, 17, 0))
    assert (sim.state(E1), sim.state(E2)) == ("on", "on")
    sim.execute(sim.engine.source_changed("input_boolean.zimmer", "off", sim.now))
    sim.advance(seconds=1)
    assert (sim.state(E1), sim.state(E2)) == ("on", "off")  # nur die Untergruppe reagiert


# --- Staffel ----------------------------------------------------------------------


def staggered(n: int = 3, interval: int = 60, order: Order = Order.SEQUENTIAL) -> Group:
    pat = Pattern(on=StepPattern(order, Interval.fixed(interval)))
    return Group("g1", windows=(w_abends(),), members=members(E1, E2, E3)[:n], pattern=pat)


def test_sequential_commands_follow_the_plan_exactly(flat_ctx: PlanContext) -> None:
    g = staggered()
    sim = boot(flat_ctx, g)
    sim.advance_to(L(2026, 12, 12, 2, 0))
    planned = plan_edges(g, L(2026, 12, 11, 12, 1), L(2026, 12, 12, 2, 0), flat_ctx)
    got = [(t, e, tg) for t, e, tg, _ in sim.sent]
    assert got == [(e.time, e.entity_id, e.target) for e in planned]
    assert [hm(t) for t, _, tg in got if tg] == ["15:30", "15:31", "15:32"]


def test_random_order_is_reproducible_across_restart(flat_ctx: PlanContext) -> None:
    g = staggered(order=Order.RANDOM)
    a = boot(flat_ctx, g)
    a.advance_to(L(2026, 12, 11, 16, 0))
    b = boot(flat_ctx, g, start=L(2026, 12, 11, 15, 0))  # „Neustart“ mit frischem Zustand
    b.advance_to(L(2026, 12, 11, 16, 0))
    assert [(t, e) for t, e, _, _ in a.sent] == [(t, e) for t, e, _, _ in b.sent]


def test_restart_mid_stagger_keeps_pending_step_time(flat_ctx: PlanContext) -> None:
    g = staggered()
    sim = make_sim(flat_ctx, L(2026, 12, 11, 15, 30, 30))
    sim.add_group(g)
    sim.devices[E1].state = "on"
    sim.engine.set_device(E1, "on")  # Schritt 0 lief vor dem Neustart
    sim.engine.start(sim.now)
    sim.advance_to(L(2026, 12, 11, 15, 33))
    times = {e: hm(t) for t, e, tg, _ in sim.sent if tg}
    assert E1 not in times
    assert times[E3] == "15:32"  # ungestörter Schritt behält seine Zeit
    assert times[E2] == "15:31"  # wartet nicht zusätzlich: lief in der Beruhigungszeit (15:31:30 Abgleich)
    assert sim.sent_for(E2)[0][0] == L(2026, 12, 11, 15, 31, 30)


def test_off_beats_running_on_sequence(flat_ctx: PlanContext) -> None:
    g = staggered(interval=600)
    sim = boot(flat_ctx, g)
    sim.advance_to(L(2026, 12, 11, 15, 35))
    assert (sim.state(E1), sim.state(E2), sim.state(E3)) == ("on", "off", "off")
    sim.execute(sim.engine.switch_temporarily("g1", False, sim.now, duration=timedelta(hours=1)))
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert (sim.state(E1), sim.state(E2), sim.state(E3)) == ("off", "off", "off")  # offene Schritte verworfen
    assert sim.engine.kinds("skipped")


def test_group_status_switching_while_stagger_runs(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, staggered())
    sim.advance_to(L(2026, 12, 11, 15, 30, 30))
    assert sim.engine.group_status("g1", sim.now) is GroupStatus.SWITCHING
    sim.advance_to(L(2026, 12, 11, 15, 40))
    assert sim.engine.group_status("g1", sim.now) is GroupStatus.ON_SCHEDULE


def test_funk_stagger_spaces_simultaneous_commands(flat_ctx: PlanContext) -> None:
    g = Group("g1", windows=(w_abends(),), members=members(E1, E2, E3))
    sim = boot(flat_ctx, g)
    sim.advance_to(L(2026, 12, 11, 15, 31))
    cmds = sim.sent
    assert [tg for _, _, tg, _ in cmds] == [True, True, True]
    gaps = [(b[0] - a[0]).total_seconds() * 1000 for a, b in zip(cmds, cmds[1:], strict=False)]
    assert all(150 <= x <= 300 for x in gaps)


# --- Direkte Befehle, Vorübergehend ------------------------------------------------------


def one(**kw: object) -> Group:
    return Group("g1", windows=(w_abends(),), members=members(E1), **kw)  # type: ignore[arg-type]


def test_direct_switch_when_controlled_creates_manual_override_even_if_in_state(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.execute(sim.engine.switch("g1", True, sim.now, user_id="haus_b"))  # schon an
    ov = sim.engine.overrides[("g1", "m0")]
    assert ov.state is True and ov.user_id == "haus_b"
    assert sim.engine.decision("g1", "m0", sim.now).code == "manual"


def test_direct_switch_on_paused_group_works_without_override(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.execute(sim.engine.set_automation("g1", False, sim.now))
    sim.execute(sim.engine.switch("g1", True, sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on" and sim.engine.overrides == {}


def test_temporary_on_then_back_to_plan_when_controlled(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), start=L(2026, 12, 11, 12, 0))
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, until=L(2026, 12, 11, 13, 0)))
    sim.advance_to(L(2026, 12, 11, 12, 59))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 11, 13, 1))
    assert sim.state(E1) == "off"  # gesteuert → Abgleich auf den Plan (vor dem Fenster: aus)


def test_temporary_on_paused_group_restores_previous_state(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.execute(sim.engine.set_automation("g1", False, sim.now))
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(minutes=5)))
    sim.advance(minutes=4)
    assert sim.state(E1) == "on"
    sim.advance(minutes=2)
    assert sim.state(E1) == "off"  # Zustand vor dem Befehl


def test_pause_and_master_do_not_end_temporary(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(hours=1)))
    sim.execute(sim.engine.set_master(False, sim.now))
    sim.engine.pause("g1", sim.now + timedelta(days=1), sim.now)
    assert ("g1", "m0") in sim.engine.temps
    sim.advance(minutes=30)
    assert sim.state(E1) == "on"


def test_hand_switch_ends_temporary_and_becomes_manual(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), start=L(2026, 12, 11, 12, 0))
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(hours=2)))
    sim.advance(minutes=10)
    sim.hand(E1, "off", user="alex")
    assert ("g1", "m0") not in sim.engine.temps
    assert sim.engine.overrides[("g1", "m0")].state is False


def test_newest_command_wins_per_device(flat_ctx: PlanContext) -> None:
    g = Group("g1", windows=(w_abends(),), members=members(E1, E2))
    sim = boot(flat_ctx, g)
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(hours=1)))
    sim.advance(seconds=1)
    sim.execute(sim.engine.switch_temporarily("g1", False, sim.now, duration=timedelta(hours=1), members=["m1"]))
    assert sim.engine.temps[("g1", "m0")].temp.state is True
    assert sim.engine.temps[("g1", "m1")].temp.state is False
    sim.advance(seconds=5)
    assert (sim.state(E1), sim.state(E2)) == ("on", "off")


def test_temporary_survives_restart_and_expired_is_not_replayed(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.engine import Engine

    sim = boot(flat_ctx, one())
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, until=L(2026, 12, 11, 14, 0)))
    state = sim.engine.runtime_state()
    # Neustart um 13:00: „Vorübergehend“ gilt weiter
    e2 = Engine(flat_ctx, runtime=state)
    e2.groups["g1"] = one()
    e2.set_device(E1, "on")
    e2.start(L(2026, 12, 11, 13, 0))
    assert e2.decision("g1", "m0", L(2026, 12, 11, 13, 1)).code == "temporary"
    # Neustart um 15:00: abgelaufen → verworfen, nicht nachgespielt
    e3 = Engine(flat_ctx, runtime=state)
    e3.groups["g1"] = one()
    e3.set_device(E1, "on")
    e3.start(L(2026, 12, 11, 15, 0))
    assert e3.temps == {} and e3.decision("g1", "m0", L(2026, 12, 11, 15, 1)).code == "schedule"


def test_manual_override_survives_restart(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.engine import Engine

    sim = boot(flat_ctx, one())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.hand(E1, "off", user="haus_b")
    e2 = Engine(flat_ctx, runtime=sim.engine.runtime_state())
    e2.groups["g1"] = one()
    e2.set_device(E1, "on")  # Steckdose kommt nach Stromausfall „an“ hoch
    e2.start(L(2026, 12, 11, 17, 5))
    cmds = e2.tick(L(2026, 12, 11, 17, 6, 5))
    assert [(c.entity_id, c.target) for c in cmds] == [(E1, False)]  # Handzustand wird wiederhergestellt


def test_clear_override_returns_to_plan(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.hand(E1, "off", user="haus_b")
    sim.execute(sim.engine.clear_override("g1", sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"


# --- Herkunft, Echo, Wiederholung ----------------------------------------------------------


@pytest.mark.parametrize(("echo", "drop"), [(0.2, False), (4, True), (20, True), (40, True)])
def test_own_echo_is_never_manual(flat_ctx: PlanContext, echo: float, drop: bool) -> None:
    sim = boot(flat_ctx, one(), echo_s=echo, drop_context=drop)
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert sim.state(E1) == "on"
    assert sim.engine.overrides == {}


def test_echo_after_window_is_manual_by_definition(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), echo_s=60, drop_context=True)  # Echo erst nach 60 s ohne Context
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert ("g1", "m0") in sim.engine.overrides  # dokumentierte Grenze: > 45 s wird als Handbetrieb gesehen


def test_intermediate_state_is_debounced(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), intermediate=True, drop_context=True)
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert sim.state(E1) == "on"
    assert sim.engine.overrides == {}
    assert sim.engine.kinds("debounce")


def test_real_flip_after_debounce_becomes_manual(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.advance_to(L(2026, 12, 11, 15, 30, 20))
    sim.hand(E1, "off")  # ohne Context, 20 s nach unserem Befehl: erst entprellen
    assert sim.engine.overrides == {}
    sim.advance(seconds=4)
    assert sim.engine.overrides[("g1", "m0")].source == "device"


def test_foreign_automation_context_is_manual_even_inside_echo_window(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    sim.advance_to(L(2026, 12, 11, 15, 30, 1))
    sim.hand(E1, "off", parent="automation-ctx")
    assert sim.engine.overrides[("g1", "m0")].source == "automation"


def test_late_echo_of_older_command_is_corrected_once_without_manual(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.engine import Engine

    t0 = L(2026, 12, 11, 15, 30)
    e = Engine(flat_ctx)
    e.groups["g1"] = one()
    e.set_device(E1, "off")
    e.start(t0 - timedelta(hours=1))
    e.tick(t0 - timedelta(minutes=58))  # Beruhigungszeit vorbei
    (on,) = e.tick(t0)
    assert on.target is True
    assert e.still_valid(on, on.issued_at)
    e.mark_sent(on)
    e.device_changed(E1, "on", ContextInfo(id=on.ctx_id), t0 + timedelta(seconds=1))
    (off,) = e.switch_temporarily("g1", False, t0 + timedelta(seconds=2), duration=timedelta(hours=1))
    assert e.still_valid(off, off.issued_at)
    e.mark_sent(off)
    e.device_changed(E1, "off", ContextInfo(id=off.ctx_id), t0 + timedelta(seconds=3))
    # spätes Echo des alten Ein-Befehls ohne Context
    fix = e.device_changed(E1, "on", ContextInfo(), t0 + timedelta(seconds=4))
    assert [(c.target, c.reason) for c in fix] == [(False, "echo_correction")]
    assert e.overrides == {}
    # und nur einmal: das Echo des Korrekturbefehls löst nichts mehr aus
    assert e.still_valid(fix[0], fix[0].issued_at)
    e.mark_sent(fix[0])
    assert e.device_changed(E1, "off", ContextInfo(id=fix[0].ctx_id), t0 + timedelta(seconds=5)) == []


def test_in_flight_commands_both_echo_without_extra_commands(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), echo_s=8, drop_context=True)
    sim.execute(sim.engine.switch_temporarily("g1", True, sim.now, duration=timedelta(hours=1)))
    sim.advance(seconds=3)
    sim.execute(sim.engine.switch_temporarily("g1", False, sim.now, duration=timedelta(hours=1)))
    sim.advance(minutes=2)
    assert sim.state(E1) == "off" and sim.engine.overrides == {}
    assert [tg for _, tg in sim.sent_for(E1)] == [True, False]


def test_commands_are_retried_then_failed(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), ignore=True)
    sim.advance_to(L(2026, 12, 11, 15, 35))
    attempts = [t for t, tg in sim.sent_for(E1) if tg]
    assert [(t - L(2026, 12, 11, 15, 30)).total_seconds() for t in attempts] == [0, 10, 70]
    assert E1 in sim.engine.failed
    assert sim.engine.group_status("g1", sim.now) is GroupStatus.PROBLEM
    assert sim.engine.kinds("failed")


def test_retry_is_dropped_when_plan_changed(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one(), ignore=True)
    sim.advance_to(L(2026, 12, 11, 15, 30, 5))
    sim.execute(sim.engine.set_automation("g1", False, sim.now))  # kein Soll mehr
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert len(sim.sent_for(E1)) == 1  # 5.6: vor jedem Versand neu prüfen
    assert E1 not in sim.engine.failed


def test_partial_failure_is_not_group_problem(flat_ctx: PlanContext) -> None:
    g = Group("g1", windows=(w_abends(),), members=members(E1, E2))
    sim = boot(flat_ctx, g)
    sim.devices[E2].ignore = True
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert E2 in sim.engine.failed
    assert sim.engine.group_status("g1", sim.now) is GroupStatus.ON_SCHEDULE


# --- Saison beenden/starten, Abgabe, Archiv -----------------------------------------------


def test_end_and_start_season(flat_ctx: PlanContext) -> None:
    g = Group(
        "g1",
        windows=(w_abends(),),
        members=(Member("m0", E1, decor_name="Fenstersterne"),),
        subgroups=(),
    )
    sim = boot(flat_ctx, g, start=L(2026, 12, 11, 16, 0))
    sim.advance(minutes=5)
    assert sim.state(E1) == "on"
    sim.execute(sim.engine.end_season(["g1"], sim.now, turn_off=True))
    sim.advance(seconds=1)
    assert sim.state(E1) == "off"
    grp = sim.engine.groups["g1"]
    assert grp.automation_enabled is False and grp.members[0].decor_name == ""
    sim.advance_to(L(2026, 12, 12, 20, 0))
    assert sim.state(E1) == "off"  # pausiert: nichts mehr
    assert sim.engine.group_status("g1", sim.now) is GroupStatus.PAUSED
    sim.execute(sim.engine.start_season(["g1"], sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"


def test_release_with_turn_off_is_one_shot_with_result_per_device(flat_ctx: PlanContext) -> None:
    g = Group("g1", windows=(w_abends(),), members=members(E1, E2, E3))
    sim = boot(flat_ctx, g)
    sim.advance_to(L(2026, 12, 11, 17, 0))
    sim.set_unavailable(E3)
    sim.hand(E2, "off", user="x")
    cmds, results = sim.engine.release("g1", sim.now, turn_off=True)
    sim.execute(cmds)
    assert {r.entity_id: r.result for r in results} == {E1: "sent", E2: "already_off", E3: "not_reached"}
    sim.advance_to(L(2026, 12, 12, 2, 0))
    assert sim.state(E1) == "off"
    assert [tg for _, tg in sim.sent_for(E1)] == [True, False]  # nichts nachgeholt, nichts wiederholt
    assert sim.engine.groups["g1"].members == ()


def test_archive_and_restore_with_conflict_lock(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12, 0))
    sim.add_group(Group("g1", windows=(w_abends(),), members=members(E1)))
    sim.boot()
    cmds, _ = sim.engine.archive_group("g1", sim.now)
    sim.execute(cmds)
    sim.advance_to(L(2026, 12, 11, 17, 0))
    assert sim.sent == [] and "g1" in sim.engine.archived  # archivierte Gruppe schaltet nie
    sim.engine.update_group(Group("g2", windows=(w_abends(),), members=(Member("x", E1),)), sim.now)  # Gerät frei → neu
    with pytest.raises(ConflictError):
        sim.engine.restore_group("g1", sim.now)
    sim.engine.delete_group("g2", sim.now)
    sim.execute(sim.engine.restore_group("g1", sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"  # Automatik gleich an → Abgleich


def test_one_device_in_one_active_group_only(flat_ctx: PlanContext) -> None:
    sim = boot(flat_ctx, one())
    with pytest.raises(ConflictError):
        sim.engine.update_group(Group("g2", members=(Member("x", E1),)), sim.now)


def test_config_save_reconciles_only_on_relevant_change(flat_ctx: PlanContext) -> None:
    g = one()
    sim = boot(flat_ctx, g)
    sim.add_device(E2)
    sim.advance_to(L(2026, 12, 11, 17, 0))
    assert sim.state(E1) == "on"
    from dataclasses import replace

    # Nur Name/Anlass/Deko-Name: nichts
    out = sim.engine.update_group(replace(g, name="Neu", members=(Member("m0", E1, decor_name="Stern"),)), sim.now)
    assert out == []
    # Fenster verschoben (jetzt außerhalb): Abgleich → aus
    shifted = replace(g, windows=(win("abend", ft(20), ft(23)),))
    sim.execute(sim.engine.update_group(shifted, sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "off"
    # Hinzufügen eines Geräts: Abgleich dieses Geräts
    sim.execute(sim.engine.update_group(replace(shifted, windows=g.windows, members=members(E1, E2)), sim.now))
    sim.advance(seconds=1)
    assert (sim.state(E1), sim.state(E2)) == ("on", "on")


def test_subgroup_automation_pause_only_affects_subgroup(flat_ctx: PlanContext) -> None:
    g = Group(
        "g1",
        windows=(w_abends(),),
        members=(Member("m0", E1), Member("m1", E2, subgroup_id="s1", order=1)),
        subgroups=(Subgroup("s1"),),
    )
    sim = boot(flat_ctx, g)
    sim.execute(sim.engine.set_automation("g1", False, sim.now, subgroup_id="s1"))
    sim.advance_to(L(2026, 12, 11, 17, 0))
    assert (sim.state(E1), sim.state(E2)) == ("on", "off")
    sim.execute(sim.engine.set_automation("g1", True, sim.now, subgroup_id="s1"))
    sim.advance(seconds=1)
    assert sim.state(E2) == "on"
