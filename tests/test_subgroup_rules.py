"""Eigene Regeln einer Untergruppe ruhen lassen (``rules_enabled=False``): Die Geräte laufen wie die Hauptgruppe."""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta

import pytest

from custom_components.decor_scheduler.configdoc import doc_to_group, group_to_doc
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
from custom_components.decor_scheduler.planner import (
    MemberInputs,
    PlanContext,
    control_state,
    decide,
    override_until,
    plan_edges,
    validate_group,
)
from custom_components.decor_scheduler.presence import PresenceStatus
from custom_components.decor_scheduler.serialize import GroupMeta, group_from_json, group_to_json
from tests.conftest import L, astral_sun_fn, ctx_of, ft, win
from tests.sim import make_sim
from tests.test_consistency import random_group

PERSON = Source("person.alex", SourceKind.TRACKER)
OWN = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (PERSON,))


def ruled(**kwargs: object) -> Subgroup:
    base = Subgroup("s1", "Balkon", early_end={"abend": ft(20)}, presence_mode="own", presence=OWN)
    return replace(base, **kwargs)  # type: ignore[arg-type]


def group(sub: Subgroup) -> Group:
    return Group(
        "g",
        "Garten",
        windows=(win("abend", ft(17), ft(22)),),
        subgroups=(sub,),
        members=(Member("main", "switch.main"), Member("sub", "switch.sub", subgroup_id="s1", order=1)),
    )


@pytest.mark.parametrize("seed", range(40))
def test_ignored_rules_equal_the_main_part(seed: int) -> None:
    """Zufallsgruppen: Kanten, Prüfkette und Handbetrieb wie ohne Untergruppen."""
    ctx = ctx_of(astral_sun_fn(), salt=f"salz{seed}")
    full = random_group(seed)
    subs = tuple(replace(s, presence_mode="own", presence=OWN, rules_enabled=False) for s in full.subgroups)
    ignored = replace(full, subgroups=subs)
    plain = replace(full, subgroups=(), members=tuple(replace(m, subgroup_id=None) for m in full.members))
    first = L(2026, 3, 25) + timedelta(days=seed * 6)
    last = first + timedelta(days=5)

    def edges(g: Group) -> list[tuple[object, ...]]:
        return [(e.time, e.member_id, e.target, e.window_id, e.name, e.step) for e in plan_edges(g, first, last, ctx)]

    assert edges(ignored) == edges(plain)
    moment = first
    while moment < last:
        for m in full.members:
            inputs = MemberInputs(presence=PresenceStatus.ABSENT)
            assert decide(ignored, m.id, moment, ctx, inputs) == decide(plain, m.id, moment, ctx, inputs)
        moment += timedelta(minutes=97)
    for m in full.members:
        assert override_until(ignored, m.id, True, first, ctx) == override_until(plain, m.id, True, first, ctx)


def test_rules_and_automation_are_independent(flat_ctx: PlanContext) -> None:
    now = L(2026, 12, 10, 21)
    away = MemberInputs(presence=PresenceStatus.ABSENT)
    assert decide(group(ruled()), "sub", now, flat_ctx, away).code == "early_end"
    assert decide(group(ruled(rules_enabled=False)), "sub", now, flat_ctx, away).code == "on_schedule"
    off = group(ruled(rules_enabled=False, automation_enabled=False))
    assert control_state(off, "s1", now, flat_ctx).reason == "subgroup_paused"
    assert decide(off, "sub", now, flat_ctx, away).target is None
    assert decide(off, "main", now, flat_ctx, away).code == "on_schedule"


def test_stored_only_when_ignored_and_kept_by_every_format() -> None:
    normal, ignored = group(ruled()), group(ruled(rules_enabled=False))
    for g, expected in ((normal, None), (ignored, False)):
        raw = group_to_json(g, GroupMeta(), archived=False)
        doc = group_to_doc(g)
        assert raw["subgroups"][0].get("rules_enabled") is expected
        assert doc["subgroups"][0].get("rules_enabled") is expected
        assert group_from_json(raw)[0] == g and doc_to_group(doc, g) == g
    # Die Regeln selbst bleiben erhalten und gelten nach dem Einschalten unverändert
    doc = group_to_doc(ignored)
    doc["subgroups"][0]["rules_enabled"] = True
    assert doc_to_group(doc, ignored) == normal


def test_saving_the_switch_reconciles_right_away(flat_ctx: PlanContext) -> None:
    sim = make_sim(flat_ctx, L(2026, 12, 10, 16))
    sim.add_group(group(ruled(presence_mode="inherit", presence=None)))
    sim.boot()
    sim.advance_to(L(2026, 12, 10, 21))
    assert (sim.state("switch.main"), sim.state("switch.sub")) == ("on", "off")  # Untergruppe endet um 20 Uhr

    current = sim.engine.groups["g"]
    ignored = replace(current, subgroups=(replace(current.subgroups[0], rules_enabled=False),))
    assert [(c.member_id, c.target) for c in sim.engine.preview_update(ignored, sim.now)] == [("sub", True)]
    sim.execute(sim.engine.update_group(ignored, sim.now))
    sim.advance(minutes=1)
    assert sim.state("switch.sub") == "on"
    sim.execute(sim.engine.update_group(current, sim.now))
    sim.advance(minutes=1)
    assert sim.state("switch.sub") == "off"
    sim.execute(sim.engine.update_group(ignored, sim.now))
    sim.advance_to(L(2026, 12, 10, 22, 1))
    assert (sim.state("switch.main"), sim.state("switch.sub")) == ("off", "off")  # beide zum Gruppenende


def test_early_off_steps_run_through_ignored_subgroups(flat_ctx: PlanContext) -> None:
    """„Früher aus, wenn jemand da ist“ staffelt über alle Geräte mit denselben Regeln, nicht je Untergruppe neu."""
    early = PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(20), (PERSON,))
    base = replace(
        group(ruled(rules_enabled=False)),
        presence=early,
        pattern=Pattern(StepPattern(Order.SEQUENTIAL, Interval.fixed(60))),
    )
    off_at = {}
    for g in (base, replace(base, subgroups=(), members=tuple(replace(m, subgroup_id=None) for m in base.members))):
        sim = make_sim(flat_ctx, L(2026, 12, 10, 16))
        sim.add_group(g)
        sim.engine.source_changed("person.alex", "home", sim.now)
        sim.boot()
        sim.advance_to(L(2026, 12, 10, 21))
        off_at[len(g.subgroups)] = {
            e: [t for t, on in sim.sent_for(e) if not on] for e in ("switch.main", "switch.sub")
        }
    assert off_at[1] == off_at[0]
    assert off_at[1]["switch.sub"][0] - off_at[1]["switch.main"][0] == timedelta(seconds=60)


def test_ignored_rules_neither_block_saving_nor_wake_the_engine(flat_ctx: PlanContext) -> None:
    late = ruled(early_end={"abend": ft(23)}, presence=replace(OWN, sources=()))
    codes = {i.code for i in validate_group(group(late), flat_ctx)}
    assert codes == {"presence_without_source"}  # beim Anwenden der Regeln wie bisher geprüft
    assert validate_group(group(replace(late, rules_enabled=False)), flat_ctx) == []
    broken = ruled(rules_enabled=False, excluded_windows=frozenset({"weg"}))
    assert [i.code for i in validate_group(group(broken), flat_ctx)] == ["unknown_window:weg"]  # Verweise immer

    for enabled, expected in ((True, L(2026, 12, 10, 16, 11)), (False, L(2026, 12, 10, 17))):
        sim = make_sim(flat_ctx, L(2026, 12, 10, 15, 58))
        sim.add_group(group(ruled(rules_enabled=enabled)))
        sim.boot()
        sim.advance_to(L(2026, 12, 10, 16, 1))
        sim.execute(sim.engine.source_changed("person.alex", "not_home", sim.now))
        assert sim.engine.next_wakeup(sim.now) == expected


@pytest.mark.parametrize("own", [ruled().presence, None], ids=["eigene", "keine"])
def test_presence_starts_afresh_when_another_rule_applies(own: PresenceConfig | None, flat_ctx: PlanContext) -> None:
    """Umschalten ist kein Kommen oder Gehen: Handbetrieb bleibt, der nächste echte Wechsel wird nicht verpasst."""
    bob = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (Source("person.bob", SourceKind.HELPER),))
    sub = ruled(early_end={}, presence_mode="own" if own else "none", presence=own)
    start = replace(group(sub), presence=bob)
    ignored = replace(start, subgroups=(replace(sub, rules_enabled=False),))

    # Gruppe: Bob weg, Untergruppe: Alex da. Das von Hand eingeschaltete Gerät bleibt nach dem Umschalten an.
    sim = make_sim(flat_ctx, L(2026, 12, 10, 18))
    sim.add_group(start)
    sim.engine.source_changed("person.alex", "home", sim.now)
    sim.engine.source_changed("person.bob", "off", sim.now)
    sim.boot()
    sim.hand("switch.sub", "off", user="u1")
    sim.hand("switch.sub", "on", user="u1")
    sim.execute(sim.engine.update_group(ignored, sim.now))
    sim.advance(minutes=11)
    assert sim.state("switch.sub") == "on" and ("g", "sub") in sim.engine.overrides

    # Gruppe: Bob da, Untergruppe: Alex weg. Geht Bob direkt nach dem Umschalten, gehen beide aus.
    sim = make_sim(flat_ctx, L(2026, 12, 10, 18))
    sim.add_group(start)
    sim.engine.source_changed("person.alex", "not_home", sim.now - timedelta(hours=1))
    sim.engine.source_changed("person.bob", "on", sim.now)
    sim.boot()
    sim.execute(sim.engine.update_group(ignored, sim.now))
    sim.advance(seconds=2)
    assert (sim.state("switch.main"), sim.state("switch.sub")) == ("on", "on")
    sim.execute(sim.engine.source_changed("person.bob", "off", sim.now))
    sim.advance(seconds=2)
    assert (sim.state("switch.main"), sim.state("switch.sub")) == ("off", "off")


def test_only_active_presence_counts() -> None:
    off = PresenceConfig(PresenceMode.NONE, None, (PERSON,))
    assert group(ruled()).active_presence() == [OWN]
    assert group(ruled(rules_enabled=False)).active_presence() == []
    assert group(ruled(presence_mode="inherit")).active_presence() == []
    assert replace(group(ruled(presence=off)), presence=off).active_presence() == []


@pytest.mark.parametrize("way", ["archiv", "tausch", "neu"])
def test_first_leaving_after_a_device_comes_in_is_not_missed(way: str, flat_ctx: PlanContext) -> None:
    """Wiederherstellen, Gerätetausch und neue Gruppe: Der erste Wechsel danach zählt."""
    bob = PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (Source("person.bob", SourceKind.HELPER),))
    base = replace(group(ruled(rules_enabled=False)), presence=bob)
    sim = make_sim(flat_ctx, L(2026, 12, 10, 18))
    sim.engine.source_changed("person.bob", "on", sim.now)
    sim.add_group(replace(base, id="andere") if way == "neu" else base)
    sim.add_device("switch.ersatz")
    sim.boot()
    device = "switch.sub"
    if way == "archiv":
        sim.execute(sim.engine.archive_group("g", sim.now)[0])
        sim.execute(sim.engine.restore_group("g", sim.now))
    elif way == "tausch":
        device = "switch.ersatz"
        current = sim.engine.groups["g"]
        members = tuple(replace(m, entity_id=device) if m.id == "sub" else m for m in current.members)
        sim.execute(sim.engine.update_group(replace(current, members=members), sim.now))
    else:
        sim.engine.release("andere", sim.now)
        sim.execute(sim.engine.update_group(base, sim.now))
    sim.advance(seconds=4)
    assert (sim.state("switch.main"), sim.state(device)) == ("on", "on")
    sim.execute(sim.engine.source_changed("person.bob", "off", sim.now))
    sim.advance(seconds=4)
    assert (sim.state("switch.main"), sim.state(device)) == ("off", "off")


@pytest.mark.parametrize("change", ["wartezeit", "zweite_quelle"])
def test_saving_while_somebody_is_leaving_keeps_the_departure(change: str, flat_ctx: PlanContext) -> None:
    """Gespeichert, solange noch unklar ist, ob jemand weg ist: Der Beginn der Abwesenheit beendet Hand-an trotzdem."""
    base = replace(group(ruled(rules_enabled=False)), presence=OWN)
    sources = (
        (replace(PERSON, absent_after_min=12),) if change == "wartezeit" else (PERSON, Source("person.b", PERSON.kind))
    )
    sim = make_sim(flat_ctx, L(2026, 12, 10, 18))
    sim.add_group(base)
    sim.engine.source_changed("person.alex", "home", sim.now)
    sim.engine.source_changed("person.b", "not_home", sim.now - timedelta(hours=2))
    sim.boot()
    sim.hand("switch.main", "off", user="u1")
    sim.hand("switch.main", "on", user="u1")
    sim.advance_to(L(2026, 12, 10, 18, 9))
    sim.execute(sim.engine.source_changed("person.alex", "not_home", sim.now))
    sim.advance_to(L(2026, 12, 10, 18, 14))
    current = sim.engine.groups["g"]
    sim.execute(sim.engine.update_group(replace(current, presence=replace(OWN, sources=sources)), sim.now))
    sim.advance_to(L(2026, 12, 10, 18, 40))
    assert (sim.state("switch.main"), sim.state("switch.sub")) == ("off", "off")
