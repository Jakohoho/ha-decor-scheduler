"""Review Engine: Ende des Handbetriebs am Schaltpunkt = Abgleich (5.3), auch nach Konfigurationsänderung."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.engine import SourceView
from custom_components.decor_scheduler.model import Group, PresenceConfig, PresenceMode, Source, SourceKind
from custom_components.decor_scheduler.planner import PlanContext
from tests.conftest import L, ft, members, w_abends, win
from tests.sim import Sim, make_sim

E1 = "switch.a"
HELPER = Source("input_boolean.da", SourceKind.HELPER)


def boot(ctx: PlanContext, group: Group, start, sources: dict[str, str] | None = None) -> Sim:  # type: ignore[no-untyped-def]
    sim = make_sim(ctx, start)
    sim.add_group(group)
    for ent, st in (sources or {}).items():
        sim.engine.sources[ent] = SourceView(st, start - timedelta(hours=2))
    sim.boot()
    sim.advance(seconds=5)
    return sim


def test_window_start_reconciles_hand_on_while_nobody_home(flat_ctx: PlanContext) -> None:
    """Hand-an während laufender Abwesenheit gilt bis zum nächsten Schaltpunkt (4.8). Am Fensterbeginn endet
    der Handbetrieb und es wird abgeglichen (5.3 „Abgleich“): Soll = aus (niemand da) → aus."""
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(HELPER,))
    g = Group("g1", windows=(w_abends(),), members=members(E1), presence=cfg)  # 15:30 → 01:00
    sim = boot(flat_ctx, g, L(2026, 12, 11, 13, 0), {"input_boolean.da": "off"})
    sim.hand(E1, "on", user="alex")
    sim.advance_to(L(2026, 12, 11, 15, 35))
    assert ("g1", "m0") not in sim.engine.overrides
    assert sim.engine.decision("g1", "m0", sim.now).target is False
    assert sim.state(E1) == "off", sim.engine.kinds("skipped")


def test_override_end_follows_new_switch_point_after_config_save(flat_ctx: PlanContext) -> None:
    """Hand-aus vor dem Fenster gilt bis zum nächsten Schaltpunkt. Wird das Fenster danach auf früher gelegt,
    ist der neue Fensterbeginn der nächste Schaltpunkt – die Deko darf nicht den ganzen Abend aus bleiben."""
    g = Group("g1", windows=(win("w", ft(17), ft(22)),), members=members(E1))
    sim = boot(flat_ctx, g, L(2026, 12, 11, 13, 0))
    sim.hand(E1, "on", user="haus_b")
    sim.hand(E1, "off", user="haus_b")  # Hand-aus 13:00, gilt bis 17:00
    sim.execute(sim.engine.update_group(Group("g1", windows=(win("w", ft(15), ft(22)),), members=members(E1)), sim.now))
    sim.advance_to(L(2026, 12, 11, 18, 0))
    assert sim.state(E1) == "on", (sim.engine.overrides, sim.engine.kinds("skipped"))
