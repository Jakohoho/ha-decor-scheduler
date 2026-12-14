"""Review Planer/Engine: Randfälle (keine Sonne, Staffel am Fensterende, Zeitumstellung, Jahreswechsel, Pause)."""

from __future__ import annotations

from datetime import date, timedelta

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import Group, Interval, Order, Pattern, StepPattern
from custom_components.decor_scheduler.planner import (
    PlanContext,
    decide,
    override_until,
    plan_day_windows,
    plan_edges,
)
from tests.conftest import TZ, L, ctx_of, flat_sun, from_hm_sun, ft, members, no_sun, w_abends, w_nacht, win
from tests.sim import make_sim

E = ("switch.a", "switch.b", "switch.c")


def test_polar_no_sunrise_hand_on_only_48h_limit() -> None:
    """4.8: fehlt der Sonnenaufgang, greift nur die 48-h-Grenze (keine Fenster mit Sonnenzeit)."""
    ctx = ctx_of(no_sun)
    g = Group("g1", windows=(w_nacht(),), members=members(E[0]))
    since = L(2026, 12, 11, 22, 0)
    until, reason = override_until(g, "m0", True, since, ctx)
    assert (until, reason) == (since + timedelta(hours=48), "max_48h")
    assert all(rw.skipped == "sun_event_missing" for rw in plan_day_windows(g, date(2026, 12, 11), ctx))


def test_dawn_skips_a_missing_sunrise_day_hint() -> None:
    """Hinweis-Test: 4.8 „der nächste [Sonnenaufgang] nach der Handaktion … Fehlt er, greift nur 48 h“.
    Fehlt nur der morgige Aufgang, nimmt der Code den übermorgigen (innerhalb 48 h). Grün = Ist-Verhalten."""
    ctx = ctx_of(from_hm_sun({date(2026, 12, 13): ((8, 0), (16, 0))}))
    g = Group("g1", windows=(win("w", ft(18), ft(19), weekdays=frozenset({6})),), members=members(E[0]))
    since = L(2026, 12, 11, 22, 0)  # Freitag, Fenster nur sonntags
    until, reason = override_until(g, "m0", True, since, ctx)
    assert reason == "dawn" and until == L(2026, 12, 13, 8, 30)


def test_sequential_steps_after_window_end_are_dropped(flat_ctx: PlanContext) -> None:
    """4.4: Staffelschritte, die nach dem Fensterende lägen, entfallen."""
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(120)))
    g = Group("g1", windows=(win("w", ft(18), ft(18, 3)),), members=members(*E), pattern=pattern)
    edges = plan_edges(g, L(2026, 12, 11, 17), L(2026, 12, 11, 19), flat_ctx)
    on = [(e.entity_id, e.time) for e in edges if e.target]
    assert on == [(E[0], L(2026, 12, 11, 18)), (E[1], L(2026, 12, 11, 18, 2))]
    off = [e.entity_id for e in edges if not e.target]
    assert set(off) == set(E)  # Aus wie Ein: alle drei Aus-Schritte (vor dem nächsten Beginn)


def test_random_order_differs_by_day_but_is_stable(flat_ctx: PlanContext) -> None:
    pattern = Pattern(on=StepPattern(Order.RANDOM, Interval.between(1, 60)))
    g = Group("g1", windows=(win("w", ft(18), ft(22)),), members=members(*E, "switch.d", "switch.e"), pattern=pattern)
    orders = set()
    for d in range(1, 8):
        e1 = [e.entity_id for e in plan_edges(g, L(2026, 12, d, 17), L(2026, 12, d, 19), flat_ctx) if e.target]
        e2 = [e.entity_id for e in plan_edges(g, L(2026, 12, d, 17), L(2026, 12, d, 19), flat_ctx) if e.target]
        assert e1 == e2
        orders.add(tuple(e1))
    assert len(orders) > 1


def test_dst_autumn_night_window_one_off_one_on() -> None:
    """25.10.2026: Fenster 23:00 → 02:30 (Folgetag) – doppelte 02:30 nur erstes Vorkommen, genau ein An/Aus."""
    ctx = ctx_of(flat_sun())
    g = Group("g1", windows=(win("w", ft(23), ft(2, 30), next_day=True),), members=members(E[0]))
    edges = plan_edges(g, L(2026, 10, 24, 22), L(2026, 10, 25, 5), ctx)
    assert [(e.target, e.time) for e in edges] == [(True, L(2026, 10, 24, 23)), (False, L(2026, 10, 25, 2, 30))]
    assert (L(2026, 10, 25, 2, 30) - L(2026, 10, 24, 23)) == timedelta(hours=3, minutes=30)


def test_dst_spring_start_in_gap_moves_to_0300() -> None:
    ctx = ctx_of(flat_sun())
    g = Group("g1", windows=(win("w", ft(2, 30), ft(5)),), members=members(E[0]))
    (rw,) = plan_day_windows(g, date(2026, 3, 29), ctx)
    assert rw.start is not None and rw.start.astimezone(TZ).hour == 3 and rw.start.astimezone(TZ).minute == 0


def test_new_year_window_runs_through_with_season_end_0101(flat_ctx: PlanContext) -> None:
    """Saison bis 31.12. (einschließlich): das Fenster des 31.12. läuft bis 01:00 am 01.01."""
    g = Group("g1", windows=(w_abends(),), members=members(E[0]), season=Season(FixedDate(12, 1), FixedDate(12, 31)))
    assert decide(g, "m0", L(2027, 1, 1, 0, 30), flat_ctx).target is True
    assert decide(g, "m0", L(2027, 1, 1, 15, 45), flat_ctx).target is None


def test_pause_with_expiry_does_not_send_while_master_off(flat_ctx: PlanContext) -> None:
    """4.9: bei Pause-Ablauf und Hauptschalter aus wird nichts gesendet."""
    g = Group("g1", windows=(w_abends(),), members=members(E[0]))
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12, 0))
    sim.add_group(g)
    sim.boot()
    sim.engine.pause("g1", L(2026, 12, 11, 18, 0), sim.now)
    sim.execute(sim.engine.set_master(False, sim.now))
    sim.advance_to(L(2026, 12, 11, 19, 0))
    assert sim.sent == [] and sim.state(E[0]) == "off"
    assert sim.engine.groups["g1"].paused_until is None
    sim.execute(sim.engine.set_master(True, sim.now))
    sim.advance(seconds=5)
    assert sim.state(E[0]) == "on"


def test_subgroup_hand_on_after_early_end_kept_until_group_end(flat_ctx: PlanContext) -> None:
    """Stufe 4 vor 6: Hand-an nach dem frühen Ende der Untergruppe gilt bis zum nächsten Schaltpunkt."""
    from custom_components.decor_scheduler.model import Subgroup

    sub = Subgroup("s", early_end={"abend": ft(23)})
    g = Group(
        "g1", windows=(w_abends(),), members=(*members(E[0]), *members(E[1], subgroup="s", start=1)), subgroups=(sub,)
    )
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12, 0))
    sim.add_group(g)
    sim.boot()
    sim.advance_to(L(2026, 12, 11, 23, 30))
    assert sim.state(E[1]) == "off" and sim.state(E[0]) == "on"
    sim.hand(E[1], "on", user="alex")
    sim.advance_to(L(2026, 12, 12, 0, 59))
    assert sim.state(E[1]) == "on"
    sim.advance_to(L(2026, 12, 12, 9, 0))
    assert sim.state(E[1]) == "off"  # spätestens Tagesanbruch/nächster Schaltpunkt
