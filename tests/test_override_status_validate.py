"""Handbetrieb-Ablauf (4.8), Gruppenstatus (5.4), Prüfung beim Speichern."""

from __future__ import annotations

from datetime import timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, MovableDate, Season
from custom_components.decor_scheduler.model import (
    EdgeSpec,
    FixedTime,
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
    Window,
)
from custom_components.decor_scheduler.planner import (
    Decision,
    GroupStatus,
    Issue,
    PlanContext,
    group_status,
    next_switch_point,
    override_until,
    validate_group,
)
from tests.conftest import L, ctx_of, dhm, flat_sun, ft, members, no_sun, sun, win

ABEND = win("abend", sun("sunset", -30), ft(1), next_day=True)  # 15:30 → 01:00 (flat sun 08:00/16:00)
FRUEH5 = win("frueh", ft(5), sun("sunrise", 30))  # 05:00 → 08:30


def grp(*windows: Window) -> Group:
    return Group("g1", windows=windows, members=members("switch.a"))


# --- override_until -----------------------------------------------------------


def test_override_d2_abends_an_ends_at_dawn(flat_ctx: PlanContext) -> None:
    """D2: 01:30 von Hand an, Gruppe „abends an“ → bis Tagesanbruch (Aufgang +30 = 08:30)."""
    until, why = override_until(grp(ABEND), "m0", True, L(2026, 12, 11, 1, 30), flat_ctx)
    assert (dhm(until), why) == ("11.12. 08:30", "dawn")


def test_override_d2_frueh_und_abends_ends_at_morning_start(flat_ctx: PlanContext) -> None:
    until, why = override_until(grp(ABEND, FRUEH5), "m0", True, L(2026, 12, 11, 1, 30), flat_ctx)
    assert (dhm(until), why) == ("11.12. 05:00", "switch_point")


def test_override_manual_off_in_window_ends_with_window(flat_ctx: PlanContext) -> None:
    """D1: 22:00 ausgeschaltet → Handbetrieb bis Fensterende 01:00."""
    until, why = override_until(grp(ABEND, FRUEH5), "m0", False, L(2026, 12, 10, 22), flat_ctx)
    assert (dhm(until), why) == ("11.12. 01:00", "switch_point")


def test_override_manual_on_inside_window_has_no_dawn_rule(flat_ctx: PlanContext) -> None:
    until, why = override_until(grp(ABEND), "m0", True, L(2026, 12, 10, 18), flat_ctx)
    assert (dhm(until), why) == ("11.12. 01:00", "switch_point")


def test_override_dawn_rule_can_be_disabled(flat_ctx: PlanContext) -> None:
    until, why = override_until(grp(ABEND), "m0", True, L(2026, 12, 11, 1, 30), flat_ctx, dawn_rule=False)
    assert (dhm(until), why) == ("11.12. 15:30", "switch_point")


def test_override_dawn_only_when_earlier_than_next_switch_point(flat_ctx: PlanContext) -> None:
    # 09:00: der nächste Tagesanbruch (08:30 am Folgetag) liegt nach dem nächsten Fensterbeginn (15:30)
    until, why = override_until(grp(ABEND), "m0", True, L(2026, 12, 10, 9), flat_ctx)
    assert (dhm(until), why) == ("10.12. 15:30", "switch_point")


def test_override_exactly_at_switch_point_counts_after_it(flat_ctx: PlanContext) -> None:
    """Eine Handaktion in derselben Sekunde zählt nach dem Schaltpunkt – dieser beendet sie nicht."""
    until, _ = override_until(grp(ABEND), "m0", False, L(2026, 12, 10, 15, 30), flat_ctx)
    assert dhm(until) == "11.12. 01:00"


def test_override_max_48h_without_any_switch_point(flat_ctx: PlanContext) -> None:
    since = L(2026, 12, 10, 12)
    assert override_until(grp(), "m0", False, since, flat_ctx) == (since + timedelta(hours=48), "max_48h")
    assert override_until(grp(), "m0", True, since, flat_ctx)[1] in ("dawn",)  # Hand-an außerhalb: Tagesanbruch


def test_override_without_sunrise_falls_back_to_other_limits() -> None:
    ctx = ctx_of(no_sun)
    since = L(2026, 12, 10, 12)
    group = grp(win("w", ft(18), ft(22)))
    assert override_until(group, "m0", True, since, ctx) == (L(2026, 12, 10, 18), "switch_point")
    assert override_until(grp(), "m0", True, since, ctx) == (since + timedelta(hours=48), "max_48h")


def test_override_for_subgroup_member_uses_its_own_switch_points(flat_ctx: PlanContext) -> None:
    group = Group(
        "g",
        windows=(ABEND,),
        subgroups=(Subgroup("s1", early_end={"abend": ft(23)}),),
        members=(Member("m0", "switch.a"), Member("m1", "switch.b", subgroup_id="s1")),
    )
    assert dhm(override_until(group, "m0", False, L(2026, 12, 10, 20), flat_ctx)[0]) == "11.12. 01:00"
    assert dhm(override_until(group, "m1", False, L(2026, 12, 10, 20), flat_ctx)[0]) == "10.12. 23:00"


def test_next_switch_point_uses_outer_edges_only(flat_ctx: PlanContext) -> None:
    group = grp(win("a", ft(10), ft(12)), win("b", ft(12), ft(14)))
    assert dhm(next_switch_point(group, None, L(2026, 12, 10, 9), flat_ctx)) == "10.12. 10:00"
    assert (
        dhm(next_switch_point(group, None, L(2026, 12, 10, 10, 30), flat_ctx)) == "10.12. 14:00"
    )  # 12:00 ist keine Kante
    assert next_switch_point(grp(), None, L(2026, 12, 10), flat_ctx) is None


# --- Gruppenstatus ------------------------------------------------------------


def d(target: bool | None, code: str, stage: int, **extra: str) -> Decision:
    return Decision(target, stage, code, extra=tuple(extra.items()))


def test_status_no_devices() -> None:
    assert group_status([]) is GroupStatus.NO_DEVICES


@pytest.mark.parametrize(
    ("decisions", "kwargs", "expected"),
    [
        ([d(True, "on_schedule", 8)], {"problem": True}, GroupStatus.PROBLEM),
        ([d(None, "not_controlled", 3, reason="paused")], {}, GroupStatus.PAUSED),
        ([d(None, "not_controlled", 3, reason="master_off")], {}, GroupStatus.PAUSED),
        ([d(None, "not_controlled", 3, reason="off_season")], {}, GroupStatus.OFF_SEASON),
        ([d(None, "not_controlled", 3, reason="paused"), d(True, "on_schedule", 8)], {}, GroupStatus.ON_SCHEDULE),
        ([d(True, "temporary", 2), d(True, "on_schedule", 8)], {}, GroupStatus.TEMPORARY),
        ([d(False, "away", 7), d(True, "on_schedule", 8)], {}, GroupStatus.AWAY),
        ([d(False, "early_off_present", 7)], {}, GroupStatus.EARLY_OFF),
        ([d(False, "early_end", 6), d(True, "on_schedule", 8)], {}, GroupStatus.ON_SCHEDULE),
        ([d(True, "manual", 4), d(True, "manual", 4)], {}, GroupStatus.MANUAL_ON),
        ([d(False, "manual", 4)], {}, GroupStatus.MANUAL_OFF),
        ([d(True, "manual", 4), d(True, "on_schedule", 8)], {}, GroupStatus.PARTLY_MANUAL),
        ([d(True, "manual", 4), d(False, "manual", 4)], {}, GroupStatus.PARTLY_MANUAL),
        ([d(True, "on_schedule", 8)], {"switching": True}, GroupStatus.SWITCHING),
        ([d(True, "on_schedule", 8)], {}, GroupStatus.ON_SCHEDULE),
        ([d(False, "schedule", 5)], {}, GroupStatus.OFF_SCHEDULE),
        ([d(False, "not_today", 5)], {}, GroupStatus.NOT_TODAY),
        ([d(False, "not_today", 5), d(False, "schedule", 5)], {}, GroupStatus.OFF_SCHEDULE),
    ],
)
def test_status_precedence(decisions: list[Decision], kwargs: dict[str, bool], expected: GroupStatus) -> None:
    assert group_status(decisions, **kwargs) is expected


# --- Prüfung beim Speichern -----------------------------------------------------


def codes(issues: list[Issue]) -> set[str]:
    return {i.code for i in issues}


def test_valid_group_has_no_issues(flat_ctx: PlanContext) -> None:
    assert validate_group(grp(ABEND, FRUEH5), flat_ctx) == []


def test_structure_errors(flat_ctx: PlanContext) -> None:
    group = Group(
        "g",
        windows=(ABEND, ABEND),
        subgroups=(Subgroup("s", excluded_windows=frozenset({"nix"})), Subgroup("s")),
        members=(Member("a", "x", subgroup_id="fehlt"), Member("a", "y")),
    )
    found = codes(validate_group(group, flat_ctx))
    assert {"duplicate_id:abend", "duplicate_id:s", "duplicate_id:a", "unknown_subgroup", "unknown_window:nix"} <= found


def test_weekdays_clamps_pattern_errors(flat_ctx: PlanContext) -> None:
    from datetime import time

    bad_window = Window(
        "w", EdgeSpec(FixedTime(time(1)), not_before=time(5), not_after=time(4)), ft(3), weekdays=frozenset({7})
    )
    pattern = Pattern(on=StepPattern(Order.SEQUENTIAL, Interval(10, 5), jitter_min=-1))
    found = codes(validate_group(Group("g", windows=(bad_window,), pattern=pattern), flat_ctx))
    assert {"invalid_weekdays", "not_before_after_not_after", "invalid_interval", "negative_jitter"} <= found
    assert codes(validate_group(Group("g", windows=(win("w", ft(1), ft(2), weekdays=frozenset()),)), flat_ctx)) >= {
        "invalid_weekdays"
    }


def test_invalid_season_is_reported(flat_ctx: PlanContext) -> None:
    group = Group("g", windows=(ABEND,), season=Season(FixedDate(2, 29), MovableDate("advent_1", 0)))
    assert any(i.path == "season" for i in validate_group(group, flat_ctx))


def test_presence_needs_a_source_and_e(flat_ctx: PlanContext) -> None:
    only = Group("g", windows=(ABEND,), presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT))
    assert "presence_without_source" in codes(validate_group(only, flat_ctx))
    early = Group(
        "g",
        windows=(ABEND,),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, None, (Source("person.a", SourceKind.TRACKER),)),
    )
    assert "early_off_without_time" in codes(validate_group(early, flat_ctx))
    sub = Group(
        "g",
        windows=(ABEND,),
        subgroups=(Subgroup("s", presence_mode="own", presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT)),),
    )
    assert "presence_without_source" in codes(validate_group(sub, flat_ctx))


def test_early_end_later_than_group_is_rejected(flat_ctx: PlanContext) -> None:
    """„dafür eine eigene Gruppe anlegen“: ein späteres Ende der Untergruppe wird beim Speichern abgelehnt."""
    group = Group(
        "g",
        windows=(win("abend", ft(17), ft(22)),),
        subgroups=(Subgroup("s", early_end={"abend": ft(23)}),),
    )
    found = validate_group(group, flat_ctx)
    assert [(i.path, i.code) for i in found] == [("subgroups.s.early_end.abend", "early_end_later_than_group")]
    ok = Group("g", windows=(win("abend", ft(17), ft(22)),), subgroups=(Subgroup("s", early_end={"abend": ft(21)}),))
    assert validate_group(ok, flat_ctx) == []


def test_e_outside_all_windows_warns_never_effective(flat_ctx: PlanContext) -> None:
    group = Group(
        "g",
        windows=(win("abend", ft(17), ft(21)),),
        presence=PresenceConfig(
            PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(22, 30), (Source("person.a", SourceKind.TRACKER),)
        ),
    )
    found = validate_group(group, flat_ctx)
    assert [(i.code, i.severity) for i in found] == [("early_off_never_effective", "warning")]
    effective = Group(
        "g",
        windows=(win("abend", ft(17), ft(1), next_day=True),),
        presence=PresenceConfig(
            PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(22, 30), (Source("person.a", SourceKind.TRACKER),)
        ),
    )
    assert validate_group(effective, flat_ctx) == []


def test_window_that_never_resolves_warns() -> None:
    ctx = ctx_of(flat_sun(rise=(3, 0)))
    group = grp(win("w", ft(5), sun("sunrise", 30)))
    assert [(i.code, i.severity) for i in validate_group(group, ctx)] == [("window_never_valid", "warning")]


def test_pattern_defaults_valid(flat_ctx: PlanContext) -> None:
    group = grp(ABEND)
    assert validate_group(group, flat_ctx) == []
    assert Interval.between(1, 2).min_s == 1
