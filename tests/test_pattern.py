"""Schaltmuster, reproduzierbarer Zufall, Staffel (Spezifikation 4.4, 5.6)."""

from __future__ import annotations

from datetime import date, timedelta

from custom_components.decor_scheduler.model import (
    Group,
    Interval,
    Member,
    Order,
    Pattern,
    StepPattern,
    Subgroup,
)
from custom_components.decor_scheduler.planner import PlanContext, next_edge, plan_edges
from tests.conftest import TZ, L, ctx_of, dhm, flat_sun, ft, hm, members, win

DAY0 = L(2026, 12, 10)
DAY1 = L(2026, 12, 11)


def make(n: int, pattern: Pattern, windows=None, **kwargs):  # type: ignore[no-untyped-def]
    windows = (win("abend", ft(17), ft(22)),) if windows is None else windows
    ids = tuple(f"switch.z{i:02d}" for i in range(n))
    return Group("g1", windows=windows, members=members(*ids), pattern=pattern, **kwargs)


def edges_of(group: Group, ctx: PlanContext, first=DAY0, last=DAY1, target=None):  # type: ignore[no-untyped-def]
    found = plan_edges(group, first, last, ctx)
    return [e for e in found if target is None or e.target is target]


def test_simultaneous_all_at_window_edge(flat_ctx: PlanContext) -> None:
    edges = edges_of(make(4, Pattern()), flat_ctx)
    assert [(hm(e.time), e.target) for e in edges] == [("17:00", True)] * 4 + [("22:00", False)] * 4
    assert [e.member_id for e in edges if e.target] == ["m0", "m1", "m2", "m3"]  # Gruppenreihenfolge
    assert {e.step for e in edges if e.target} == {0, 1, 2, 3}


def test_sequential_fixed_interval_on_and_off_like_on(flat_ctx: PlanContext) -> None:
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(5)))
    edges = edges_of(make(4, pattern), flat_ctx)
    on = [(e.member_id, hm(e.time), e.time.second) for e in edges if e.target]
    assert [m for m, _, _ in on] == ["m0", "m1", "m2", "m3"]
    assert [e.time for e in edges if e.target] == [L(2026, 12, 10, 17, 0, s) for s in (0, 5, 10, 15)]
    # Aus „wie Ein“: gleiche Art, Abstand gleich, gleiche Reihenfolge (nicht umgekehrt)
    off = [e for e in edges if not e.target]
    assert [e.member_id for e in off] == ["m0", "m1", "m2", "m3"]
    assert off[1].time - off[0].time == timedelta(seconds=5)


def test_off_pattern_can_differ_and_reverse(flat_ctx: PlanContext) -> None:
    pattern = Pattern(
        on=StepPattern(Order.SIMULTANEOUS),
        off=StepPattern(Order.SEQUENTIAL, Interval.fixed(30)),
        reverse_off=True,
    )
    edges = edges_of(make(3, pattern), flat_ctx)
    assert len({e.time for e in edges if e.target}) == 1
    off = [e for e in edges if not e.target]
    assert [e.member_id for e in off] == ["m2", "m1", "m0"]
    assert [e.time for e in off] == [L(2026, 12, 10, 22, 0, 0), L(2026, 12, 10, 22, 0, 30), L(2026, 12, 10, 22, 1, 0)]


def test_random_order_is_permutation_reproducible_and_changes_daily(flat_ctx: PlanContext) -> None:
    pattern = Pattern(on=StepPattern(Order.RANDOM, Interval.fixed(10)))
    group = make(8, pattern)
    orders = []
    for day in range(10):
        first = DAY0 + timedelta(days=day)
        on = edges_of(group, flat_ctx, first, first + timedelta(days=1), True)
        ids = [e.member_id for e in on]
        assert sorted(ids) == sorted(m.id for m in group.members)
        again = edges_of(make(8, pattern), flat_ctx, first, first + timedelta(days=1), True)  # „Neustart“: neue Objekte
        assert [e.member_id for e in again] == ids
        assert [e.time for e in again] == [e.time for e in on]
        orders.append(tuple(ids))
    assert len(set(orders)) > 5


def test_random_order_differs_per_salt_and_between_on_and_off() -> None:
    pattern = Pattern(on=StepPattern(Order.RANDOM, Interval.fixed(1)))
    group = make(10, pattern)
    seen_on = {
        tuple(e.member_id for e in edges_of(group, ctx_of(flat_sun(), salt), DAY0, DAY1, True)) for salt in "abcdef"
    }
    assert len(seen_on) > 3
    ctx = ctx_of(flat_sun(), "salz")
    on = [e.member_id for e in edges_of(group, ctx, DAY0, DAY1, True)]
    off = [e.member_id for e in edges_of(group, ctx, DAY0, DAY1, False)]
    assert sorted(on) == sorted(off) and on != off


def test_random_interval_between_min_and_max(flat_ctx: PlanContext) -> None:
    """C7: Abstand 1–3 min, zufällige Reihenfolge, 12 Geräte."""
    pattern = Pattern(on=StepPattern(Order.RANDOM, Interval.between(60, 180)))
    on = edges_of(make(12, pattern), flat_ctx, DAY0, DAY1, True)
    gaps = [(b.time - a.time).total_seconds() for a, b in zip(on, on[1:], strict=False)]
    assert len(gaps) == 11 and all(60 <= g <= 180 for g in gaps)
    assert len(set(gaps)) > 3


def test_on_steps_after_window_end_are_dropped(flat_ctx: PlanContext) -> None:
    """C8: Einschaltsequenz länger als das Fenster – Schritte ab Fensterende entfallen."""
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(300)))
    group = make(5, pattern, windows=(win("frueh", ft(5), ft(5, 16)),))
    on = edges_of(group, flat_ctx, L(2026, 12, 10, 4), L(2026, 12, 10, 6), True)
    assert [hm(e.time) for e in on] == ["05:00", "05:05", "05:10", "05:15"]  # 05:20 läge nach 05:16
    assert [e.member_id for e in on] == ["m0", "m1", "m2", "m3"]
    off = edges_of(group, flat_ctx, L(2026, 12, 10, 4), L(2026, 12, 10, 6), False)
    assert len(off) == 5  # ausgeschaltet werden alle


def test_off_steps_dropped_when_next_window_starts_first(flat_ctx: PlanContext) -> None:
    pattern = Pattern(off=StepPattern(Order.SEQUENTIAL, Interval.fixed(60)))
    windows = (win("a", ft(10), ft(11)), win("b", ft(11, 2), ft(12)))
    off = [
        e
        for e in edges_of(make(5, pattern, windows), flat_ctx, L(2026, 12, 10, 10), L(2026, 12, 10, 12))
        if not e.target and hm(e.time) < "11:30"
    ]
    assert [hm(e.time) for e in off] == ["11:00", "11:01"]  # 11:02 ist schon der nächste Beginn


def test_jittered_window_edges_shift_the_staggered_sequence(flat_ctx: PlanContext) -> None:
    """C7: Zufallsversatz verschiebt die Fensterkante; die Staffel folgt der verschobenen Kante."""
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(60), jitter_min=10))
    group = make(3, pattern)
    shifts = set()
    for day in range(5):
        first = DAY0 + timedelta(days=day)
        on = edges_of(group, flat_ctx, first, first + timedelta(days=1), True)
        shift = (on[0].time - L(2026, 12, 10 + day, 17)).total_seconds()
        assert abs(shift) <= 600
        shifts.add(shift)
        assert [(b.time - a.time).total_seconds() for a, b in zip(on, on[1:], strict=False)] == [60, 60]
    assert len(shifts) > 1


def test_subgroup_events_use_group_order_restricted_to_affected_members(flat_ctx: PlanContext) -> None:
    """G3/G7: früh aus je Untergruppe, gleiche Reihenfolge und Abstand wie die Gruppe, nur betroffene Geräte."""
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(10)))
    group = Group(
        "g1",
        windows=(win("abend", ft(17), ft(22)),),
        pattern=pattern,
        subgroups=(Subgroup("s1", early_end={"abend": ft(21)}),),
        members=(
            Member("a", "switch.a", order=0),
            Member("b", "switch.b", subgroup_id="s1", order=1),
            Member("c", "switch.c", order=2),
            Member("d", "switch.d", subgroup_id="s1", order=3),
        ),
    )
    edges = edges_of(group, flat_ctx)
    on = [e for e in edges if e.target]
    assert [(e.member_id, hm(e.time), e.time.second) for e in on] == [
        ("a", "17:00", 0),
        ("b", "17:00", 10),
        ("c", "17:00", 20),
        ("d", "17:00", 30),
    ]
    early = [e for e in edges if not e.target and hm(e.time) == "21:00"]
    assert [(e.member_id, e.time.second, e.step, e.name) for e in early] == [
        ("b", 0, 0, "off~s1"),
        ("d", 10, 1, "off~s1"),
    ]
    end = [e for e in edges if not e.target and hm(e.time) == "22:00"]
    assert [e.member_id for e in end] == ["a", "c"]  # b/d sind schon aus: keine Befehle ohne Schaltpunkt
    assert [e.name for e in end] == ["off", "off"]


def test_main_and_subgroup_with_same_boundary_form_one_sequence(flat_ctx: PlanContext) -> None:
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval.fixed(10)))
    group = Group(
        "g1",
        windows=(win("abend", ft(17), ft(22)),),
        pattern=pattern,
        subgroups=(Subgroup("s1"),),
        members=(
            Member("a", "switch.a", order=0),
            Member("b", "switch.b", subgroup_id="s1", order=1),
            Member("c", "switch.c", order=2),
        ),
    )
    on = [e for e in edges_of(group, flat_ctx) if e.target]
    assert [(e.member_id, e.time.second) for e in on] == [("a", 0), ("b", 10), ("c", 20)]


def test_off_before_on_in_same_second(flat_ctx: PlanContext) -> None:
    """Fallen zwei Ereignisse auf dieselbe Sekunde, kommt Aus vor An (5.3)."""
    group = Group(
        "g1",
        windows=(win("abend", ft(17), ft(22)),),
        subgroups=(Subgroup("s1", early_end={"abend": ft(19)}), Subgroup("s2")),
        members=(
            Member("a", "switch.a", subgroup_id="s1", order=0),
            Member("b", "switch.b", subgroup_id="s2", order=1),
        ),
    )
    edges = edges_of(group, flat_ctx)
    assert [e.time for e in edges] == sorted(e.time for e in edges)
    # künstlich dieselbe Sekunde: Fenster x endet 12:00, Fenster y beginnt 12:00 für ein anderes Gerät
    pair = Group(
        "g2",
        windows=(win("x", ft(10), ft(12)), win("y", ft(12), ft(14))),
        subgroups=(
            Subgroup("s1", excluded_windows=frozenset({"y"})),
            Subgroup("s2", excluded_windows=frozenset({"x"})),
        ),
        members=(
            Member("p", "switch.p", subgroup_id="s1", order=0),
            Member("q", "switch.q", subgroup_id="s2", order=1),
        ),
    )
    at_noon = [(e.member_id, e.target) for e in edges_of(pair, flat_ctx) if hm(e.time) == "12:00"]
    assert at_noon == [("p", False), ("q", True)]


def test_touching_windows_have_no_off_on_pair(flat_ctx: PlanContext) -> None:
    two = Group("g2", windows=(win("a", ft(10), ft(12)), win("b", ft(12), ft(14))), members=(Member("x", "switch.x"),))
    assert [(hm(e.time), e.target) for e in edges_of(two, flat_ctx)] == [("10:00", True), ("14:00", False)]


def test_edges_only_inside_requested_range(flat_ctx: PlanContext) -> None:
    group = make(2, Pattern())
    edges = plan_edges(group, L(2026, 12, 10, 17, 0, 1), L(2026, 12, 10, 22, 0), flat_ctx)
    assert edges == []  # Beginn (17:00:00) liegt davor, Ende (22:00:00) ist ausgeschlossen
    edges = plan_edges(group, L(2026, 12, 10, 17), L(2026, 12, 10, 22, 0, 1), flat_ctx)
    assert len(edges) == 4


def test_next_edge(flat_ctx: PlanContext) -> None:
    group = make(2, Pattern())
    edge = next_edge(group, L(2026, 12, 10, 12), flat_ctx)
    assert edge is not None and dhm(edge.time) == "10.12. 17:00" and edge.target
    edge = next_edge(group, L(2026, 12, 10, 17), flat_ctx)  # strikt danach
    assert edge is not None and dhm(edge.time) == "10.12. 22:00" and not edge.target
    assert next_edge(Group("leer"), L(2026, 12, 10), flat_ctx) is None


def test_group_without_members_or_windows_has_no_edges(flat_ctx: PlanContext) -> None:
    assert plan_edges(Group("g", windows=(win("w", ft(1), ft(2)),)), DAY0, DAY1, flat_ctx) == []
    assert plan_edges(make(2, Pattern(), windows=()), DAY0, DAY1, flat_ctx) == []


def test_dst_day_edges(flat_ctx: PlanContext) -> None:
    """C3/C4: Fenster über Nacht an Umstellungstagen; Abstände laufen in echter Zeit."""
    pattern = Pattern(off=StepPattern(Order.SEQUENTIAL, Interval.fixed(3600)))
    group = make(2, pattern, windows=(win("nacht", ft(22), ft(6), next_day=True),))
    edges = plan_edges(group, L(2026, 3, 28, 12), L(2026, 3, 29, 12), flat_ctx)
    on = [e for e in edges if e.target]
    off = [e for e in edges if not e.target]
    assert hm(on[0].time) == "22:00"
    assert (off[0].time - on[0].time).total_seconds() == 7 * 3600
    assert (off[1].time - off[0].time).total_seconds() == 3600
    assert off[1].time.astimezone(TZ).hour == 7  # 06:00 CEST + 1 h
    assert date(2026, 3, 29) == off[0].time.astimezone(TZ).date()
