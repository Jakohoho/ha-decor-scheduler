"""Beruhigungszeit nach dem Start (60 s): was darin fällig wird, darf nicht bis zum Sicherheits-Tick liegen bleiben."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.planner import PlanContext
from tests.conftest import L, simple_group, w_abends
from tests.sim import make_sim


def test_hand_action_during_settle_is_respected_right_after_settle(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 11, 20, 0))  # mitten im Abendfenster
    group = simple_group((w_abends(),))
    sim.add_group(group, state="on")
    sim.boot(settle=False)
    sim.advance(seconds=10)
    sim.hand("switch.z00", "off")  # jemand schaltet in der Beruhigungszeit aus
    sim.advance(seconds=55)  # Beruhigungszeit vorbei (60 s) + Entprellung
    ov = sim.engine.overrides.get(("g1", "m0"))
    assert ov is not None and ov.state is False, sim.engine.kinds("debounce")
    assert sim.state("switch.z00") == "off"  # Abgleich respektiert die Handaktion
    assert not [s for s in sim.sent_for("switch.z00") if s[1] is True]


def test_retry_due_during_settle_runs_right_after_settle(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 11, 20, 0))
    group = simple_group((w_abends(),))
    sim.add_group(group, state="off", ignore=True)  # Gerät meldet nichts zurück
    sim.boot(settle=False)
    sim.advance(seconds=5)
    sim.execute(sim.engine.switch("g1", True, sim.now))  # direkter Befehl in der Beruhigungszeit
    first = len(sim.sent_for("switch.z00"))
    sim.advance(seconds=70)  # 10-s-Wiederholung fiel in die Beruhigungszeit
    sent = sim.sent_for("switch.z00")
    assert len(sent) > first
    assert sent[first][0] - sim.engine.started_at <= timedelta(seconds=62), (
        sent
    )  # gleich nach Ende, nicht erst nach 5 min
