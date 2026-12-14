"""Review Engine: „Vorübergehend“-Ablauf bei ungesteuerter Gruppe, Anwesenheit bei Zonenwechsel/Datenlücke."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.engine import SourceView
from custom_components.decor_scheduler.model import Group, PresenceConfig, PresenceMode, Source, SourceKind
from custom_components.decor_scheduler.planner import PlanContext
from tests.conftest import L, members, w_abends
from tests.sim import Sim, make_sim

E1 = "switch.a"
HELPER = Source("input_boolean.da", SourceKind.HELPER)
TRACKER = Source("person.alex", SourceKind.TRACKER)


def boot(ctx: PlanContext, group: Group, start, sources: dict[str, str]) -> Sim:  # type: ignore[no-untyped-def]
    sim = make_sim(ctx, start)
    sim.add_group(group)
    for ent, st in sources.items():
        sim.engine.sources[ent] = SourceView(st, start - timedelta(hours=2))
    sim.boot()
    sim.advance(seconds=5)
    return sim


# --- „Vorübergehend“ endet, Gruppe nicht gesteuert → vorheriger Zustand (4.7) ---------------------------


def test_temporary_restore_survives_send_recheck_when_group_paused(flat_ctx: PlanContext) -> None:
    """4.7: Ablauf bei ungesteuerter Gruppe → zurück auf den Zustand vor dem Befehl.

    Der HA-Adapter (runtime.py) ruft vor jedem Versand ``still_valid``; der Rückschaltbefehl darf dort
    nicht verworfen werden (er ist ein gültiger direkter Befehl, die Gruppe ist ja gar nicht gesteuert).
    """
    g = Group("g1", windows=(w_abends(),), members=members(E1), automation_enabled=False)
    sim = boot(flat_ctx, g, L(2026, 12, 11, 12, 0), {})
    eng = sim.engine
    sim.execute(eng.switch_temporarily("g1", True, sim.now, duration=timedelta(minutes=5)))
    sim.advance(seconds=5)
    assert sim.state(E1) == "on"
    when = sim.now + timedelta(minutes=5, seconds=1)
    cmds = eng.tick(when)
    restore = [c for c in cmds if c.entity_id == E1]
    assert restore and restore[0].target is False
    assert eng.still_valid(restore[0], when), "Rückschalten wird vor dem Versand verworfen – Gerät bleibt an"


# --- Anwesenheit: Person wechselt zwischen Zonen außer Haus (4.6) -----------------------------------------


def test_tracker_zone_change_while_away_keeps_absence(flat_ctx: PlanContext) -> None:
    """„abwesend, wenn alle gewählten seit ≥ 10 min nicht zu Hause“ – ein Wechsel not_home → Zone „Arbeit“
    ist kein Heimkommen; die Deko darf dabei nicht für 10 min angehen."""
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(TRACKER,))
    g = Group("g1", windows=(w_abends(),), members=members(E1), presence=cfg)
    sim = boot(flat_ctx, g, L(2026, 12, 11, 17, 0), {"person.alex": "not_home"})
    assert sim.state(E1) == "off"  # niemand da seit 2 h
    sim.execute(sim.engine.source_changed("person.alex", "Arbeit", sim.now))
    sim.advance(seconds=5)
    assert sim.state(E1) == "off", sim.sent


# --- Anwesenheit: kurze Datenlücke während laufender Abwesenheit (4.6, 4.8) ------------------------------


def test_data_gap_during_absence_does_not_restart_absence_and_end_hand_on(flat_ctx: PlanContext) -> None:
    """4.8: Hand-an **während** laufender Abwesenheit wird respektiert; nur der Beginn der Abwesenheit schaltet.
    4.6: fehlende Daten ändern nie den Plan. Eine kurze Lücke (unavailable) und danach wieder „aus“ ist kein
    neuer Abwesenheitsbeginn."""
    cfg = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(HELPER,))
    g = Group("g1", windows=(w_abends(),), members=members(E1), presence=cfg)
    sim = boot(flat_ctx, g, L(2026, 12, 11, 17, 0), {"input_boolean.da": "off"})
    assert sim.state(E1) == "off"
    sim.hand(E1, "on", user="alex")  # während Abwesenheit: respektiert
    assert ("g1", "m0") in sim.engine.overrides
    sim.execute(sim.engine.source_changed("input_boolean.da", "unavailable", sim.now))
    sim.advance(seconds=30)
    sim.execute(sim.engine.source_changed("input_boolean.da", "off", sim.now))
    sim.advance(seconds=5)
    assert sim.state(E1) == "on", sim.engine.kinds("override_ended")
