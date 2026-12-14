"""Saison und bewegliche Termine (Spezifikation 4.3), Ostern/Advent 2026–2040."""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from custom_components.decor_scheduler.dates import (
    FixedDate,
    MovableDate,
    Season,
    advent_1,
    easter_sunday,
    resolve_date_spec,
    season_contains,
    season_instance,
    validate_date_spec,
    validate_season,
)
from custom_components.decor_scheduler.model import OCCASION_SEASON_PRESETS, Occasion

EASTER = {
    2026: (4, 5), 2027: (3, 28), 2028: (4, 16), 2029: (4, 1), 2030: (4, 21), 2031: (4, 13), 2032: (3, 28),
    2033: (4, 17), 2034: (4, 9), 2035: (3, 25), 2036: (4, 13), 2037: (4, 5), 2038: (4, 25), 2039: (4, 10),
    2040: (4, 1),
}  # fmt: skip


@pytest.mark.parametrize("year", sorted(EASTER))
def test_easter_2026_2040(year: int) -> None:
    assert easter_sunday(year) == date(year, *EASTER[year])
    assert easter_sunday(year).weekday() == 6


def test_easter_always_sunday_in_range_1900_2100() -> None:
    for year in range(1900, 2101):
        easter = easter_sunday(year)
        assert easter.weekday() == 6
        assert date(year, 3, 22) <= easter <= date(year, 4, 25)


@pytest.mark.parametrize(("year", "expected"), [(2026, (11, 29)), (2027, (11, 28)), (2028, (12, 3)), (2029, (12, 2))])
def test_advent_known_dates(year: int, expected: tuple[int, int]) -> None:
    assert advent_1(year) == date(year, *expected)


@pytest.mark.parametrize("year", range(2026, 2041))
def test_advent_is_sunday_between_27_11_and_03_12(year: int) -> None:
    advent = advent_1(year)
    assert advent.weekday() == 6
    assert date(year, 11, 27) <= advent <= date(year, 12, 3)


def test_totensonntag_is_advent_minus_seven() -> None:
    spec = MovableDate("advent_1", -7)
    assert resolve_date_spec(spec, 2026) == date(2026, 11, 22)
    assert resolve_date_spec(spec, 2027) == date(2027, 11, 21)


def test_fixed_season_both_ends_inclusive() -> None:
    season = Season(FixedDate(6, 1), FixedDate(8, 31))
    assert not season_contains(season, date(2026, 5, 31))
    assert season_contains(season, date(2026, 6, 1))
    assert season_contains(season, date(2026, 8, 31))
    assert not season_contains(season, date(2026, 9, 1))


def test_single_day_season() -> None:
    season = Season(FixedDate(12, 24), FixedDate(12, 24))
    assert season_contains(season, date(2026, 12, 24))
    assert not season_contains(season, date(2026, 12, 25))


def test_season_over_year_change_repeats_yearly() -> None:
    winter = Season(FixedDate(12, 1), FixedDate(2, 28))
    for year in range(2026, 2041):
        assert season_contains(winter, date(year, 12, 1))
        assert season_contains(winter, date(year + 1, 1, 15))
        assert season_contains(winter, date(year + 1, 2, 28))
        assert not season_contains(winter, date(year + 1, 3, 1))
        assert not season_contains(winter, date(year, 11, 30))


@pytest.mark.parametrize("year", range(2026, 2041))
def test_christmas_preset_advent_to_epiphany(year: int) -> None:
    season = OCCASION_SEASON_PRESETS[Occasion.CHRISTMAS]
    assert season is not None
    assert season_instance(season, year) == (advent_1(year), date(year + 1, 1, 6))
    assert season_contains(season, advent_1(year))
    assert not season_contains(season, advent_1(year) - timedelta(days=1))
    assert season_contains(season, date(year + 1, 1, 6))
    assert not season_contains(season, date(year + 1, 1, 7))


@pytest.mark.parametrize("year", range(2026, 2041))
def test_easter_preset_two_weeks_before_to_easter_monday(year: int) -> None:
    season = OCCASION_SEASON_PRESETS[Occasion.EASTER]
    assert season is not None
    easter = easter_sunday(year)
    assert season_instance(season, year) == (easter - timedelta(days=14), easter + timedelta(days=1))
    assert not season_contains(season, easter - timedelta(days=15))
    assert not season_contains(season, easter + timedelta(days=2))


def test_easter_2027_matches_use_case_a9() -> None:
    season = OCCASION_SEASON_PRESETS[Occasion.EASTER]
    assert season is not None
    assert season_instance(season, 2027) == (date(2027, 3, 14), date(2027, 3, 29))


@pytest.mark.parametrize("year", range(2026, 2041))
def test_carnival_preset_starts_on_weiberfastnacht(year: int) -> None:
    """Spezifikation 4.2: Ostersonntag −52 bis −46. Aschermittwoch (−46) ist ein Mittwoch."""
    season = OCCASION_SEASON_PRESETS[Occasion.CARNIVAL]
    assert season is not None
    start, end = season_instance(season, year)
    assert start == easter_sunday(year) - timedelta(days=52)
    assert end == easter_sunday(year) - timedelta(days=46)
    assert start.weekday() == 3  # Weiberfastnacht
    assert end.weekday() == 2  # Aschermittwoch


def test_carnival_2026_dates() -> None:
    season = OCCASION_SEASON_PRESETS[Occasion.CARNIVAL]
    assert season is not None
    assert season_instance(season, 2026) == (date(2026, 2, 12), date(2026, 2, 18))


def test_halloween_preset() -> None:
    season = OCCASION_SEASON_PRESETS[Occasion.HALLOWEEN]
    assert season is not None
    assert season_contains(season, date(2026, 10, 15))
    assert season_contains(season, date(2026, 11, 1))
    assert not season_contains(season, date(2026, 11, 2))


def test_presets_cover_all_occasions_and_open_ones_have_none() -> None:
    assert set(OCCASION_SEASON_PRESETS) == set(Occasion)
    for occasion in (Occasion.PARTY, Occasion.ALL_YEAR, Occasion.OTHER):
        assert OCCASION_SEASON_PRESETS[occasion] is None
    for occasion, season in OCCASION_SEASON_PRESETS.items():
        if season is not None:
            assert validate_season(season) == [], occasion


def test_movable_end_before_start_uses_next_year() -> None:
    """Start 1.12., Ende Aschermittwoch (Ostern −46) des Folgejahres."""
    season = Season(FixedDate(12, 1), MovableDate("easter_sunday", -46))
    assert season_instance(season, 2026) == (date(2026, 12, 1), date(2027, 2, 10))
    assert validate_season(season) == []


@pytest.mark.parametrize(
    ("spec", "code"),
    [
        (FixedDate(2, 29), "invalid_day"),
        (FixedDate(4, 31), "invalid_day"),
        (FixedDate(1, 0), "invalid_day"),
        (FixedDate(13, 1), "invalid_month"),
        (MovableDate("advent_1", 400), "offset_too_large"),
    ],
)
def test_impossible_dates_are_explained_not_reinterpreted(spec: FixedDate | MovableDate, code: str) -> None:
    assert validate_date_spec(spec) == code
    assert validate_season(Season(spec, FixedDate(12, 31)))


def test_valid_dates() -> None:
    assert validate_date_spec(FixedDate(2, 28)) is None
    assert validate_date_spec(FixedDate(12, 31)) is None
    assert validate_date_spec(MovableDate("easter_sunday", -53)) is None


def test_season_longer_than_a_year_is_rejected() -> None:
    errors = validate_season(Season(FixedDate(1, 1), MovableDate("advent_1", 366)))
    assert any(e.startswith("longer_than_a_year") for e in errors)


def test_unknown_anchor_is_invalid() -> None:
    assert validate_date_spec(MovableDate("pfingsten", 0)) == "invalid_anchor"  # type: ignore[arg-type]


def test_season_nearly_a_year_is_valid_and_wraps() -> None:
    season = Season(FixedDate(6, 1), FixedDate(5, 31))
    assert validate_season(season) == []
    assert season_instance(season, 2026) == (date(2026, 6, 1), date(2027, 5, 31))
