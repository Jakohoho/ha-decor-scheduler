"""Zeit- und Zufallshilfen (rein, ohne Home Assistant).

Zeitumstellung (Spezifikation 4.3): eine nicht existierende Uhrzeit wird zum
ersten gültigen Zeitpunkt danach, bei einer doppelten Uhrzeit zählt nur das
erste Vorkommen. Zufall (4.4): reproduzierbar aus Salt, Gruppe, Datum, Fenster
und Ein/Aus, nie über ``hash()``.
"""

from __future__ import annotations

import hashlib
from collections.abc import Iterable
from datetime import UTC, date, datetime, time, tzinfo


def local_date(moment: datetime, tz: tzinfo) -> date:
    """Lokales Datum eines Zeitpunkts."""
    return moment.astimezone(tz).date()


def resolve_local(day: date, at: time, tz: tzinfo) -> datetime:
    """Lokale Wanduhrzeit → UTC-Zeitpunkt (aware).

    Nicht existierend (Sommerzeit-Beginn): erster gültiger Zeitpunkt danach.
    Doppelt (Winterzeit-Beginn): erstes Vorkommen (``fold=0``).
    """
    naive = datetime.combine(day, at.replace(tzinfo=None))
    first = naive.replace(tzinfo=tz, fold=0).astimezone(UTC)
    if first.astimezone(tz).replace(tzinfo=None) == naive:
        return first
    # Lücke: fold=1 liegt zeitlich davor; dazwischen liegt der Übergang.
    earlier = naive.replace(tzinfo=tz, fold=1).astimezone(UTC)
    lo, hi = sorted((earlier, first))
    lo_s, hi_s = int(lo.timestamp()), int(hi.timestamp())
    target = hi.astimezone(tz).utcoffset()
    while hi_s - lo_s > 1:
        mid = (lo_s + hi_s) // 2
        if datetime.fromtimestamp(mid, UTC).astimezone(tz).utcoffset() == target:
            hi_s = mid
        else:
            lo_s = mid
    return datetime.fromtimestamp(hi_s, UTC)


class DetRng:
    """Deterministischer Zufall aus einem Schlüssel (SHA-256 im Zählermodus).

    Unabhängig von Python-Version und Prozess; ein Neustart würfelt nicht neu.
    """

    def __init__(self, *parts: object) -> None:
        self._key = "|".join(str(p) for p in parts).encode()
        self._counter = 0

    def _next64(self) -> int:
        digest = hashlib.sha256(self._key + b"#" + str(self._counter).encode()).digest()
        self._counter += 1
        return int.from_bytes(digest[:8], "big")

    def randint(self, low: int, high: int) -> int:
        """Ganzzahl in [low, high] (Modulo-Bias bei kleinen Spannen vernachlässigbar)."""
        if high < low:
            raise ValueError("high < low")
        return low + self._next64() % (high - low + 1)

    def shuffled[T](self, items: Iterable[T]) -> list[T]:
        """Gemischte Kopie (Fisher-Yates)."""
        result = list(items)
        for i in range(len(result) - 1, 0, -1):
            j = self.randint(0, i)
            result[i], result[j] = result[j], result[i]
        return result


def seeded(salt: str, group_id: str, day: date, window_id: str, edge: str) -> DetRng:
    """Zufallsquelle für (Salt, Gruppe, Datum, Fenster, Kante)."""
    return DetRng(salt, group_id, day.isoformat(), window_id, edge)
