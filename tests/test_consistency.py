"""Wechselwirkungs-Raster (Review) und Konsistenz zwischen Prüfkette und Kanten.

Das Raster prüft an jeder Kante (Beginn, E, frühes Ende, Ende) „1 s davor / genau / 1 s danach“
gegen ein unabhängig geschriebenes Orakel. Der Fuzz-Test erzeugt zufällige Konfigurationen und
verlangt, dass der Zustand aus den geplanten Kanten und die Prüfkette dasselbe sagen.
"""

from __future__ import annotations

import random
from datetime import date, time, timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import (
    EdgeSpec,
    FixedTime,
    Group,
    Member,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
    Subgroup,
    SunTime,
    Window,
)
from custom_components.decor_scheduler.planner import MemberInputs, PlanContext, decide, plan_edges
from custom_components.decor_scheduler.presence import PresenceStatus
from tests.conftest import L, astral_sun_fn, ctx_of, flat_sun, ft, win

P, A, U = PresenceStatus.PRESENT, PresenceStatus.ABSENT, PresenceStatus.UNKNOWN
PERSON = Source("person.alex", SourceKind.TRACKER)


def raster_group() -> Group:
    return Group(
        "g",
        windows=(win("abend", ft(17), ft(22)),),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(20), (PERSON,)),
        subgroups=(Subgroup("s1", early_end={"abend": ft(21)}),),
        members=(Member("main", "switch.main"), Member("sub", "switch.sub", subgroup_id="s1")),
    )


def oracle(member: str, minute_of_day_seconds: int, presence: PresenceStatus) -> bool:
    """Unabhängige Beschreibung des Soll-Zustands für raster_group (Sekunden seit 00:00)."""
    t = minute_of_day_seconds
    start, e, early, end = 17 * 3600, 20 * 3600, 21 * 3600, 22 * 3600
    group_end = early if member == "sub" else end
    if not (start <= t < group_end):
        return False
    return not (t >= e and presence is P)


@pytest.mark.parametrize("presence", [P, A, U], ids=["da", "weg", "unklar"])
@pytest.mark.parametrize("member", ["main", "sub"])
@pytest.mark.parametrize(
    "edge_seconds", [17 * 3600, 20 * 3600, 21 * 3600, 22 * 3600], ids=["beginn", "E", "frueh_aus", "ende"]
)
@pytest.mark.parametrize("delta", [-1, 0, 1], ids=["davor", "genau", "danach"])
def test_edge_raster(
    member: str, edge_seconds: int, delta: int, presence: PresenceStatus, flat_ctx: PlanContext
) -> None:
    seconds = edge_seconds + delta
    now = L(2026, 12, 10) + timedelta(seconds=seconds)
    got = decide(raster_group(), member, now, flat_ctx, MemberInputs(presence=presence))
    assert bool(got.target) is oracle(member, seconds, presence), (got, seconds)


def test_presence_change_at_every_edge_never_extends_window(flat_ctx: PlanContext) -> None:
    for seconds in (17 * 3600 - 1, 22 * 3600, 22 * 3600 + 1, 23 * 3600):
        for status in (P, A, U):
            now = L(2026, 12, 10) + timedelta(seconds=seconds)
            assert decide(raster_group(), "main", now, flat_ctx, MemberInputs(presence=status)).target is False


# --- Fuzz: Kanten gegen Prüfkette ----------------------------------------------


def random_edge_spec(rng: random.Random, kind: str) -> EdgeSpec:
    if rng.random() < 0.5:
        return EdgeSpec(FixedTime(time(rng.randrange(24), rng.choice([0, 15, 30, 45]))))
    if kind == "start":
        return EdgeSpec(SunTime(rng.choice(["sunrise", "sunset"]), rng.randrange(-90, 91, 15)))
    return EdgeSpec(SunTime(rng.choice(["sunrise", "sunset"]), rng.randrange(-90, 91, 15)))


def random_group(seed: int) -> Group:
    rng = random.Random(seed)
    windows: list[Window] = []
    for i in range(rng.randint(1, 3)):
        weekdays = frozenset(rng.sample(range(7), rng.randint(3, 7)))
        windows.append(
            Window(f"w{i}", random_edge_spec(rng, "start"), random_edge_spec(rng, "end"), rng.random() < 0.6, weekdays)
        )
    subgroups = []
    for j in range(rng.randint(0, 2)):
        excluded = frozenset(w.id for w in windows if rng.random() < 0.3)
        early = {w.id: random_edge_spec(rng, "end") for w in windows if rng.random() < 0.5}
        subgroups.append(Subgroup(f"s{j}", excluded_windows=excluded, early_end=early))
    members = [Member(f"m{k}", f"switch.m{k}", order=k) for k in range(rng.randint(1, 3))]
    for j, sub in enumerate(subgroups):
        members.append(Member(f"sm{j}", f"switch.sm{j}", subgroup_id=sub.id, order=10 + j))
    jitter = rng.choice([0, 0, 10])
    pattern = Pattern(on=StepPattern(jitter_min=jitter))
    season = (
        Season(FixedDate(rng.randint(1, 12), 1), FixedDate(rng.randint(1, 12), 28)) if rng.random() < 0.25 else None
    )
    return Group(
        f"fuzz{seed}",
        windows=tuple(windows),
        season=season,
        pattern=pattern,
        subgroups=tuple(subgroups),
        members=tuple(members),
    )


@pytest.mark.parametrize("seed", range(40))
def test_edges_and_decision_agree(seed: int) -> None:
    ctx = ctx_of(astral_sun_fn(), salt=f"salz{seed}")
    group = random_group(seed)
    first = L(2026, 3, 25) + timedelta(days=seed * 6)
    last = first + timedelta(days=8)
    edges = plan_edges(group, first - timedelta(days=3), last, ctx)
    by_member: dict[str, list[tuple[object, bool]]] = {}
    for e in edges:
        by_member.setdefault(e.member_id, []).append((e.time, e.target))
    moment = first
    checked = 0
    while moment < last:
        for m in group.members:
            d = decide(group, m.id, moment, ctx)
            if d.target is None:  # nicht gesteuert (Saison): Kanten bleiben, entscheiden aber nichts
                continue
            state = False
            for t, target in by_member.get(m.id, []):
                if t <= moment:  # type: ignore[operator]
                    state = target
            assert state == d.target, (seed, m.id, moment, d)
            checked += 1
        moment += timedelta(minutes=53)
    if group.season is None:
        assert checked > 50


def test_fuzz_actually_covers_variety() -> None:
    groups = [random_group(s) for s in range(40)]
    assert any(g.subgroups for g in groups)
    assert any(g.season for g in groups)
    assert any(any(w.end_next_day for w in g.windows) for g in groups)
    assert any(g.pattern.on.jitter_min for g in groups)
    ctx = ctx_of(flat_sun())
    assert sum(len(plan_edges(g, L(2026, 6, 1), L(2026, 6, 8), ctx)) for g in groups) > 200
    assert date(2026, 1, 1)  # Stabilitätsanker für ruff-Imports
