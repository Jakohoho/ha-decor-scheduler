"""Independent clock and profile edge simulations, without a live HA instance."""

from datetime import UTC, date, datetime, time

import pytest

from custom_components.decor_scheduler.model import Group, LightPoint
from custom_components.decor_scheduler.planner import interpolate_light
from custom_components.decor_scheduler.timeutil import resolve_local
from tests.conftest import TZ, L, ft, members, win
from tests.sim import make_sim


@pytest.mark.parametrize("fraction,expected", [(-2, 10), (0, 10), (0.25, 30), (0.5, 50), (0.75, 70), (1, 90), (3, 90)])
def test_profile_clamps_and_interpolates_three_points(fraction, expected):
    points = (LightPoint(10), LightPoint(50), LightPoint(90))
    assert interpolate_light(points, fraction).brightness == expected


def test_profile_independent_color_channels():
    points = (LightPoint(rgb=(0, 100, 200)), LightPoint(rgb=(200, 0, 100)))
    result = interpolate_light(points, 0.25)
    assert result.brightness is None
    assert result.rgb == (50, 75, 175)


def test_spring_gap_collapses_to_one_clock_instant():
    day = date(2026, 3, 29)
    assert resolve_local(day, time(2, 15), TZ) == resolve_local(day, time(2, 45), TZ)
    assert resolve_local(day, time(2, 45), TZ) == datetime(2026, 3, 29, 1, tzinfo=UTC)


def test_simulated_clock_exact_start_end_and_next_day(flat_ctx):
    group = Group("g", "Clock", windows=(win("w", ft(18), ft(23)),), members=members("light.a"))
    sim = make_sim(flat_ctx, L(2026, 12, 11, 12))
    sim.add_group(group)
    sim.boot()
    sim.advance_to(L(2026, 12, 11, 17, 59, 59))
    assert sim.sent_for("light.a") == []
    sim.advance_to(L(2026, 12, 12, 18, 1))
    assert sim.sent_for("light.a") == [
        (L(2026, 12, 11, 18), True),
        (L(2026, 12, 11, 23), False),
        (L(2026, 12, 12, 18), True),
    ]
