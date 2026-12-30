"""Konfigurationsmodell des Planers (rein, ohne Home Assistant).

Spiegelt das Datenmodell der Spezifikation Abschnitt 10 (Gruppe, Fenster,
Muster, Anwesenheit, Untergruppen, Geräte) als unveränderliche Dataclasses.
Die Abbildung auf den Store (JSON) folgt in Schritt 2.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from datetime import datetime, time
from enum import StrEnum
from typing import Literal

from .dates import FixedDate, MovableDate, Season

ALL_WEEKDAYS: frozenset[int] = frozenset(range(7))  # Montag = 0


class Occasion(StrEnum):
    """Anlässe (Spezifikation 4.2)."""

    CHRISTMAS = "weihnachten"
    WINTER = "winter"
    CARNIVAL = "fasching"
    EASTER = "ostern"
    SPRING = "fruehling"
    SUMMER = "sommer"
    AUTUMN = "herbst"
    HALLOWEEN = "halloween"
    PARTY = "feier"
    ALL_YEAR = "ganzjaehrig"
    OTHER = "sonstiges"


# Saisonvorschläge der Spezifikation 4.2 – nur Vorschläge, nie automatisch gesetzt.
OCCASION_SEASON_PRESETS: Mapping[Occasion, Season | None] = {
    Occasion.CHRISTMAS: Season(MovableDate("advent_1", 0), FixedDate(1, 6)),
    Occasion.WINTER: Season(FixedDate(12, 1), FixedDate(2, 28)),
    Occasion.CARNIVAL: Season(MovableDate("easter_sunday", -52), MovableDate("easter_sunday", -46)),
    Occasion.EASTER: Season(MovableDate("easter_sunday", -14), MovableDate("easter_sunday", 1)),
    Occasion.SPRING: Season(FixedDate(3, 20), FixedDate(5, 31)),
    Occasion.SUMMER: Season(FixedDate(6, 1), FixedDate(8, 31)),
    Occasion.AUTUMN: Season(FixedDate(9, 1), FixedDate(11, 30)),
    Occasion.HALLOWEEN: Season(FixedDate(10, 15), FixedDate(11, 1)),
    Occasion.PARTY: None,
    Occasion.ALL_YEAR: None,
    Occasion.OTHER: None,
}


# --- Zeitangaben --------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class FixedTime:
    """Feste lokale Uhrzeit."""

    at: time


@dataclass(frozen=True, slots=True)
class SunTime:
    """Sonnenaufgang/-untergang ± Minuten."""

    event: Literal["sunrise", "sunset"]
    offset_min: int = 0


@dataclass(frozen=True, slots=True)
class EdgeSpec:
    """Start oder Ende eines Fensters; optional frühestens/spätestens (nur Sonnenzeiten sinnvoll)."""

    ref: FixedTime | SunTime
    not_before: time | None = None
    not_after: time | None = None


@dataclass(frozen=True, slots=True)
class BeforeEnd:
    """Früher aus: N Minuten vor dem Gruppenende."""

    minutes: int


EarlyEndSpec = EdgeSpec | BeforeEnd


@dataclass(frozen=True, slots=True)
class LightPoint:
    brightness: float | None = None  # Prozent
    rgb: tuple[float, float, float] | None = None


@dataclass(frozen=True, slots=True)
class Window:
    """Zeitfenster; ein Fenster gehört zum Datum seines Beginns."""

    id: str
    start: EdgeSpec
    end: EdgeSpec
    end_next_day: bool = False
    weekdays: frozenset[int] = ALL_WEEKDAYS
    label: str = ""
    light_profiles: Mapping[str, tuple[LightPoint, ...]] = field(default_factory=dict)


# --- Schaltmuster -------------------------------------------------------------


class Order(StrEnum):
    """Schaltreihenfolge."""

    SIMULTANEOUS = "simultaneous"
    SEQUENTIAL = "sequential"
    RANDOM = "random"


@dataclass(frozen=True, slots=True)
class Interval:
    """Abstand in Sekunden: fest (min == max) oder zufällig zwischen min und max."""

    min_s: int = 0
    max_s: int = 0

    @classmethod
    def fixed(cls, seconds: int) -> Interval:
        return cls(seconds, seconds)

    @classmethod
    def between(cls, low: int, high: int) -> Interval:
        return cls(low, high)


@dataclass(frozen=True, slots=True)
class StepPattern:
    """Muster für Ein oder Aus."""

    mode: Order = Order.SIMULTANEOUS
    interval: Interval = Interval()
    jitter_min: int = 0  # Zufallsversatz der Fensterkante ± N min, täglich neu


@dataclass(frozen=True, slots=True)
class Pattern:
    """Schaltmuster der Gruppe. ``off=None`` bedeutet „wie Ein“."""

    on: StepPattern = StepPattern()
    off: StepPattern | None = None
    reverse_off: bool = False

    @property
    def effective_off(self) -> StepPattern:
        return self.off if self.off is not None else self.on


# --- Anwesenheit --------------------------------------------------------------


class PresenceMode(StrEnum):
    """Anwesenheitsmodus (Spezifikation 4.6)."""

    NONE = "none"
    ONLY_WHEN_PRESENT = "only_when_present"
    EARLY_OFF_WHEN_PRESENT = "early_off_when_present"


class SourceKind(StrEnum):
    """Art einer Anwesenheitsquelle."""

    TRACKER = "tracker"  # person / device_tracker
    MOTION = "motion"  # Bewegungs-/Präsenzmelder
    HELPER = "helper"  # input_boolean / binary_sensor / schedule


@dataclass(frozen=True, slots=True)
class Source:
    """Anwesenheitsquelle."""

    entity_id: str
    kind: SourceKind
    absent_after_min: int | None = None  # None = Standard der Art (Tracker 10, Melder 90)
    present_when_on: bool = True  # nur Helfer: welcher Zustand „da“ bedeutet


@dataclass(frozen=True, slots=True)
class PresenceConfig:
    """Anwesenheitseinstellung einer Gruppe oder Untergruppe."""

    mode: PresenceMode = PresenceMode.NONE
    early_off_at: EdgeSpec | None = None  # Uhrzeit E
    sources: tuple[Source, ...] = ()


# --- Gruppe -------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Member:
    """Gerät in einer Gruppe; ``subgroup_id=None`` = Hauptteil."""

    id: str
    entity_id: str
    decor_name: str = ""
    subgroup_id: str | None = None
    order: int = 0


@dataclass(frozen=True, slots=True)
class Subgroup:
    """Untergruppe: erbt Fenster, Saison und Muster; kann nur einschränken."""

    id: str
    name: str = ""
    automation_enabled: bool = True
    excluded_windows: frozenset[str] = frozenset()
    early_end: Mapping[str, EarlyEndSpec] = field(default_factory=dict)
    presence_mode: Literal["inherit", "own", "none"] = "inherit"
    presence: PresenceConfig | None = None
    rules_enabled: bool = True  # False: eigene Regeln ruhen, die Geräte laufen wie der Hauptteil


@dataclass(frozen=True, slots=True)
class Group:
    """Gerätegruppe mit Zeitplan."""

    id: str
    name: str = ""
    occasion: Occasion = Occasion.OTHER
    windows: tuple[Window, ...] = ()
    season: Season | None = None
    pattern: Pattern = Pattern()
    presence: PresenceConfig = PresenceConfig()
    subgroups: tuple[Subgroup, ...] = ()
    members: tuple[Member, ...] = ()
    automation_enabled: bool = True
    paused_until: datetime | None = None

    def window(self, window_id: str) -> Window | None:
        return next((w for w in self.windows if w.id == window_id), None)

    def subgroup(self, subgroup_id: str | None) -> Subgroup | None:
        if subgroup_id is None:
            return None
        return next((s for s in self.subgroups if s.id == subgroup_id), None)

    def rules(self, part_id: str | None) -> Subgroup | None:
        """Untergruppe, deren eigene Regeln gelten (None = Regeln des Hauptteils)."""
        sub = self.subgroup(part_id)
        return sub if sub is not None and sub.rules_enabled else None

    def active_presence(self) -> list[PresenceConfig]:
        """Anwesenheitseinstellungen, die gerade gelten (ohne abgewählte und ruhende)."""
        own = [s.presence for s in self.subgroups if s.rules_enabled and s.presence_mode == "own" and s.presence]
        return [c for c in (self.presence, *own) if c.mode is not PresenceMode.NONE]

    def rule_parts(self) -> list[tuple[str | None, list[Member]]]:
        """Teile mit gemeinsamen Regeln: Hauptgruppe samt Untergruppen mit ruhenden Regeln, dann die übrigen."""
        ordered = sorted(self.members, key=lambda m: (m.order, m.id))
        ruled = [s.id for s in self.subgroups if s.rules_enabled]
        parts: list[tuple[str | None, list[Member]]] = [
            (None, [m for m in ordered if self.rules(m.subgroup_id) is None])
        ]
        parts += [(sid, [m for m in ordered if m.subgroup_id == sid]) for sid in ruled]
        return [(part, members) for part, members in parts if members]

    def member(self, member_id: str) -> Member | None:
        return next((m for m in self.members if m.id == member_id), None)

    def part_members(self, part_id: str | None) -> list[Member]:
        """Geräte eines Teils (None = Hauptteil), in Gruppenreihenfolge."""
        found = [m for m in self.members if m.subgroup_id == part_id]
        return sorted(found, key=lambda m: (m.order, m.id))


# --- Laufzeitzustand (Eingaben der Prüfkette) --------------------------------


@dataclass(frozen=True, slots=True)
class Temporary:
    """„Vorübergehend an/aus“ (direkter Befehl mit Ablaufzeit)."""

    state: bool
    until: datetime
    user_id: str | None = None


@dataclass(frozen=True, slots=True)
class Override:
    """Handbetrieb: gespeichert wird der Handzustand."""

    state: bool
    since: datetime
    until: datetime
    source: str = ""
    user_id: str | None = None


def with_members(group: Group, members: tuple[Member, ...]) -> Group:
    """Keep window profiles only for retained light slots."""
    light_ids = {m.id for m in members if m.entity_id.startswith("light.")}
    windows = tuple(
        replace(w, light_profiles={mid: p for mid, p in w.light_profiles.items() if mid in light_ids})
        if w.light_profiles.keys() - light_ids
        else w
        for w in group.windows
    )
    return replace(group, members=members, windows=windows)
