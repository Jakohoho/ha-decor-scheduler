"""Review Engine: Uhrzeit E ist ein planmäßiger Schaltpunkt und nutzt das Schaltmuster (5.6)."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.engine import SourceView
from custom_components.decor_scheduler.model import (
    Group,
    Interval,
    Order,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
)
from custom_components.decor_scheduler.planner import PlanContext
from tests.conftest import L, ft, members, w_nacht
from tests.sim import make_sim

E = ("switch.a", "switch.b", "switch.c")
HELPER = Source("input_boolean.da", SourceKind.HELPER)


def test_e_time_uses_switch_pattern(flat_ctx: PlanContext) -> None:
    """5.6: „Planmäßige Schaltpunkte (Fensterbeginn/-ende, frühes Ende der Untergruppe, **E**) nutzen das
    Schaltmuster der Gruppe“. Aus nacheinander mit 60 s → Aus-Befehle 22:30:00, 22:31:00, 22:32:00."""
    cfg = PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, early_off_at=ft(22, 30), sources=(HELPER,))
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(60)))
    g = Group("g1", windows=(w_nacht(),), members=members(*E), presence=cfg, pattern=pattern)
    sim = make_sim(flat_ctx, L(2026, 12, 11, 20, 0))
    sim.add_group(g)
    sim.engine.sources["input_boolean.da"] = SourceView("on", sim.now - timedelta(hours=1))
    sim.boot()
    sim.advance(seconds=5)
    sim.advance_to(L(2026, 12, 11, 22, 40))
    offs = sorted(t for t, e, tg, _ in sim.sent if not tg)
    assert len(offs) == 3
    assert offs[-1] - offs[0] >= timedelta(seconds=120), offs
