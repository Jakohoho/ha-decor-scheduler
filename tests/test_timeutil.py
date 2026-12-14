"""Zeitumstellung (4.3) und reproduzierbarer Zufall (4.4)."""

from __future__ import annotations

import subprocess
import sys
from datetime import UTC, date, datetime, time
from pathlib import Path

from custom_components.decor_scheduler.timeutil import DetRng, resolve_local, seeded
from tests.conftest import TZ

ROOT = Path(__file__).resolve().parent.parent


def utc(*args: int) -> datetime:
    return datetime(*args, tzinfo=UTC)


def test_normal_day() -> None:
    assert resolve_local(date(2026, 1, 6), time(1, 0), TZ) == utc(2026, 1, 6, 0, 0)
    assert resolve_local(date(2026, 7, 1), time(1, 0), TZ) == utc(2026, 6, 30, 23, 0)


def test_spring_forward_gap_moves_to_first_valid_instant_after() -> None:
    # 29.03.2026: 02:00–03:00 gibt es nicht; Übergang 01:00 UTC
    assert resolve_local(date(2026, 3, 29), time(1, 59), TZ) == utc(2026, 3, 29, 0, 59)
    assert resolve_local(date(2026, 3, 29), time(2, 0), TZ) == utc(2026, 3, 29, 1, 0)
    assert resolve_local(date(2026, 3, 29), time(2, 30), TZ) == utc(2026, 3, 29, 1, 0)
    assert resolve_local(date(2026, 3, 29), time(2, 59, 59), TZ) == utc(2026, 3, 29, 1, 0)
    assert resolve_local(date(2026, 3, 29), time(3, 0), TZ) == utc(2026, 3, 29, 1, 0)
    assert resolve_local(date(2026, 3, 29), time(3, 1), TZ) == utc(2026, 3, 29, 1, 1)


def test_fall_back_ambiguous_uses_first_occurrence() -> None:
    # 25.10.2026: 02:00–03:00 kommt doppelt; erstes Vorkommen = Sommerzeit (00:30 UTC)
    assert resolve_local(date(2026, 10, 25), time(1, 59), TZ) == utc(2026, 10, 24, 23, 59)
    assert resolve_local(date(2026, 10, 25), time(2, 30), TZ) == utc(2026, 10, 25, 0, 30)
    assert resolve_local(date(2026, 10, 25), time(3, 0), TZ) == utc(2026, 10, 25, 2, 0)
    assert resolve_local(date(2026, 10, 25), time(3, 1), TZ) == utc(2026, 10, 25, 2, 1)


def test_times_of_the_houses_are_not_affected_on_change_days() -> None:
    for day in (date(2026, 3, 29), date(2026, 10, 25)):
        for at in (time(1, 0), time(4, 45), time(5, 0)):
            moment = resolve_local(day, at, TZ).astimezone(TZ)
            assert (moment.hour, moment.minute) == (at.hour, at.minute)


def test_rng_same_key_same_numbers() -> None:
    a, b = DetRng("k"), DetRng("k")
    assert [a.randint(0, 10**9) for _ in range(20)] == [b.randint(0, 10**9) for _ in range(20)]


def test_rng_different_keys_differ() -> None:
    a = [DetRng("k1").randint(0, 10**9) for _ in range(1)]
    b = [DetRng("k2").randint(0, 10**9) for _ in range(1)]
    assert a != b


def test_rng_bounds_and_coverage() -> None:
    rng = DetRng("bounds")
    values = {rng.randint(-3, 3) for _ in range(500)}
    assert values == set(range(-3, 4))
    assert DetRng("x").randint(5, 5) == 5


def test_rng_shuffle_is_permutation_and_stable() -> None:
    items = list(range(12))
    first = DetRng("s").shuffled(items)
    assert sorted(first) == items
    assert first == DetRng("s").shuffled(items)
    assert items == list(range(12))  # Eingabe unverändert


def test_seed_depends_on_each_part() -> None:
    base = seeded("salz", "g", date(2026, 12, 1), "w", "on").randint(0, 10**12)
    assert base == seeded("salz", "g", date(2026, 12, 1), "w", "on").randint(0, 10**12)
    for other in (
        seeded("pfeffer", "g", date(2026, 12, 1), "w", "on"),
        seeded("salz", "h", date(2026, 12, 1), "w", "on"),
        seeded("salz", "g", date(2026, 12, 2), "w", "on"),
        seeded("salz", "g", date(2026, 12, 1), "v", "on"),
        seeded("salz", "g", date(2026, 12, 1), "w", "off"),
    ):
        assert other.randint(0, 10**12) != base


def test_random_is_independent_of_python_hash_seed() -> None:
    """Ein Neustart (anderer Prozess, anderer hash()-Salt) würfelt nicht neu."""
    code = (
        "from datetime import date\n"
        "from custom_components.decor_scheduler.timeutil import seeded\n"
        "r = seeded('salz', 'g1', date(2026, 12, 1), 'abend', 'on')\n"
        "print(r.shuffled(range(10)), r.randint(0, 1000))\n"
    )
    outputs = set()
    for hash_seed in ("1", "2", "random"):
        result = subprocess.run(  # noqa: S603
            [sys.executable, "-c", code],
            cwd=ROOT,
            env={"PYTHONHASHSEED": hash_seed, "PATH": ""},
            capture_output=True,
            text=True,
            check=True,
        )
        outputs.add(result.stdout)
    assert len(outputs) == 1


def test_randint_rejects_inverted_range() -> None:
    import pytest

    with pytest.raises(ValueError):
        DetRng("x").randint(5, 1)
