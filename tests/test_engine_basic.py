"""Engine: Zeitplan, Neustart, Offline, Handbetrieb, Pause, Saison (Ereignistabelle 5.3) – Soll kommt aus dem Planer."""

from __future__ import annotations

from datetime import timedelta

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.engine import ContextInfo
from custom_components.decor_scheduler.model import Group, Occasion
from custom_components.decor_scheduler.planner import PlanContext, decide
from tests.conftest import L, ft, hm, members, w_abends, w_frueh
from tests.sim import Sim, make_sim

E1 = "switch.z06"


def abend_group(**kw: object) -> Group:
    """Haus A „abends an“: Untergang −30 (15:30) → 01:00 Folgetag, bei flacher Sonne (Aufgang 08:00)."""
    return Group("g1", "Test", windows=(w_abends(),), members=members(E1), **kw)  # type: ignore[arg-type]


def make(ctx: PlanContext, group: Group, start=None) -> Sim:  # type: ignore[no-untyped-def]
    sim = make_sim(ctx, start or L(2026, 12, 11, 12, 0))
    sim.add_group(group)
    sim.boot()
    return sim


def test_window_start_and_end_switch(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 15, 29))
    assert sim.state(E1) == "off"
    sim.advance_to(L(2026, 12, 11, 15, 31))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 12, 1, 1))
    assert sim.state(E1) == "off"
    times = [(hm(t), tg) for t, tg in sim.sent_for(E1)]
    assert times == [("15:30", True), ("01:00", False)]


def test_nothing_sent_when_already_in_state(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 11, 20, 0))
    sim.add_group(abend_group())
    sim.devices[E1].state = "on"
    sim.engine.set_device(E1, "on")
    sim.boot()
    sim.advance_to(L(2026, 12, 11, 23, 0))
    assert sim.sent == []


def test_restart_during_window_catches_up_after_settle(flat_ctx: PlanContext) -> None:
    """Stromausfall: Steckdose kommt „aus“ hoch, obwohl sie leuchten soll → nach 60 s wieder an."""
    sim = make_sim(flat_ctx, L(2026, 12, 11, 20, 0))
    sim.add_group(abend_group())
    sim.engine.start(sim.now)
    sim.advance(seconds=59)
    assert sim.sent == []  # Beruhigungszeit
    sim.advance(seconds=2)
    assert sim.state(E1) == "on"
    assert sim.sent[0][3] == "reconcile"


def test_no_periodic_enforcement(flat_ctx: PlanContext) -> None:
    """Nie dauerhaft erzwingen: Hand-aus im Fenster wird respektiert, nichts wird nachgeschaltet."""
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 16, 0))
    sim.hand(E1, "off", user="haus_b")
    sim.advance_to(L(2026, 12, 11, 23, 0))
    assert sim.state(E1) == "off"
    assert [(hm(t), tg) for t, tg in sim.sent_for(E1)] == [("15:30", True)]
    ov = sim.engine.overrides[("g1", "m0")]
    assert ov.source == "user:haus_b" and ov.state is False
    assert hm(ov.until) == "01:00"
    # nächster Schaltpunkt (Fensterende): Handbetrieb endet, Plan gilt wieder
    sim.advance_to(L(2026, 12, 12, 1, 5))
    assert ("g1", "m0") not in sim.engine.overrides
    sim.advance_to(L(2026, 12, 12, 15, 40))
    assert sim.state(E1) == "on"


def test_hand_on_outside_window_ends_at_dawn(flat_ctx: PlanContext) -> None:
    """Alex schaltet um 17:15… hier 10:00 außerhalb von Fenstern ein: Tagesanbruch-Regel (Aufgang 08:00 +30)."""
    sim = make(flat_ctx, abend_group(), start=L(2026, 12, 11, 5, 0))
    sim.advance_to(L(2026, 12, 11, 9, 0))
    sim.hand(E1, "on", user="alex")
    assert sim.engine.overrides[("g1", "m0")].until == L(2026, 12, 11, 15, 30)  # nächster Schaltpunkt kommt vor Dawn
    sim.advance_to(L(2026, 12, 11, 10, 0))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 11, 15, 29))
    assert sim.state(E1) == "on"


def test_dawn_rule_switches_off_hand_on_at_night(flat_ctx: PlanContext) -> None:
    """Nach Fensterende (01:00) von Hand an → bis 08:30 (Aufgang +30), dann wieder aus."""
    sim = make(flat_ctx, abend_group(), start=L(2026, 12, 11, 23, 0))
    sim.advance_to(L(2026, 12, 12, 2, 0))
    assert sim.state(E1) == "off"
    sim.hand(E1, "on", user="alex")
    sim.advance_to(L(2026, 12, 12, 8, 29))
    assert sim.state(E1) == "on"
    sim.advance_to(L(2026, 12, 12, 8, 31))
    assert sim.state(E1) == "off"
    assert hm(sim.sent_for(E1)[-1][0]) == "08:30"
    assert sim.sent[-1][3] == "dawn"


def test_dawn_rule_can_be_disabled(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 12, 2, 0))
    sim.engine.settings = type(sim.engine.settings)(dawn_rule=False)
    sim.add_group(abend_group())
    sim.boot()
    sim.hand(E1, "on", user="alex")
    sim.advance_to(L(2026, 12, 12, 12, 0))
    assert sim.state(E1) == "on"  # nur die 48-h-Grenze bzw. der nächste Schaltpunkt (15:30) gilt


def test_attribute_and_availability_changes_are_never_manual(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 16, 0))
    sim.set_unavailable(E1)
    sim.set_available(E1, "on")  # kommt zurück, passend zum Plan
    sim.engine.device_changed(E1, "on", ContextInfo(), sim.now)  # gleicher Zustand: Attributänderung
    assert sim.engine.overrides == {}
    assert sim.engine.kinds("manual_detected") == []


def test_offline_at_switch_time_then_back(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.set_unavailable(E1)
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert sim.sent == []  # nichts gesendet
    assert sim.engine.kinds("offline")
    sim.set_available(E1, "off")
    assert sim.state(E1) == "off"
    sim.advance(seconds=2)
    assert sim.state(E1) == "on"  # zurück → Abgleich


def test_offline_back_after_window_end_sends_off_not_on(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 20, 0))
    sim.set_unavailable(E1)
    sim.advance_to(L(2026, 12, 12, 2, 0))
    sim.set_available(E1, "on")  # Funk war weg, Gerät leuchtet noch
    sim.advance(seconds=2)
    assert sim.state(E1) == "off"  # „auch ein Aus“


def test_pause_stops_commands_and_automation_on_reconciles(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 16, 0))
    sim.hand(E1, "off", user="haus_b")
    sim.execute(sim.engine.set_automation("g1", False, sim.now))
    assert sim.engine.overrides == {}  # Handbetrieb wird verworfen
    sim.advance_to(L(2026, 12, 12, 2, 0))
    assert sim.sent_for(E1)[-1][1] is True  # Fensterende wurde nicht geschaltet (kein Befehl nach dem Einschalten)
    assert len(sim.sent_for(E1)) == 1
    sim.hand(E1, "off")  # pausiert: kein Handbetrieb
    assert sim.engine.overrides == {}
    sim.advance_to(L(2026, 12, 12, 16, 0))
    sim.execute(sim.engine.set_automation("g1", True, sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"  # Automatik an → Abgleich


def test_pause_with_expiry_reconciles_when_controlled(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.advance_to(L(2026, 12, 11, 12, 0))
    sim.engine.pause("g1", L(2026, 12, 11, 17, 0), sim.now)
    sim.advance_to(L(2026, 12, 11, 16, 59))
    assert sim.state(E1) == "off"  # Fenster begann pausiert
    sim.advance_to(L(2026, 12, 11, 17, 1))
    assert sim.state(E1) == "on"  # Ablauf → Abgleich
    assert sim.engine.groups["g1"].paused_until is None


def test_master_off_blocks_but_direct_commands_work(flat_ctx: PlanContext) -> None:
    sim = make(flat_ctx, abend_group())
    sim.execute(sim.engine.set_master(False, sim.now))
    sim.advance_to(L(2026, 12, 11, 16, 0))
    assert sim.state(E1) == "off"
    sim.execute(sim.engine.switch("g1", True, sim.now, user_id="alex"))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"  # direkter Befehl wirkt immer
    assert sim.engine.overrides == {}  # nicht gesteuert → kein Handbetrieb
    sim.execute(sim.engine.set_master(True, sim.now))
    sim.advance(seconds=1)
    assert sim.state(E1) == "on"  # Abgleich: im Fenster → an


def test_out_of_season_nothing_happens(flat_ctx: PlanContext) -> None:
    g = abend_group(season=Season(FixedDate(1, 10), FixedDate(1, 20)), occasion=Occasion.CHRISTMAS)
    sim = make(flat_ctx, g)
    sim.advance_to(L(2026, 12, 12, 2, 0))
    assert sim.sent == []
    sim.hand(E1, "on")  # außerhalb der Saison keine Handbetrieb-Erkennung
    assert sim.engine.overrides == {}
    assert sim.engine.kinds("external_ignored")
    sim.advance_to(L(2026, 12, 12, 20, 0))
    assert sim.state(E1) == "on"  # und keine Tagesanbruch-Regel: nichts wird geschaltet


def test_season_phase_end_drops_override(flat_ctx: PlanContext) -> None:
    g = abend_group(season=Season(FixedDate(12, 1), FixedDate(12, 12)))
    sim = make(flat_ctx, g, start=L(2026, 12, 12, 12, 0))
    sim.advance_to(L(2026, 12, 12, 16, 0))
    sim.hand(E1, "off", user="haus_b")
    assert ("g1", "m0") in sim.engine.overrides
    sim.advance_to(L(2026, 12, 13, 1, 5))  # Saisonphase endet mit dem ausgeführten Ende des letzten Fensters
    assert sim.engine.overrides == {}
    assert sim.engine.kinds("override_dropped") or sim.engine.kinds("override_ended")


def test_decisions_agree_with_planner_every_minute(flat_ctx: PlanContext) -> None:
    """Ohne Störungen entspricht der Gerätezustand minütlich dem Soll der Prüfkette (Planer)."""
    g = Group("g1", windows=(w_abends(), w_frueh(4, 45)), members=members(E1))
    sim = make(flat_ctx, g, start=L(2026, 12, 11, 0, 0))
    moment = sim.now
    for _ in range(3 * 24 * 60 // 5):
        moment += timedelta(minutes=5)
        sim.advance_to(moment)
        dec = decide(sim.engine.groups["g1"], "m0", moment, flat_ctx)
        assert dec.target is not None
        assert sim.state(E1) == ("on" if dec.target else "off"), (hm(moment), dec.code)
    assert ft(0)  # Import-Nutzung
