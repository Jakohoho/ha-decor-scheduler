"""Saisonphase (5.1): vom Beginn des ersten bis zum Ende des letzten Fensters; Jahre 2026–2040."""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, Season, advent_1, easter_sunday
from custom_components.decor_scheduler.model import OCCASION_SEASON_PRESETS, Group, Member, Occasion
from custom_components.decor_scheduler.planner import PlanContext, SeasonPhase, season_phase
from tests.conftest import L, dhm, ft, sun, win


def preset_group(occasion: Occasion, *windows) -> Group:  # type: ignore[no-untyped-def]
    return Group(
        "g",
        windows=windows or (win("abend", sun("sunset", -30), ft(1), next_day=True),),
        season=OCCASION_SEASON_PRESETS[occasion],
        members=(Member("m0", "switch.a"),),
    )


@pytest.mark.parametrize("year", range(2026, 2041))
def test_christmas_phase_every_year(year: int, flat_ctx: PlanContext) -> None:
    group = preset_group(Occasion.CHRISTMAS)
    advent = advent_1(year)
    before = season_phase(group, L(advent.year, advent.month, advent.day, 15, 29), flat_ctx)
    assert before.active is False
    assert before.next_start == L(advent.year, advent.month, advent.day, 15, 30)
    start = season_phase(group, L(advent.year, advent.month, advent.day, 15, 30), flat_ctx)
    assert (start.active, start.start) == (True, L(advent.year, advent.month, advent.day, 15, 30))
    assert start.end == L(year + 1, 1, 7, 1, 0)  # Fenster des 06.01. endet am 07.01. um 01:00
    assert season_phase(group, L(year + 1, 1, 7, 0, 59), flat_ctx).active is True
    ended = season_phase(group, L(year + 1, 1, 7, 1, 0), flat_ctx)
    assert ended.active is False
    assert ended.next_start == L(advent_1(year + 1).year, advent_1(year + 1).month, advent_1(year + 1).day, 15, 30)


@pytest.mark.parametrize("year", range(2026, 2041))
def test_easter_and_carnival_phase_every_year(year: int, flat_ctx: PlanContext) -> None:
    easter = easter_sunday(year)
    evening = win("abend", ft(17), ft(22))
    for occasion, first, last in (
        (Occasion.EASTER, easter - timedelta(days=14), easter + timedelta(days=1)),
        (Occasion.CARNIVAL, easter - timedelta(days=52), easter - timedelta(days=46)),
    ):
        group = preset_group(occasion, evening)
        assert season_phase(group, L(first.year, first.month, first.day, 16, 59), flat_ctx).active is False
        assert season_phase(group, L(first.year, first.month, first.day, 17), flat_ctx).active is True
        assert season_phase(group, L(last.year, last.month, last.day, 21, 59), flat_ctx).active is True
        assert season_phase(group, L(last.year, last.month, last.day, 22), flat_ctx).active is False


def test_no_season_is_always_in_phase(flat_ctx: PlanContext) -> None:
    group = Group("g", windows=(win("w", ft(1), ft(2)),))
    assert season_phase(group, L(2026, 7, 1, 12), flat_ctx) == SeasonPhase(True)


def test_weekdays_shift_phase_to_first_and_last_valid_window(flat_ctx: PlanContext) -> None:
    thursdays = win("w", ft(18), ft(23), weekdays=frozenset({3}))
    group = Group("g", windows=(thursdays,), season=Season(FixedDate(12, 1), FixedDate(12, 10)))  # 1.12.2026 = Dienstag
    phase = season_phase(group, L(2026, 12, 3, 19), flat_ctx)
    assert (dhm(phase.start), dhm(phase.end)) == ("03.12. 18:00", "10.12. 23:00")
    assert season_phase(group, L(2026, 12, 2, 19), flat_ctx).active is False
    assert season_phase(group, L(2026, 12, 10, 23, 0), flat_ctx).active is False


def test_phase_without_any_window_falls_back_to_calendar_days(flat_ctx: PlanContext) -> None:
    group = Group("g", windows=(), season=Season(FixedDate(12, 1), FixedDate(12, 3)))
    assert season_phase(group, L(2026, 12, 1, 0, 0), flat_ctx).active is True
    assert season_phase(group, L(2026, 12, 3, 23, 59), flat_ctx).active is True
    assert season_phase(group, L(2026, 12, 4, 0, 0), flat_ctx).active is False


def test_summer_group_rests_all_winter_and_wakes_next_year(flat_ctx: PlanContext) -> None:
    group = preset_group(Occasion.SUMMER, win("w", ft(18), ft(23)))
    phase = season_phase(group, L(2026, 12, 10, 20), flat_ctx)
    assert phase.active is False
    assert dhm(phase.next_start) == "01.06. 18:00"
    assert phase.next_start == L(2027, 6, 1, 18)


def test_a9_easter_2027_on_clock_change_day_keeps_fixed_evening_end(flat_ctx: PlanContext) -> None:
    """A9: Ostersonntag 28.03.2027 ist auch der Tag der Umstellung; die feste Zeit 22:00 bleibt 22:00."""
    group = preset_group(Occasion.EASTER, win("abend", ft(18), ft(22)))
    assert season_phase(group, L(2027, 3, 28, 21), flat_ctx).active is True
    phase = season_phase(group, L(2027, 3, 29, 21), flat_ctx)  # Ostermontag = letzter Tag
    assert phase.end == L(2027, 3, 29, 22)
    assert date(2027, 3, 28) == easter_sunday(2027)
