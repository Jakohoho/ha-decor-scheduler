"""Engine gegen Planer: beide Häuser (4.15), Sommerzeit, Wechselwirkungs-Raster (kurz davor/gleichzeitig/danach)."""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from custom_components.decor_scheduler.engine import ContextInfo
from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.planner import PlanContext, decide, plan_edges
from tests.conftest import HOUSE_MODES, L, astral_sun_fn, ctx_of, hm, members, table_sun
from tests.sim import make_sim

E1, E2 = "switch.z06", "switch.z07"


def house_group(mode: str) -> Group:
    return Group("g1", windows=HOUSE_MODES[mode](), members=members(E1, E2))


def check_run(ctx: PlanContext, group: Group, start, end) -> None:  # type: ignore[no-untyped-def]
    """Ungestörter Lauf: Befehle == plan_edges (Funk-Staffel < 1 s), Gerätezustand == Prüfkette."""
    sim = make_sim(ctx, start)
    sim.add_group(group)
    sim.boot()
    moment = sim.now
    while moment < end:
        moment += timedelta(minutes=5)
        sim.advance_to(moment + timedelta(seconds=1))  # Echo + Funk-Staffel (< 1 s) abwarten
        for m in group.members:
            dec = decide(group, m.id, moment + timedelta(seconds=1), ctx)
            assert dec.target is not None
            assert sim.state(m.entity_id) == ("on" if dec.target else "off"), (hm(moment), m.entity_id, dec.code)
    first = start + timedelta(seconds=61)  # davor: Abgleich nach dem Start
    planned = [e for e in plan_edges(group, first, moment, ctx)]
    got = [(t, e, tg) for t, e, tg, _ in sim.sent if t >= first]
    assert len(got) == len(planned), (len(got), len(planned))  # keine Zusatzbefehle: kein Dauerzwang
    for edge in planned:
        match = [
            g
            for g in got
            if g[1] == edge.entity_id and g[2] == edge.target and abs((g[0] - edge.time).total_seconds()) < 1
        ]
        assert len(match) == 1, (edge.time, edge.entity_id, edge.target)
        got.remove(match[0])


@pytest.mark.parametrize("mode", sorted(HOUSE_MODES))
def test_houses_table_days_including_dst_change(mode: str) -> None:
    """24./25.10.2026: Sommerzeit endet nachts um 03:00 (02:00 doppelt)."""
    check_run(ctx_of(table_sun), house_group(mode), L(2026, 10, 24, 12, 0), L(2026, 10, 25, 12, 0))


@pytest.mark.parametrize("mode", sorted(HOUSE_MODES))
@pytest.mark.parametrize(
    ("first", "days"),
    [(date(2026, 12, 20), 3), (date(2026, 3, 27), 3), (date(2026, 6, 20), 2)],
    ids=["jahreswechsel-nah", "sommerzeitbeginn-29-03", "sommer"],
)
def test_houses_astral_multi_day(mode: str, first: date, days: int) -> None:
    ctx = ctx_of(astral_sun_fn())
    start = L(first.year, first.month, first.day, 12, 0)
    check_run(ctx, house_group(mode), start, start + timedelta(days=days))


def test_year_change_window_runs_through_new_year() -> None:
    ctx = ctx_of(astral_sun_fn())
    check_run(ctx, house_group("haus_a_frueh_abends"), L(2026, 12, 30, 12, 0), L(2027, 1, 2, 12, 0))


# --- Wechselwirkungs-Raster: Handaktion kurz davor / gleichzeitig / kurz danach -----------


@pytest.mark.parametrize("offset_ms", [-30_000, -1_000, 500, 1_000, 30_000])
@pytest.mark.parametrize("hand", ["on", "off"])
@pytest.mark.parametrize("point", ["start", "end"])
def test_hand_action_around_schedule_point(flat_ctx: PlanContext, offset_ms: int, hand: str, point: str) -> None:
    """Hand-Aktion relativ zum Schaltpunkt (5.3): davor endet sie am Schaltpunkt (Plan gilt), danach gewinnt sie."""
    g = Group("g1", windows=HOUSE_MODES["haus_a_abends"](), members=members(E1))
    edge = L(2026, 12, 11, 15, 30) if point == "start" else L(2026, 12, 12, 1, 0)
    sim = make_sim(flat_ctx, edge - timedelta(hours=3))
    sim.add_group(g)
    sim.boot()
    sim.advance_to(edge + timedelta(milliseconds=offset_ms))
    sim.hand(E1, hand, user="haus_b")
    sim.advance_to(edge + timedelta(minutes=2))
    plan_after = {"start": "on", "end": "off"}[point]
    if offset_ms < 0:
        assert sim.state(E1) == plan_after  # Handbetrieb endet am Schaltpunkt
    else:
        assert sim.state(E1) == hand  # Handaktion nach dem Schaltpunkt gewinnt bis zum nächsten
    assert E1 not in sim.engine.failed


def test_two_groups_cannot_fight_for_one_device(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12, 0))
    sim.add_group(house_group("haus_a_abends"))
    sim.boot()
    from custom_components.decor_scheduler.engine import ConflictError

    with pytest.raises(ConflictError):
        sim.engine.update_group(Group("g2", members=members(E1)), sim.now)
    assert ContextInfo()  # Import-Nutzung
