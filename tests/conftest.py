"""Gemeinsame Bausteine der Planer-Tests (ohne Home Assistant)."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime, time, timedelta
from functools import cache
from zoneinfo import ZoneInfo

import pytest

from custom_components.decor_scheduler.model import (
    EdgeSpec,
    FixedTime,
    Group,
    Member,
    SunTime,
    Window,
)
from custom_components.decor_scheduler.planner import PlanContext, SunFn
from custom_components.decor_scheduler.timeutil import resolve_local

TZ = ZoneInfo("Europe/Berlin")
LAT, LON = 50.9, 14.7  # Oberlausitz


# --- Zeitangaben --------------------------------------------------------------


def L(year: int, month: int, day: int, hour: int = 0, minute: int = 0, second: int = 0) -> datetime:
    """Lokale Wanduhrzeit als UTC-Zeitpunkt."""
    return resolve_local(date(year, month, day), time(hour, minute, second), TZ)


def hm(moment: datetime | None) -> str:
    assert moment is not None
    return moment.astimezone(TZ).strftime("%H:%M")


def dhm(moment: datetime | None) -> str:
    assert moment is not None
    return moment.astimezone(TZ).strftime("%d.%m. %H:%M")


def ft(hour: int, minute: int = 0) -> EdgeSpec:
    return EdgeSpec(FixedTime(time(hour, minute)))


def sun(event: str, offset: int = 0) -> EdgeSpec:
    assert event in ("sunrise", "sunset")
    return EdgeSpec(SunTime(event, offset))  # type: ignore[arg-type]


def win(
    wid: str, start: EdgeSpec, end: EdgeSpec, *, next_day: bool = False, weekdays: frozenset[int] | None = None
) -> Window:
    kwargs: dict[str, object] = {}
    if weekdays is not None:
        kwargs["weekdays"] = weekdays
    return Window(wid, start, end, end_next_day=next_day, **kwargs)  # type: ignore[arg-type]


def members(*entity_ids: str, subgroup: str | None = None, start: int = 0) -> tuple[Member, ...]:
    return tuple(Member(f"m{start + i}", e, subgroup_id=subgroup, order=start + i) for i, e in enumerate(entity_ids))


# --- Sonnenquellen ------------------------------------------------------------

# Anhang A der Anwendungsfälle: Oberlausitz/Haus A 2026, lokale Zeit.
SUN_TABLE: dict[date, tuple[str, str]] = {
    date(2026, 1, 6): ("08:03", "16:11"),
    date(2026, 2, 2): ("07:36", "16:54"),
    date(2026, 3, 28): ("05:47", "18:26"),
    date(2026, 3, 29): ("06:44", "19:28"),
    date(2026, 4, 5): ("06:29", "19:39"),
    date(2026, 6, 21): ("04:47", "21:18"),
    date(2026, 10, 24): ("07:38", "17:51"),
    date(2026, 10, 25): ("06:40", "16:49"),
    date(2026, 11, 29): ("07:38", "16:00"),
    date(2026, 12, 21): ("08:01", "15:57"),
}


def table_sun(day: date, event: str) -> datetime | None:
    if day not in SUN_TABLE:
        return None  # Tage außerhalb der Tabelle: kein Sonnenereignis (Fenster entfallen mit Grund)
    rise, set_ = SUN_TABLE[day]
    hh, mm = (rise if event == "sunrise" else set_).split(":")
    return resolve_local(day, time(int(hh), int(mm)), TZ)


def flat_sun(rise: tuple[int, int] = (8, 0), set_: tuple[int, int] = (16, 0)) -> SunFn:
    """Jeden Tag gleiche Sonnenzeiten (für Regel-Tests)."""

    def fn(day: date, event: str) -> datetime | None:
        hh, mm = rise if event == "sunrise" else set_
        return resolve_local(day, time(hh, mm), TZ)

    return fn


def from_hm_sun(table: dict[date, tuple[tuple[int, int], tuple[int, int]]]) -> SunFn:
    """Sonnenzeiten nur für die genannten Tage ((Aufgang), (Untergang)); sonst kein Ereignis."""

    def fn(day: date, event: str) -> datetime | None:
        if day not in table:
            return None
        hh, mm = table[day][0 if event == "sunrise" else 1]
        return resolve_local(day, time(hh, mm), TZ)

    return fn


def no_sun(day: date, event: str) -> datetime | None:
    return None


def astral_sun_fn() -> SunFn:
    astral_sun = pytest.importorskip("astral.sun")
    astral = pytest.importorskip("astral")
    observer = astral.Observer(LAT, LON, 0)

    @cache
    def fn(day: date, event: str) -> datetime | None:
        try:
            func = astral_sun.sunrise if event == "sunrise" else astral_sun.sunset
            return func(observer, date=day, tzinfo=TZ).astimezone(UTC)  # type: ignore[no-any-return]
        except ValueError:
            return None

    return fn


def ctx_of(sun_fn: SunFn, salt: str = "salz") -> PlanContext:
    return PlanContext(TZ, sun_fn, salt)


@pytest.fixture
def flat_ctx() -> PlanContext:
    return ctx_of(flat_sun())


@pytest.fixture
def table_ctx() -> PlanContext:
    return ctx_of(table_sun)


@pytest.fixture
def astral_ctx() -> PlanContext:
    return ctx_of(astral_sun_fn())


# --- Heutige Modi beider Häuser (Spezifikation 4.15) --------------------------


def w_abends() -> Window:
    """Sonnenuntergang −30 → 01:00 (Folgetag)."""
    return win("abend", sun("sunset", -30), ft(1), next_day=True)


def w_frueh(hour: int, minute: int) -> Window:
    """Früh: Uhrzeit → Sonnenaufgang +30."""
    return win("frueh", ft(hour, minute), sun("sunrise", 30))


def w_nacht() -> Window:
    """Gesamte Nacht: Sonnenuntergang −30 → Sonnenaufgang +30 (Folgetag)."""
    return win("nacht", sun("sunset", -30), sun("sunrise", 30), next_day=True)


HOUSE_MODES: dict[str, Callable[[], tuple[Window, ...]]] = {
    "haus_a_abends": lambda: (w_abends(),),
    "haus_a_frueh_abends": lambda: (w_abends(), w_frueh(4, 45)),
    "haus_a_nacht": lambda: (w_nacht(),),
    "haus_b_frueh_abends": lambda: (w_abends(), w_frueh(5, 0)),
    "haus_b_nacht": lambda: (w_nacht(),),
}


def simple_group(windows: tuple[Window, ...], n_members: int = 1, **kwargs: object) -> Group:
    ids = tuple(f"switch.z{i:02d}" for i in range(n_members))
    return Group("g1", "Test", windows=windows, members=members(*ids), **kwargs)  # type: ignore[arg-type]


def days(start: date, count: int) -> list[date]:
    return [start + timedelta(days=i) for i in range(count)]
