"""Review Engine: letztes Fensterende der Saison wird ausgeführt (5.1 „ausgeführtes Ende“, 5.3 Fensterende)."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.planner import PlanContext, decide  # noqa: F401
from tests.conftest import L, members, w_abends
from tests.sim import make_sim

E1 = "switch.z06"


def season_group() -> Group:
    # letzte Fensterinstanz: 12.12. 15:30 → 13.12. 01:00 (flache Sonne, Untergang 16:00)
    return Group(
        "g1", "Test", windows=(w_abends(),), members=members(E1), season=Season(FixedDate(12, 1), FixedDate(12, 12))
    )


def test_last_window_end_of_season_switches_off(flat_ctx: PlanContext) -> None:
    """HA läuft durch: das Ende des letzten Fensters der Saison muss die Deko ausschalten."""
    sim = make_sim(flat_ctx, L(2026, 12, 12, 12, 0))
    sim.add_group(season_group())
    sim.boot()
    sim.advance_to(L(2026, 12, 12, 20, 0))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 13, 1, 5))
    assert sim.state(E1) == "off", sim.engine.kinds("skipped")


def test_last_window_end_missed_while_ha_down_is_executed_after_start(flat_ctx: PlanContext) -> None:
    """5.1: „war HA beim letzten Fensterende aus, wird es nach dem Start noch ausgeführt“."""
    sim = make_sim(flat_ctx, L(2026, 12, 12, 20, 0))
    sim.add_group(season_group())
    sim.boot()
    sim.advance(seconds=5)
    assert sim.state(E1) == "on"
    # HA geht 00:30 aus, kommt 02:00 wieder: neue Engine mit Laufzeitstand
    from custom_components.decor_scheduler.engine import Engine

    runtime = sim.engine.runtime_state()
    sim.engine = Engine(flat_ctx, runtime=runtime)
    sim.engine.groups["g1"] = season_group()
    sim.engine.set_device(E1, "on")
    sim.now = L(2026, 12, 13, 2, 0)
    sim.boot()
    sim.advance(minutes=5)
    assert sim.state(E1) == "off"


def test_control_reason_after_season_is_off_season(flat_ctx: PlanContext) -> None:
    dec = decide(season_group(), "m0", L(2026, 12, 13, 1, 0) + timedelta(hours=12), flat_ctx)
    assert dec.target is None
