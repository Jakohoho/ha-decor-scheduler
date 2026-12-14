"""Anwesenheitsquellen auswerten (rein, ohne Home Assistant).

Spezifikation 4.6: „Jemand da“ = mindestens eine Quelle meldet sicher anwesend;
„niemand da“ = alle Quellen melden sicher abwesend; alles andere ist unklar –
dann ändert die Anwesenheitsregel den Plan nie.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime, timedelta
from enum import StrEnum

from .model import Source, SourceKind

TRACKER_ABSENT_MIN = 10
MOTION_ABSENT_MIN = 90
_UNKNOWN_STATES = frozenset({None, "unknown", "unavailable"})


class PresenceStatus(StrEnum):
    """Ergebnis einer Quelle oder aller Quellen."""

    PRESENT = "present"
    ABSENT = "absent"
    UNKNOWN = "unknown"


def source_status(
    source: Source,
    *,
    state: str | None,
    last_changed: datetime | None,
    now: datetime,
    ha_started: datetime | None = None,
) -> PresenceStatus:
    """Status einer Quelle zum Zeitpunkt ``now``."""
    if state in _UNKNOWN_STATES:
        return PresenceStatus.UNKNOWN

    if source.kind is SourceKind.HELPER:
        if state not in ("on", "off"):
            return PresenceStatus.UNKNOWN
        is_on = state == "on"
        return PresenceStatus.PRESENT if is_on == source.present_when_on else PresenceStatus.ABSENT

    if source.kind is SourceKind.TRACKER:
        if state == "home":
            return PresenceStatus.PRESENT
        minutes = source.absent_after_min if source.absent_after_min is not None else TRACKER_ABSENT_MIN
        if last_changed is not None and now - last_changed >= timedelta(minutes=minutes):
            return PresenceStatus.ABSENT
        return PresenceStatus.UNKNOWN

    # MOTION: dauerhaft „erkannt“ zählt als anwesend, abwesend erst N min nach dem letzten „erkannt“.
    if state == "on":
        return PresenceStatus.PRESENT
    if state != "off" or last_changed is None:
        return PresenceStatus.UNKNOWN
    minutes = source.absent_after_min if source.absent_after_min is not None else MOTION_ABSENT_MIN
    reference = last_changed
    if ha_started is not None and reference < ha_started:
        reference = ha_started  # frühestens N min nach einem HA-Start „ohne Erkennung“
    if now - reference >= timedelta(minutes=minutes):
        return PresenceStatus.ABSENT
    return PresenceStatus.UNKNOWN


def aggregate_presence(statuses: Iterable[PresenceStatus]) -> PresenceStatus:
    """Mindestens eine Quelle anwesend → da; alle abwesend → niemand da; sonst unklar."""
    items = list(statuses)
    if any(s is PresenceStatus.PRESENT for s in items):
        return PresenceStatus.PRESENT
    if items and all(s is PresenceStatus.ABSENT for s in items):
        return PresenceStatus.ABSENT
    return PresenceStatus.UNKNOWN
