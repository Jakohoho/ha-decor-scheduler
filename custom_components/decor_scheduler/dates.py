"""Datums- und Saisonrechnung (rein, ohne Home Assistant).

Spezifikation 4.3: Saisonzeitraum von/bis, beide Tage einschließlich, fest oder
beweglich ab den Ankern 1. Advent und Ostersonntag ± Tage; über den
Jahreswechsel möglich; wiederholt sich jährlich.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

Anchor = Literal["advent_1", "easter_sunday"]


@dataclass(frozen=True, slots=True)
class FixedDate:
    """Festes Datum (Monat/Tag). Der 29.02. ist nicht wählbar."""

    month: int
    day: int


@dataclass(frozen=True, slots=True)
class MovableDate:
    """Beweglicher Termin: Anker ± Tage."""

    anchor: Anchor
    offset_days: int = 0


DateSpec = FixedDate | MovableDate


@dataclass(frozen=True, slots=True)
class Season:
    """Saisonzeitraum, Anfang und Ende einschließlich."""

    start: DateSpec
    end: DateSpec


def easter_sunday(year: int) -> date:
    """Ostersonntag (Anonymous Gregorian / Meeus-Jones-Butcher)."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    ell = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * ell) // 451
    month, day = divmod(h + ell - 7 * m + 114, 31)
    return date(year, month, day + 1)


def advent_1(year: int) -> date:
    """1. Advent: vier Sonntage vor dem 25.12. (Sonntag zwischen 27.11. und 03.12.)."""
    christmas = date(year, 12, 25)
    # Python: Montag=0 ... Sonntag=6. Letzter Sonntag strikt vor dem 25.12.
    back = (christmas.weekday() + 1) % 7 or 7
    fourth_advent = christmas - timedelta(days=back)
    return fourth_advent - timedelta(days=21)


def resolve_date_spec(spec: DateSpec, year: int) -> date:
    """Löst ein DateSpec für ein Bezugsjahr auf."""
    if isinstance(spec, FixedDate):
        return date(year, spec.month, spec.day)
    base = advent_1(year) if spec.anchor == "advent_1" else easter_sunday(year)
    return base + timedelta(days=spec.offset_days)


def season_instance(season: Season, year: int) -> tuple[date, date]:
    """Die Saison-Instanz, deren Beginn im Bezugsjahr liegt (Ende einschließlich)."""
    start = resolve_date_spec(season.start, year)
    end = resolve_date_spec(season.end, year)
    if end < start:
        end = resolve_date_spec(season.end, year + 1)
    return start, end


def season_contains(season: Season | None, day: date) -> bool:
    """Liegt das Datum in einer Instanz der Saison? Ohne Saison: immer."""
    if season is None:
        return True
    for year in (day.year - 1, day.year, day.year + 1):
        start, end = season_instance(season, year)
        if start <= day <= end:
            return True
    return False


def validate_date_spec(spec: DateSpec) -> str | None:
    """Fehlercode oder None. Unmögliche Angaben werden nie still umgedeutet."""
    if isinstance(spec, FixedDate):
        if not 1 <= spec.month <= 12:
            return "invalid_month"
        # Nichtschaltjahr: 29.02. ist nicht wählbar.
        if not 1 <= spec.day <= calendar.monthrange(2026, spec.month)[1]:
            return "invalid_day"
        return None
    if spec.anchor not in ("advent_1", "easter_sunday"):
        return "invalid_anchor"
    if abs(spec.offset_days) > 366:
        return "offset_too_large"
    return None


def validate_season(season: Season) -> list[str]:
    """Fehlercodes einer Saison (leer = gültig)."""
    errors: list[str] = []
    for name, spec in (("start", season.start), ("end", season.end)):
        code = validate_date_spec(spec)
        if code:
            errors.append(f"{name}:{code}")
    if errors:
        return errors
    for year in range(2026, 2041):
        start, end = season_instance(season, year)
        if end < start:
            errors.append(f"end_before_start:{year}")
            break
        if (end - start).days > 365:
            errors.append(f"longer_than_a_year:{year}")
            break
    return errors
