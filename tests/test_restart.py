"""Neustart und Rückkehr von Geräten (4.14): Handbetrieb, „Vorübergehend“ und Anwesenheit gehen nahtlos weiter."""

from __future__ import annotations

import json
from dataclasses import replace
from datetime import datetime, timedelta

import pytest

from custom_components.decor_scheduler.engine import ContextInfo, Engine, SourceView
from custom_components.decor_scheduler.model import (
    Group,
    Member,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
)
from custom_components.decor_scheduler.planner import PlanContext
from custom_components.decor_scheduler.serialize import runtime_from_json, runtime_to_json
from tests.conftest import L, ft, win
from tests.sim import Sim, make_sim

LAMP = "light.x"
KEY = ("g", "m")
SOURCES = {
    "tracker": Source("person.a", SourceKind.TRACKER),
    "motion": Source("binary_sensor.m", SourceKind.MOTION),
    "helper": Source("input_boolean.h", SourceKind.HELPER),
}


def at(hour: int, minute: int = 0, second: int = 0) -> datetime:
    return L(2026, 12, 10, hour, minute, second)


def lamp(source: Source | None = None, **kwargs: object) -> Group:
    presence = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (source,)) if source else PresenceConfig()
    return Group(
        "g", "G", windows=(win("abend", ft(17), ft(22)),), presence=presence, members=(Member("m", LAMP),), **kwargs
    )  # type: ignore[arg-type]


def running(ctx: PlanContext, group: Group, now: datetime, **sources: tuple[str, datetime]) -> Sim:
    sim = make_sim(ctx, now)
    sim.add_group(group)
    for kind, (state, since) in sources.items():
        sim.engine.source_changed(SOURCES[kind].entity_id, state, now, since)
    sim.boot()
    sim.advance(seconds=2)  # Rückmeldung des ersten Befehls
    return sim


def restart(
    sim: Sim,
    reports: tuple[str, ...] = (),
    *,
    down: timedelta = timedelta(seconds=70),
    clean: bool = True,
    settle: bool = True,
    **sources: str,
) -> Sim:
    """HA neu starten: Speichern, neue Engine, Gerät meldet sich mit ``reports`` (je 1,2 s Abstand) zurück."""
    stored = json.loads(json.dumps(runtime_to_json(sim.engine.runtime_state(sim.now if clean else None))))
    engine = Engine(sim.engine.ctx, sim.engine.settings, runtime_from_json(stored, sim.engine.master))
    new = Sim(engine, sim.now + down)
    real = sim.state(LAMP)
    new.add_group(sim.engine.groups["g"], state=real)
    if reports:
        engine.set_device(LAMP, "unavailable")
    for kind in sources:
        engine.sources[SOURCES[kind].entity_id] = SourceView("unknown", new.now)
    engine.start(new.now)
    new.advance(seconds=3)
    for kind, state in sources.items():  # Quellen melden sich erst nach und nach, für HA ist das eine neue Änderung
        new.execute(engine.source_changed(SOURCES[kind].entity_id, state, new.now, new.now))
    for state in reports:
        new.devices[LAMP].state = state
        new.execute(engine.device_changed(LAMP, state, ContextInfo(id="fremd"), new.now))
        new.advance(seconds=1.2)
    if settle:
        new.advance(seconds=70)
    return new


# --- Platzhalter: erst „aus“, dann der echte Zustand (Tasmota) ----------------------------------


def test_placeholder_after_restart_is_not_manual(flat_ctx: PlanContext) -> None:
    new = restart(running(flat_ctx, lamp(), at(18)), ("off", "on"))
    assert new.engine.overrides == {} and new.state(LAMP) == "on"
    assert new.engine.kinds("manual_detected") == []


def test_placeholder_loaded_before_the_start_is_not_manual(flat_ctx: PlanContext) -> None:
    """Der Platzhalter steht schon da, wenn die Integration startet; der echte Zustand folgt danach."""
    sim = running(flat_ctx, lamp(), at(18))
    new = restart(sim, settle=False)
    engine = Engine(flat_ctx, sim.engine.settings, sim.engine.runtime_state())
    engine.groups["g"] = lamp()
    engine.set_device(LAMP, "off")
    engine.start(new.now)
    assert engine.device_changed(LAMP, "on", ContextInfo(id="fremd"), new.now + timedelta(seconds=1)) == []
    assert engine.overrides == {}


def test_manual_operation_keeps_its_origin_and_end(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(14))
    sim.execute(sim.engine.switch("g", True, sim.now, user_id="u1"))
    sim.advance(minutes=5)
    before = sim.engine.overrides[KEY]
    for reports in ((), ("on",), ("off", "on")):
        assert restart(sim, reports).engine.overrides == {KEY: before}


def test_manual_off_survives_a_stale_on(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(18))
    sim.hand(LAMP, "off", user="u1")
    before = sim.engine.overrides[KEY]
    new = restart(sim, ("on", "off"))
    assert new.engine.overrides == {KEY: before} and new.state(LAMP) == "off" and new.sent == []


@pytest.mark.parametrize("automation", [True, False], ids=["automatik", "ohne"])
def test_temporary_command_still_ends(automation: bool, flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(automation_enabled=automation), at(14))
    sim.execute(sim.engine.switch_temporarily("g", True, sim.now, duration=timedelta(minutes=30)))
    sim.advance(minutes=5)
    new = restart(sim, ("off", "on"))
    assert new.state(LAMP) == "on" and KEY in new.engine.temps and new.engine.overrides == {}
    new.advance(minutes=60)
    assert new.state(LAMP) == "off" and new.engine.temps == {}


def test_real_actions_after_the_restart_count(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(18))
    new = restart(sim, ("off", "on"), settle=False)
    new.hand(LAMP, "off", user="u1")  # mit Urheber: auch direkt nach der Rückkehr
    assert new.engine.overrides[KEY].source == "user:u1"

    new = restart(sim, ("off", "on"), settle=False)
    new.advance(seconds=10)
    new.hand(LAMP, "off")  # am Gerät, noch in der Beruhigungszeit
    new.advance(seconds=70)
    assert new.engine.overrides[KEY].source == "device" and new.state(LAMP) == "off"


# --- Dasselbe ohne Neustart: Gerät war nur kurz weg ---------------------------------------------


def test_stale_state_after_a_power_cut_is_corrected_not_kept(flat_ctx: PlanContext) -> None:
    """Die Steckdose fährt „aus“ hoch, HA zeigt erst noch das alte „an“: Sie geht nach Plan wieder an."""
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "on")
    sim.advance(seconds=1.2)
    sim.hand(LAMP, "off")
    sim.advance(seconds=2)
    assert sim.state(LAMP) == "on" and sim.engine.overrides == {}
    sim.advance(seconds=20)
    sim.hand(LAMP, "off")  # später ist derselbe Wechsel wieder eine Handschaltung
    sim.advance(seconds=5)
    assert sim.state(LAMP) == "off" and sim.engine.overrides[KEY].source == "device"


def test_late_report_against_our_own_command_is_not_manual(flat_ctx: PlanContext) -> None:
    """Platzhalter „aus“ → wir schalten ein → die Abfrage von vorher liefert noch einmal „aus“."""
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "off")
    sim.advance(seconds=1)
    assert sim.state(LAMP) == "on"
    sim.hand(LAMP, "off")
    sim.advance(seconds=10)
    assert sim.state(LAMP) == "on" and sim.engine.overrides == {}


@pytest.mark.parametrize(("after", "manual"), [(4.5, False), (5.5, True)])
def test_only_the_first_seconds_after_the_return_are_a_report(
    after: float, manual: bool, flat_ctx: PlanContext
) -> None:
    """Das Fenster ist kurz: Wer das Gerät danach von Hand schaltet, behält recht."""
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "on")
    sim.advance(seconds=after)
    sim.hand(LAMP, "off")
    sim.advance(seconds=10)
    assert (KEY in sim.engine.overrides) is manual
    assert sim.state(LAMP) == ("off" if manual else "on")


# --- Anwesenheit --------------------------------------------------------------------------------


@pytest.mark.parametrize(("kind", "state"), [("tracker", "not_home"), ("motion", "off"), ("helper", "off")])
def test_nobody_home_stays_dark(kind: str, state: str, flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES[kind]), at(14), **{kind: (state, at(12))})
    sim.advance_to(at(18))
    assert sim.state(LAMP) == "off"
    new = restart(restart(sim, **{kind: state}), **{kind: state})  # auch zweimal hintereinander
    new.advance_to(at(21))
    assert new.state(LAMP) == "off" and new.sent == []


def test_time_away_continues_but_the_blind_time_does_not_count_for_motion(flat_ctx: PlanContext) -> None:
    """18:20 letzte Bewegung bzw. gegangen; Neustart 18:25–18:27."""
    for kind, state, off_at in (("tracker", "not_home", at(18, 30)), ("motion", "off", at(19, 52))):
        sim = running(flat_ctx, lamp(SOURCES[kind]), at(18), **{kind: ("home" if kind == "tracker" else "on", at(18))})
        sim.advance_to(at(18, 20))
        sim.execute(sim.engine.source_changed(SOURCES[kind].entity_id, state, sim.now))
        sim.advance_to(at(18, 25))
        new = restart(sim, down=timedelta(minutes=2), **{kind: state})
        new.advance_to(off_at - timedelta(seconds=5))
        assert new.state(LAMP) == "on", kind
        new.advance_to(off_at + timedelta(seconds=10))
        assert new.state(LAMP) == "off", kind


@pytest.mark.parametrize("case", ["absturz", "lange", "bewegung"])
def test_motion_starts_afresh_when_the_past_proves_nothing(case: str, flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["motion"]), at(18), motion=("off", at(12)))
    if case == "bewegung":  # bis kurz vor dem Neustart war jemand da
        sim.advance(minutes=30)
        sim.execute(sim.engine.source_changed("binary_sensor.m", "on", sim.now))
        sim.advance(minutes=30)
    down = timedelta(minutes=16 if case == "lange" else 2)
    new = restart(sim, down=down, clean=case != "absturz", motion="off")
    assert new.state(LAMP) == "on"  # unklar: Der Zeitplan gilt, bis 90 min nichts erkannt wurde
    new.advance(minutes=80)
    assert new.state(LAMP) == "on"
    new.advance(minutes=11)
    assert new.state(LAMP) == "off"


def test_coming_home_during_the_restart_counts(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("not_home", at(12)))
    assert restart(sim, tracker="home").state(LAMP) == "on"


@pytest.mark.parametrize("before", [True, False])
def test_leaving_around_the_restart_ends_manual_on(before: bool, flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.hand(LAMP, "off", user="u1")
    sim.hand(LAMP, "on", user="u1")
    if before:  # gegangen 5 min vor dem Neustart, bis dahin noch unklar
        report(sim, "tracker", "not_home")
        sim.advance(minutes=5)
    new = restart(sim, tracker="not_home")
    new.advance(minutes=2 if before else 8)
    assert new.state(LAMP) == "on"  # wer beim Beenden da war, bekommt die vollen 10 min
    new.advance(minutes=3)
    assert new.state(LAMP) == "off" and new.engine.overrides == {}


def test_wrong_first_value_of_a_helper_does_not_end_manual_on(flat_ctx: PlanContext) -> None:
    """Template „jemand da“ zeigt nach dem Start „aus“, bis seine Quellen geladen sind."""
    sim = running(flat_ctx, lamp(SOURCES["helper"]), at(18), helper=("on", at(12)))
    sim.hand(LAMP, "off", user="u1")
    sim.hand(LAMP, "on", user="u1")
    new = restart(sim, helper="off")
    new.advance(seconds=15)
    report(new, "helper", "on")
    new.advance(seconds=5)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_manual_on_after_the_restart_is_no_departure(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["helper"]), at(18), helper=("on", at(12)))
    new = restart(sim, settle=False, helper="off")
    new.hand(LAMP, "off", user="u1")
    new.hand(LAMP, "on", user="u1")
    new.advance(seconds=70)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def report(sim: Sim, kind: str, state: str) -> None:
    sim.execute(sim.engine.source_changed(SOURCES[kind].entity_id, state, sim.now, sim.now))


def test_new_attributes_do_not_restart_the_count(flat_ctx: PlanContext) -> None:
    """Batteriestand des Melders ändert sich: derselbe Zustand, die Abwesenheit läuft weiter."""
    sim = running(flat_ctx, lamp(SOURCES["motion"]), at(14), motion=("off", at(12)))
    sim.advance_to(at(18))
    new = restart(sim, motion="off")
    report(new, "motion", "off")
    new.advance(minutes=30)
    assert new.state(LAMP) == "off" and new.sent == []


@pytest.mark.parametrize("zone", ["not_home", "Arbeit"])
def test_late_report_keeps_what_was_switched_since(zone: str, flat_ctx: PlanContext) -> None:
    """18:10 gegangen, Neustart 18:15–18:21, 18:21:40 von Hand an, der Tracker meldet sich erst 18:22:05."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.advance_to(at(18, 10))
    report(sim, "tracker", "not_home")
    sim.advance_to(at(18, 15))
    new = restart(sim, down=timedelta(minutes=6), settle=False, tracker="unknown")
    new.advance_to(at(18, 21, 40))
    new.hand(LAMP, "off", user="u1")
    new.hand(LAMP, "on", user="u1")
    new.advance_to(at(18, 22, 5))
    report(new, "tracker", zone)
    new.advance(minutes=30)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_first_report_does_not_tell_when_somebody_left(flat_ctx: PlanContext) -> None:
    """Der Helfer war beim Beenden „an“ und meldet sich verspätet mit „aus“: Seit wann, weiß niemand."""
    sim = running(flat_ctx, lamp(SOURCES["helper"]), at(18), helper=("on", at(12)))
    new = restart(sim, settle=False, helper="unknown")
    new.advance(seconds=10)
    new.hand(LAMP, "off", user="u1")
    new.hand(LAMP, "on", user="u1")
    new.advance(seconds=60)
    report(new, "helper", "off")
    new.advance(minutes=5)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_new_presence_rule_after_the_restart_counts_from_now(flat_ctx: PlanContext) -> None:
    """Wer der neuen Regel nach jetzt da ist und später geht, beendet Hand-an wie sonst auch."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    new = restart(sim, tracker="unknown")
    new.engine.sources["input_boolean.h"] = SourceView("on", new.now)
    new.execute(new.engine.update_group(lamp(SOURCES["helper"]), new.now))
    new.hand(LAMP, "off", user="u1")
    new.hand(LAMP, "on", user="u1")
    new.advance(minutes=5)
    report(new, "helper", "off")
    new.advance(seconds=5)
    assert new.state(LAMP) == "off" and new.engine.overrides == {}


@pytest.mark.parametrize("twice", [False, True])
def test_presence_of_the_old_rule_does_not_end_manual_on(twice: bool, flat_ctx: PlanContext) -> None:
    """Hand-an, Neustart, dann eine andere Regel, deren Quelle zuerst „aus“ meldet: Sie hat nie „da“ gesagt."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.hand(LAMP, "off", user="u1")
    sim.hand(LAMP, "on", user="u1")
    new = restart(sim, tracker="unknown")
    new.engine.sources["input_boolean.h"] = SourceView("unknown", new.now)
    new.execute(new.engine.update_group(lamp(SOURCES["helper"]), new.now))
    if twice:
        new = restart(new, helper="unknown")
    report(new, "helper", "off")
    new.advance(minutes=5)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_presence_from_the_future_does_not_end_manual_on(flat_ctx: PlanContext) -> None:
    """Uhr über den Neustart zurückgestellt: „Da bis 18:20“ sagt über 18:17 nichts aus."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.advance_to(at(18, 20))
    new = restart(sim, down=timedelta(minutes=-5), tracker="not_home")
    new.hand(LAMP, "off", user="u1")
    new.hand(LAMP, "on", user="u1")
    new.advance(minutes=15)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_source_silent_for_hours_starts_afresh(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(14), tracker=("not_home", at(12)))
    sim.advance_to(at(18))
    new = restart(sim, tracker="unavailable")
    new.advance_to(at(20))
    assert restart(new, tracker="not_home").state(LAMP) == "on"  # auch nach noch einem Neustart
    report(new, "tracker", "not_home")
    new.advance(minutes=9)
    assert new.state(LAMP) == "on"
    new.advance(minutes=2)
    assert new.state(LAMP) == "off"


@pytest.mark.parametrize("hand_first", [True, False])
def test_manual_on_during_the_settle_time_stays(hand_first: bool, flat_ctx: PlanContext) -> None:
    """In der Beruhigungszeit geht jemand, davor oder danach wird von Hand eingeschaltet: Handbetrieb bleibt."""
    sim = running(flat_ctx, lamp(SOURCES["helper"]), at(18), helper=("on", at(12)))
    new = restart(sim, settle=False, helper="on")
    for step in ("hand", "gone") if hand_first else ("gone", "hand"):
        new.advance(seconds=10)
        if step == "gone":
            report(new, "helper", "off")
        else:
            new.hand(LAMP, "off", user="u1")
            new.hand(LAMP, "on", user="u1")
    new.advance(seconds=60)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


def test_manual_on_between_two_restarts_stays(flat_ctx: PlanContext) -> None:
    """18:10 gegangen, 18:21 Start ohne Trackermeldung, von Hand an, noch ein Neustart, dann erst „weg“."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.advance_to(at(18, 10))
    report(sim, "tracker", "not_home")
    sim.advance_to(at(18, 15))
    first = restart(sim, down=timedelta(minutes=6), settle=False, tracker="unknown")
    first.advance(seconds=30)
    first.hand(LAMP, "off", user="u1")
    first.hand(LAMP, "on", user="u1")
    first.advance(seconds=5)
    new = restart(first, tracker="not_home")
    new.advance(minutes=15)
    assert new.state(LAMP) == "on" and KEY in new.engine.overrides


@pytest.mark.parametrize(("kind", "state"), [("tracker", "Arbeit"), ("motion", "off")])
def test_second_restart_before_the_source_reports(kind: str, state: str, flat_ctx: PlanContext) -> None:
    before = "not_home" if kind == "tracker" else state
    sim = running(flat_ctx, lamp(SOURCES[kind]), at(14), **{kind: (before, at(12))})
    sim.advance_to(at(18))
    first = restart(sim, settle=False, **{kind: "unknown"})
    new = restart(first, **{kind: state})
    new.advance(minutes=30)
    assert new.state(LAMP) == "off" and new.sent == []


def test_blind_time_adds_up_over_two_restarts(flat_ctx: PlanContext) -> None:
    """Zweimal 10 min ohne Meldung des Melders sind zusammen zu lang."""
    sim = running(flat_ctx, lamp(SOURCES["motion"]), at(14), motion=("off", at(12)))
    sim.advance_to(at(18))
    first = restart(sim, down=timedelta(minutes=10), settle=False, motion="unknown")
    assert restart(first, down=timedelta(minutes=10), motion="off").state(LAMP) == "on"


def test_unobserved_hours_are_not_handed_on(flat_ctx: PlanContext) -> None:
    """Start 18:00 nach Absturz: Der Melder zählt ab 18:00, auch noch nach einem weiteren Neustart."""
    sim = running(flat_ctx, lamp(SOURCES["motion"]), at(18), motion=("off", at(12)))
    sim.advance(minutes=10)
    new = restart(sim, down=timedelta(minutes=2), motion="off")
    new.advance_to(at(19, 31))
    assert new.state(LAMP) == "on"
    new.advance_to(at(19, 33))
    assert new.state(LAMP) == "off"


def test_forgotten_source_starts_afresh(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(14), tracker=("not_home", at(12)))
    sim.advance_to(at(18))
    new = restart(sim, tracker="unknown")
    new.engine.forget_source("person.a")
    new.engine.sources["person.a"] = SourceView("home", new.now)
    new.advance(minutes=5)
    left = new.now
    report(new, "tracker", "not_home")
    assert new.engine.sources["person.a"].last_changed == left


def test_renamed_source_keeps_its_past(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(14), tracker=("not_home", at(12)))
    new = restart(sim, tracker="unknown")
    new.engine.rename_source("person.a", "person.b")
    new.engine.source_changed("person.b", "not_home", new.now, new.now)
    assert new.engine.sources["person.b"].last_changed == at(12)


# --- Grenzen der Berichtigung -------------------------------------------------------------------


def test_unstable_device_is_not_switched_on_forever(flat_ctx: PlanContext) -> None:
    """Fällt ein Gerät bei jedem Einschalten aus und kommt „aus“ zurück, bleibt es nach einem Versuch aus."""
    sim = running(flat_ctx, lamp(), at(18))
    sent = len(sim.sent)
    for _ in range(6):
        sim.set_unavailable(LAMP)
        sim.advance(seconds=2)
        sim.set_available(LAMP, "on")
        sim.advance(seconds=1)
        sim.hand(LAMP, "off")
        sim.advance(seconds=5)
    assert [on for _, _, on, _ in sim.sent[sent:]].count(True) == 1


def test_correction_during_debounce_counts_from_its_own_time(flat_ctx: PlanContext) -> None:
    """Gegenmeldung 4 s nach der Rückkehr, die Entprellung endet erst nach dem Fenster."""
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "off")
    sim.advance(seconds=4)
    sim.hand(LAMP, "off")
    sim.advance(seconds=10)
    assert sim.engine.overrides == {} and sim.state(LAMP) == "on"


def test_return_moves_along_when_renamed(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "on")
    sim.engine.rename_device(LAMP, "light.neu")
    assert sim.engine._is_report("light.neu", sim.now + timedelta(seconds=2))


def test_clock_set_back_does_not_extend_the_window(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(18))
    sim.set_unavailable(LAMP)
    sim.advance(minutes=3)
    sim.set_available(LAMP, "on")
    assert not sim.engine._is_report(LAMP, sim.now - timedelta(minutes=30))
    assert sim.engine._is_report(LAMP, sim.now + timedelta(seconds=1))


# --- Speicherformat -----------------------------------------------------------------------------


def test_stop_state_is_only_written_when_stopping(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("not_home", at(12)))
    assert "last_stop" not in runtime_to_json(sim.engine.runtime_state())
    raw = runtime_to_json(sim.engine.runtime_state(sim.now))
    assert raw["last_stop"]["present"] == []  # niemand da
    state = runtime_from_json(raw, True)
    assert state.stopped == sim.engine.runtime_state(sim.now).stopped
    report(sim, "tracker", "home")
    raw = runtime_to_json(sim.engine.runtime_state(sim.now))
    assert raw["last_stop"]["present"] == [{"group": "g", "member": "m", "until": sim.now.isoformat()}]
    engine = Engine(flat_ctx, runtime=runtime_from_json(raw, True))
    engine.groups["g"] = replace(lamp(), members=())  # Gerät inzwischen entfernt
    engine.start(sim.now)
    assert engine._was_present == {}


def test_memory_of_returned_devices_is_bounded(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(), at(18))
    for n in range(50):
        sim.engine._remember(sim.engine._returned, f"light.{n}", sim.now + timedelta(minutes=n))
    assert len(sim.engine._returned) <= 5


@pytest.mark.parametrize("state", [None, "unavailable"])
def test_source_without_data_is_not_handed_on(state: str | None, flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("home", at(12)))
    sim.engine.sources["person.a"] = SourceView(state, sim.now)
    raw = runtime_to_json(sim.engine.runtime_state(sim.now))
    assert raw["last_stop"]["sources"] == {} and runtime_from_json(raw, True).stopped is not None


@pytest.mark.parametrize(
    "change",
    [
        {"since": "2026-12-10T12:00:00"},  # ohne Zeitzone
        {"seen": "2026-12-10T18:00:00"},
        {"since": "2026-12-10T23:00:00+00:00"},  # nach dem Beenden
        {"since": "gestern"},
        {"since": None},
        {"state": None},
        None,
    ],
)
def test_unusable_stop_state_is_dropped(change: dict[str, object] | None, flat_ctx: PlanContext) -> None:
    """Beschädigte Angaben dürfen weder den Start verhindern noch die Anwesenheit verfälschen."""
    sim = running(flat_ctx, lamp(SOURCES["tracker"]), at(18), tracker=("not_home", at(12)))
    raw = runtime_to_json(sim.engine.runtime_state(sim.now))
    if change is None:
        raw["last_stop"] = "kaputt"
    else:
        raw["last_stop"]["sources"]["person.a"].update(change)
    assert runtime_from_json(raw, True).stopped is None


def test_stop_state_from_the_future_is_ignored(flat_ctx: PlanContext) -> None:
    sim = running(flat_ctx, lamp(SOURCES["motion"]), at(14), motion=("off", at(12)))
    sim.advance_to(at(18))
    assert restart(sim, down=timedelta(minutes=-5), motion="off").state(LAMP) == "on"
