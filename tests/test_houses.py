"""Abnahmeziel 4.15: heutige Modi beider Häuser (Haus A, Haus B) als Sollzeiten."""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.planner import PlanContext, plan_edges, resolve_window
from tests.conftest import (
    HOUSE_MODES,
    SUN_TABLE,
    TZ,
    L,
    astral_sun_fn,
    ctx_of,
    days,
    dhm,
    hm,
    simple_group,
    w_abends,
    w_frueh,
)

# Anhang A (Anwendungsfälle): Untergang −30 und Aufgang +30 je Tag
SET_MINUS_30 = {
    date(2026, 1, 6): "15:41", date(2026, 2, 2): "16:24", date(2026, 3, 28): "17:56", date(2026, 3, 29): "18:58",
    date(2026, 4, 5): "19:09", date(2026, 6, 21): "20:48", date(2026, 10, 24): "17:21", date(2026, 10, 25): "16:19",
    date(2026, 11, 29): "15:30", date(2026, 12, 21): "15:27",
}  # fmt: skip
RISE_PLUS_30 = {
    date(2026, 1, 6): "08:33", date(2026, 2, 2): "08:06", date(2026, 3, 28): "06:17", date(2026, 3, 29): "07:14",
    date(2026, 4, 5): "06:59", date(2026, 6, 21): "05:17", date(2026, 10, 24): "08:08", date(2026, 10, 25): "07:10",
    date(2026, 11, 29): "08:08", date(2026, 12, 21): "08:31",
}  # fmt: skip


def win_of(windows, wid, day, ctx):  # type: ignore[no-untyped-def]
    window = next(w for w in windows if w.id == wid)
    return resolve_window(Group("g", windows=windows), window, day, ctx)


@pytest.mark.parametrize("day", sorted(SUN_TABLE))
def test_abends_an_all_table_days(day: date, table_ctx: PlanContext) -> None:
    """„abends an“: Untergang −30 → 01:00 am Folgetag (beide Häuser)."""
    rw = win_of(HOUSE_MODES["haus_a_abends"](), "abend", day, table_ctx)
    assert rw.skipped is None
    assert hm(rw.start) == SET_MINUS_30[day]
    assert dhm(rw.end) == f"{(day + timedelta(days=1)):%d.%m.} 01:00"


@pytest.mark.parametrize("day", sorted(SUN_TABLE))
def test_haus_a_morning_window_0445_all_table_days(day: date, table_ctx: PlanContext) -> None:
    rw = win_of(HOUSE_MODES["haus_a_frueh_abends"](), "frueh", day, table_ctx)
    assert rw.skipped is None
    assert (hm(rw.start), hm(rw.end)) == ("04:45", RISE_PLUS_30[day])


@pytest.mark.parametrize("day", sorted(SUN_TABLE))
def test_haus_b_morning_window_0500_all_table_days(day: date, table_ctx: PlanContext) -> None:
    rw = win_of(HOUSE_MODES["haus_b_frueh_abends"](), "frueh", day, table_ctx)
    assert rw.skipped is None
    assert (hm(rw.start), hm(rw.end)) == ("05:00", RISE_PLUS_30[day])


def test_summer_morning_windows_stay_valid_but_short(table_ctx: PlanContext) -> None:
    """21.06.: Haus A 04:45–05:17 (32 min), Haus B 05:00–05:17 (17 min) – kein Fenster entfällt."""
    day = date(2026, 6, 21)
    walt = win_of(HOUSE_MODES["haus_a_frueh_abends"](), "frueh", day, table_ctx)
    haus_b = win_of(HOUSE_MODES["haus_b_frueh_abends"](), "frueh", day, table_ctx)
    assert (walt.end - walt.start).total_seconds() / 60 == 32  # type: ignore[operator]
    assert (haus_b.end - haus_b.start).total_seconds() / 60 == 17  # type: ignore[operator]


@pytest.mark.parametrize(
    ("day", "start", "end", "duration"),
    [
        (
            date(2026, 3, 28),
            "17:56",
            "29.03. 07:14",
            "12:18",
        ),  # Sommerzeit-Beginn in der Nacht: Aufgang +30 = 07:14 CEST
        (date(2026, 10, 24), "17:21", "25.10. 07:10", "14:49"),  # Winterzeit-Beginn in der Nacht
    ],
)
def test_whole_night_over_clock_change(day: date, start: str, end: str, duration: str, table_ctx: PlanContext) -> None:
    rw = win_of(HOUSE_MODES["haus_a_nacht"](), "nacht", day, table_ctx)
    assert (hm(rw.start), dhm(rw.end)) == (start, end)
    minutes = int((rw.end - rw.start).total_seconds() // 60)  # type: ignore[operator]
    assert f"{minutes // 60}:{minutes % 60:02d}" == duration


# --- Das ganze Jahr 2026 mit berechneten Sonnenzeiten ------------------------


@pytest.fixture(scope="module")
def year_ctx() -> PlanContext:
    return ctx_of(astral_sun_fn())


@pytest.mark.parametrize("mode", sorted(HOUSE_MODES))
def test_year_2026_no_window_drops_and_edges_alternate(mode: str, year_ctx: PlanContext) -> None:
    windows = HOUSE_MODES[mode]()
    group = simple_group(windows)
    for day in days(date(2026, 1, 1), 365):
        for rw in (resolve_window(group, w, day, year_ctx) for w in windows):
            assert rw.skipped is None, (mode, day, rw)
    edges = plan_edges(group, L(2026, 1, 3), L(2026, 12, 29), year_ctx)
    assert edges, mode
    targets = [e.target for e in edges]
    assert all(a != b for a, b in zip(targets, targets[1:], strict=False)), "An/Aus müssen abwechseln (kein Flackern)"
    times = [e.time for e in edges]
    assert times == sorted(times)
    assert edges[0].target is False  # Aus von der Nacht davor (01:00 bzw. Aufgang +30) – keine Einschaltflanke am Rand


@pytest.mark.parametrize("mode", ["haus_a_frueh_abends", "haus_b_frueh_abends"])
def test_year_2026_four_edges_per_day(mode: str, year_ctx: PlanContext) -> None:
    group = simple_group(HOUSE_MODES[mode]())
    edges = plan_edges(group, L(2026, 6, 20), L(2026, 6, 22), year_ctx)  # zwei volle Tage
    assert [(dhm(e.time)[:6], hm(e.time), e.target) for e in edges][:4] == [
        ("20.06.", "01:00", False),
        ("20.06.", "04:45" if "haus_a" in mode else "05:00", True),
        ("20.06.", hm(edges[2].time), False),
        ("20.06.", hm(edges[3].time), True),
    ]
    assert len(edges) == 8


def test_year_2026_haus_b_morning_shorter_than_30min_count(year_ctx: PlanContext) -> None:
    """C2: Haus B-Morgenfenster 05:00 → Aufgang +30 ist an rund 48 Tagen (25.05.–11.07.) kürzer als 30 min."""
    group = simple_group((w_frueh(5, 0),))
    durations = []
    for day in days(date(2026, 1, 1), 365):
        rw = resolve_window(group, group.windows[0], day, year_ctx)
        assert rw.start is not None and rw.end is not None
        durations.append(((rw.end - rw.start).total_seconds() / 60, day))
    short = [d for m, d in durations if m < 30]
    assert 44 <= len(short) <= 52
    assert min(short) >= date(2026, 5, 20) and max(short) <= date(2026, 7, 16)
    assert 15 <= min(m for m, _ in durations) <= 19


def test_year_2026_haus_a_morning_never_below_30min(year_ctx: PlanContext) -> None:
    group = simple_group((w_frueh(4, 45),))
    shortest = min(
        (r.end - r.start).total_seconds() / 60  # type: ignore[operator]
        for r in (resolve_window(group, group.windows[0], d, year_ctx) for d in days(date(2026, 1, 1), 365))
    )
    assert 30 <= shortest <= 34


def test_year_2026_computed_sun_matches_table(year_ctx: PlanContext) -> None:
    """Prüft nebenbei die Testquelle: berechnete Sonnenzeiten weichen von Anhang A um höchstens 2 min ab."""
    group = simple_group((w_abends(),))
    for day, expected in SET_MINUS_30.items():
        rw = resolve_window(group, group.windows[0], day, year_ctx)
        local = rw.start.astimezone(TZ)  # type: ignore[union-attr]
        wanted = int(expected[:2]) * 60 + int(expected[3:])
        assert abs(local.hour * 60 + local.minute + local.second / 60 - wanted) <= 2, day
