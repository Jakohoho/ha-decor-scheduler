"""Planer: Fenster, Saison, Schaltmuster, Prüfkette (rein, ohne Home Assistant).

Verbindlich: Spezifikation v2.0, Abschnitte 4.3–4.8, 5.1, 5.2, 5.4, 5.6.
Alle Zeitpunkte sind UTC-aware ``datetime``; die Ortszeit kommt aus ``PlanContext.tz``.
Dieses Modul sendet nichts und kennt keine Entitäten – ``engine.py`` (Schritt 2)
setzt die Ereignistabelle 5.3 darauf auf.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from enum import StrEnum

from .dates import (
    MovableDate,
    Season,
    season_contains,
    season_instance,
    validate_season,
)
from .model import (
    BeforeEnd,
    EarlyEndSpec,
    EdgeSpec,
    FixedTime,
    Group,
    LightPoint,
    Member,
    Order,
    Override,
    PresenceConfig,
    PresenceMode,
    SunTime,
    Temporary,
    Window,
)
from .presence import PresenceStatus
from .timeutil import DetRng, local_date, resolve_local, seeded

SunFn = Callable[[date, str], datetime | None]
"""``sun(local_date, "sunrise"|"sunset")`` → Zeitpunkt (aware) oder None (kein Ereignis)."""

MAX_WINDOW = timedelta(hours=24)
MAX_OVERRIDE = timedelta(hours=48)
DAWN_OFFSET_MIN = 30


@dataclass(frozen=True, slots=True)
class PlanContext:
    """Ortsbezug und Zufalls-Salt der Installation."""

    tz: tzinfo
    sun: SunFn
    salt: str = ""
    _phases: dict[tuple[object, ...], tuple[datetime, datetime]] = field(
        default_factory=dict, init=False, repr=False, compare=False
    )


# --- Fenster ------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class ResolvedWindow:
    """Ein Fenster für einen Plan-Tag (Datum des Beginns); ``skipped`` nennt den Grund."""

    window_id: str
    day: date
    start: datetime | None
    end: datetime | None
    skipped: str | None = None


def _clamp(moment: datetime, spec: EdgeSpec, day: date, ctx: PlanContext) -> datetime:
    if spec.not_before is not None:
        moment = max(moment, resolve_local(day, spec.not_before, ctx.tz))
    if spec.not_after is not None:
        moment = min(moment, resolve_local(day, spec.not_after, ctx.tz))
    return moment


def resolve_edge(
    spec: EdgeSpec, day: date, ctx: PlanContext, jitter: timedelta = timedelta(0)
) -> tuple[datetime | None, str | None]:
    """Sonnenzeit → Versatz → frühestens/spätestens → Zufallsversatz (bleibt in den Klammern)."""
    ref = spec.ref
    if isinstance(ref, FixedTime):
        moment = resolve_local(day, ref.at, ctx.tz)
    else:
        event = ctx.sun(day, ref.event)
        if event is None:
            return None, "sun_event_missing"
        moment = event.astimezone(UTC) + timedelta(minutes=ref.offset_min)
    moment = _clamp(moment, spec, day, ctx)
    if jitter:
        moment = _clamp(moment + jitter, spec, day, ctx)
    return moment, None


def _jitter(group: Group, window: Window, day: date, edge: str, minutes: int, ctx: PlanContext) -> timedelta:
    if minutes <= 0:
        return timedelta(0)
    rng = seeded(ctx.salt, group.id, day, window.id, f"jitter_{edge}")
    return timedelta(minutes=rng.randint(-minutes, minutes))


def resolve_window(group: Group, window: Window, day: date, ctx: PlanContext) -> ResolvedWindow:
    """Fenster für den Plan-Tag ``day`` (Spezifikation 4.3 und 5.6 „Berechnung eines Fensters“)."""

    def skip(reason: str) -> ResolvedWindow:
        return ResolvedWindow(window.id, day, None, None, reason)

    if day.weekday() not in window.weekdays:
        return skip("weekday")
    if not season_contains(group.season, day):
        return skip("out_of_season")
    start_jitter = _jitter(group, window, day, "on", group.pattern.on.jitter_min, ctx)
    start, reason = resolve_edge(window.start, day, ctx, start_jitter)
    if start is None:
        return skip(reason or "sun_event_missing")
    end_day = day + timedelta(days=1) if window.end_next_day else day
    end_jitter = _jitter(group, window, day, "off", group.pattern.effective_off.jitter_min, ctx)
    end, reason = resolve_edge(window.end, end_day, ctx, end_jitter)
    if end is None:
        return skip(reason or "sun_event_missing")
    if end <= start:
        return skip("window_invalid" if window.end_next_day else "window_empty")
    if end - start > MAX_WINDOW:
        return skip("window_too_long")
    return ResolvedWindow(window.id, day, start, end)


def plan_day_windows(group: Group, day: date, ctx: PlanContext) -> list[ResolvedWindow]:
    """Alle Fenster des Plan-Tags inklusive entfallener (mit Grund) – Grundlage der Tagesvorschau."""
    return [resolve_window(group, w, day, ctx) for w in group.windows]


def _days_around(first: datetime, last: datetime, ctx: PlanContext) -> list[date]:
    d0 = local_date(first, ctx.tz) - timedelta(days=2)
    d1 = local_date(last, ctx.tz) + timedelta(days=1)
    return [d0 + timedelta(days=i) for i in range((d1 - d0).days + 1)]


# --- Teile, Stücke, vereinigte Intervalle -------------------------------------


@dataclass(frozen=True, slots=True)
class Piece:
    """Fenster eines Teils nach Abwahl und frühem Ende (vor dem Vereinigen)."""

    start: datetime
    end: datetime
    window_id: str
    day: date
    early: bool = False


@dataclass(frozen=True, slots=True)
class Span:
    """Vereinigtes Intervall eines Teils; nur seine äußeren Kanten sind Schaltpunkte."""

    start: datetime
    end: datetime
    window_ids: tuple[str, ...]
    first_id: str
    last_id: str
    day: date
    early_end: bool


def raw_early_end(spec: EarlyEndSpec, window: Window, resolved: ResolvedWindow, ctx: PlanContext) -> datetime | None:
    """Unbeschränkte Zielzeit eines frühen Endes (None, wenn nicht berechenbar)."""
    assert resolved.start is not None and resolved.end is not None
    if isinstance(spec, BeforeEnd):
        return resolved.end - timedelta(minutes=spec.minutes)
    candidate, _ = resolve_edge(spec, resolved.day, ctx)
    if candidate is None:
        return None
    if candidate <= resolved.start and window.end_next_day:
        candidate, _ = resolve_edge(spec, resolved.day + timedelta(days=1), ctx)
    return candidate


def _pieces(group: Group, part_id: str | None, resolved: Iterable[ResolvedWindow], ctx: PlanContext) -> list[Piece]:
    sub = group.rules(part_id)
    pieces: list[Piece] = []
    for rw in resolved:
        if rw.skipped is not None or rw.start is None or rw.end is None:
            continue
        window = group.window(rw.window_id)
        if window is None:
            continue
        end, early = rw.end, False
        if sub is not None:
            if rw.window_id in sub.excluded_windows:
                continue
            spec = sub.early_end.get(rw.window_id)
            if spec is not None:
                candidate = raw_early_end(spec, window, rw, ctx)
                if candidate is not None and candidate < end:  # nie später als das Gruppenende
                    end, early = candidate, True
            if end <= rw.start:
                continue  # endet vor dem Gruppenstart: Fenster der Untergruppe entfällt
        pieces.append(Piece(rw.start, end, rw.window_id, rw.day, early))
    return pieces


def _merge(pieces: Sequence[Piece]) -> list[Span]:
    spans: list[Span] = []
    for piece in sorted(pieces, key=lambda p: (p.start, p.end)):
        if spans and piece.start <= spans[-1].end:
            last = spans[-1]
            end, last_id, early = last.end, last.last_id, last.early_end
            if piece.end > end:
                end, last_id, early = piece.end, piece.window_id, piece.early
            elif piece.end == end:
                early = early and piece.early
            spans[-1] = Span(
                last.start, end, (*last.window_ids, piece.window_id), last.first_id, last_id, last.day, early
            )
        else:
            spans.append(
                Span(
                    piece.start, piece.end, (piece.window_id,), piece.window_id, piece.window_id, piece.day, piece.early
                )
            )
    return spans


def part_spans(group: Group, part_id: str | None, first: datetime, last: datetime, ctx: PlanContext) -> list[Span]:
    """Vereinigte Intervalle eines Teils (None = Hauptteil = alle Fenster der Gruppe) um [first, last]."""
    resolved: list[ResolvedWindow] = []
    for day in _days_around(first, last, ctx):
        resolved.extend(plan_day_windows(group, day, ctx))
    return _merge(_pieces(group, part_id, resolved, ctx))


def active_light_profile(
    group: Group,
    member: Member,
    now: datetime,
    ctx: PlanContext,
) -> tuple[Piece, tuple[LightPoint, ...]] | None:
    """When profiled windows overlap, the most recently started one wins."""
    windows = {w.id: w.light_profiles[member.id] for w in group.windows if member.id in w.light_profiles}
    if not windows:
        return None
    resolved = (rw for day in _days_around(now, now, ctx) for rw in plan_day_windows(group, day, ctx))
    piece = max(
        (
            p
            for p in _pieces(group, member.subgroup_id, resolved, ctx)
            if p.window_id in windows and p.start <= now < p.end
        ),
        key=lambda p: p.start,
        default=None,
    )
    return (piece, windows[piece.window_id]) if piece else None


def interpolate_light(points: tuple[LightPoint, ...], fraction: float) -> LightPoint:
    if len(points) == 1:
        return points[0]
    position = min(1.0, max(0.0, fraction)) * (len(points) - 1)
    left = min(int(position), len(points) - 2)
    a, b = points[left : left + 2]
    weight = position - left

    def lerp(x: float, y: float) -> float:
        return x + (y - x) * weight

    rgb = None
    if a.rgb is not None and b.rgb is not None:
        rgb = (lerp(a.rgb[0], b.rgb[0]), lerp(a.rgb[1], b.rgb[1]), lerp(a.rgb[2], b.rgb[2]))
    brightness = lerp(a.brightness, b.brightness) if a.brightness is not None and b.brightness is not None else None
    return LightPoint(brightness, rgb)


def _span_at(spans: Iterable[Span], moment: datetime) -> Span | None:
    return next((s for s in spans if s.start <= moment < s.end), None)


# --- Saison, Steuerung --------------------------------------------------------


@dataclass(frozen=True, slots=True)
class SeasonPhase:
    """Saisonphase: vom Beginn des ersten bis zum Ende des letzten Fensters des Saisonzeitraums."""

    active: bool
    start: datetime | None = None
    end: datetime | None = None
    next_start: datetime | None = None


def _phase_bounds(group: Group, first_day: date, last_day: date, ctx: PlanContext) -> tuple[datetime, datetime]:
    # Ort, Zeitzone, Sonne und Salt gehören zum Kontext. Lichtprofile und Namen
    # beeinflussen die Fenstergrenzen nicht; Entwürfe dürfen dieselbe Gruppen-ID haben.
    windows = tuple((w.id, w.start, w.end, w.end_next_day, w.weekdays) for w in group.windows)
    key = (
        group.id,
        first_day,
        last_day,
        group.season,
        windows,
        group.pattern.on.jitter_min,
        group.pattern.effective_off.jitter_min,
    )
    if (bounds := ctx._phases.get(key)) is not None:
        return bounds
    bounds = _compute_phase_bounds(group, first_day, last_day, ctx)
    if len(ctx._phases) >= 1024:
        del ctx._phases[next(iter(ctx._phases))]
    ctx._phases[key] = bounds
    return bounds


def _compute_phase_bounds(group: Group, first_day: date, last_day: date, ctx: PlanContext) -> tuple[datetime, datetime]:
    starts: list[datetime] = []
    ends: list[datetime] = []
    day = first_day
    while day <= last_day:
        for rw in plan_day_windows(group, day, ctx):
            if rw.skipped is None and rw.start is not None and rw.end is not None:
                starts.append(rw.start)
                ends.append(rw.end)
        day += timedelta(days=1)
    if starts:
        return min(starts), max(ends)
    # Keine einzige Fensterinstanz: ganze Kalendertage als Rückfall.
    return (
        resolve_local(first_day, _midnight(), ctx.tz),
        resolve_local(last_day + timedelta(days=1), _midnight(), ctx.tz),
    )


def _midnight() -> time:
    return time(0, 0)


def season_phase(group: Group, now: datetime, ctx: PlanContext) -> SeasonPhase:
    """Ist ``now`` in der Saisonphase? Ohne Saisonzeitraum immer."""
    season: Season | None = group.season
    if season is None:
        return SeasonPhase(True)
    today = local_date(now, ctx.tz)
    next_start: datetime | None = None
    for year in (today.year - 1, today.year, today.year + 1, today.year + 2):
        first_day, last_day = season_instance(season, year)
        if last_day + timedelta(days=2) < today:
            continue
        if first_day - timedelta(days=2) > today and next_start is not None:
            continue
        start, end = _phase_bounds(group, first_day, last_day, ctx)
        if start <= now < end:  # das letzte Fensterende selbst führt die Engine aus (_finish_seasons)
            return SeasonPhase(True, start, end)
        if start > now and (next_start is None or start < next_start):
            next_start = start
    return SeasonPhase(False, next_start=next_start)


@dataclass(frozen=True, slots=True)
class Control:
    """Wird die Gruppe/Untergruppe gerade gesteuert (5.1)?"""

    controlled: bool
    reason: str | None = None  # master_off | paused | paused_until | subgroup_paused | off_season
    until: datetime | None = None


def control_state(
    group: Group, part_id: str | None, now: datetime, ctx: PlanContext, *, master_enabled: bool = True
) -> Control:
    """Hauptschalter, Automatik (Gruppe/Untergruppe), Pause, Saisonphase – alles zugleich (UND)."""
    if not master_enabled:
        return Control(False, "master_off")
    if not group.automation_enabled:
        return Control(False, "paused")
    if group.paused_until is not None and now < group.paused_until:
        return Control(False, "paused_until", group.paused_until)
    sub = group.subgroup(part_id)
    if sub is not None and not sub.automation_enabled:
        return Control(False, "subgroup_paused")
    phase = season_phase(group, now, ctx)
    if not phase.active:
        return Control(False, "off_season", phase.next_start)
    return Control(True)


# --- Kanten (Schaltpunkte mit Schaltmuster) -----------------------------------


@dataclass(frozen=True, slots=True)
class Edge:
    """Ein geplanter Befehl für ein Gerät."""

    time: datetime
    member_id: str
    entity_id: str
    target: bool
    window_id: str
    name: str  # on | off | off~<untergruppen>
    step: int
    part_id: str | None = None


@dataclass(slots=True)
class _Event:
    target: bool
    time: datetime
    window_id: str
    day: date
    members: dict[str, datetime | None]  # Gerät -> Grenze, ab der der Schritt entfällt
    plain: bool = False
    early_parts: set[str] | None = None


def _stagger(group: Group, event: _Event, ctx: PlanContext) -> list[Edge]:
    pattern = group.pattern.on if event.target else group.pattern.effective_off
    ordered = [m for m in sorted(group.members, key=lambda m: (m.order, m.id)) if m.id in event.members]
    name = (
        "on"
        if event.target
        else ("off" if event.plain or not event.early_parts else "off~" + "+".join(sorted(event.early_parts)))
    )
    rng: DetRng = seeded(ctx.salt, group.id, event.day, event.window_id, name)
    if pattern.mode is Order.RANDOM:
        by_id = {m.id: m for m in ordered}
        sequence: list[Member] = [by_id[i] for i in rng.shuffled(sorted(by_id))]
    else:
        sequence = ordered
    if not event.target and group.pattern.reverse_off:
        sequence = list(reversed(sequence))
    edges: list[Edge] = []
    moment = event.time
    for step, member in enumerate(sequence):
        if step > 0 and pattern.mode is not Order.SIMULTANEOUS:
            moment += timedelta(seconds=rng.randint(pattern.interval.min_s, pattern.interval.max_s))
        limit = event.members[member.id]
        if limit is not None and moment >= limit:
            continue
        part = member.subgroup_id
        edges.append(Edge(moment, member.id, member.entity_id, event.target, event.window_id, name, step, part))
    return edges


def plan_edges(group: Group, start: datetime, end: datetime, ctx: PlanContext) -> list[Edge]:
    """Alle Befehle mit Zeit in [start, end), je Gerät, mit Schaltmuster (5.6: nur planmäßige Schaltpunkte).

    Mehrere Teile mit gleichem Schaltpunkt bilden ein Ereignis und laufen in der Reihenfolge der Gruppe mit.
    Einschaltschritte ab Fensterende entfallen; Ausschaltschritte ab dem nächsten Fensterbeginn desselben Geräts auch.
    """
    events: dict[tuple[bool, datetime, str], _Event] = {}
    for part, members in group.rule_parts():
        spans = part_spans(group, part, start - timedelta(days=1), end + timedelta(days=1), ctx)
        for i, span in enumerate(spans):
            next_start = spans[i + 1].start if i + 1 < len(spans) else None
            on = events.setdefault(
                (True, span.start, span.first_id), _Event(True, span.start, span.first_id, span.day, {})
            )
            off = events.setdefault(
                (False, span.end, span.last_id), _Event(False, span.end, span.last_id, span.day, {})
            )
            for m in members:
                on.members[m.id] = span.end
                off.members[m.id] = next_start
            if span.early_end and part is not None:
                off.early_parts = (off.early_parts or set()) | {part}
            else:
                off.plain = True
    result: list[Edge] = []
    for event in events.values():
        result.extend(e for e in _stagger(group, event, ctx) if start <= e.time < end)
    order = {m.id: (m.order, m.id) for m in group.members}
    result.sort(key=lambda e: (e.time, e.target, order[e.member_id]))  # gleiche Sekunde: Aus vor An
    return result


def next_edge(group: Group, after: datetime, ctx: PlanContext, horizon_days: int = 8) -> Edge | None:
    """Nächster Befehl nach ``after`` („Nächste Schaltung“)."""
    edges = plan_edges(group, after + timedelta(microseconds=1), after + timedelta(days=horizon_days), ctx)
    return edges[0] if edges else None


def next_switch_point(
    group: Group, part_id: str | None, after: datetime, ctx: PlanContext, horizon_days: int = 4
) -> datetime | None:
    """Nächste äußere Kante (Beginn oder Ende) des Teils nach ``after`` – ein „Schaltpunkt“."""
    spans = part_spans(group, part_id, after, after + timedelta(days=horizon_days), ctx)
    points = [p for s in spans for p in (s.start, s.end) if p > after]
    return min(points) if points else None


# --- Handbetrieb: Ablauf ------------------------------------------------------


def next_dawn(after: datetime, ctx: PlanContext) -> datetime | None:
    day = local_date(after, ctx.tz)
    for i in range(4):
        sunrise = ctx.sun(day + timedelta(days=i), "sunrise")
        if sunrise is not None:
            moment = sunrise.astimezone(UTC) + timedelta(minutes=DAWN_OFFSET_MIN)
            if moment > after:
                return moment
    return None


def override_until(
    group: Group,
    member_id: str,
    state: bool,
    since: datetime,
    ctx: PlanContext,
    *,
    dawn_rule: bool = True,
) -> tuple[datetime, str]:
    """Ende des Handbetriebs ab ``since`` und Grund (4.8).

    Nächster Schaltpunkt dieses Geräts, höchstens 48 h; von Hand außerhalb aller Fenster
    eingeschaltet: zusätzlich Tagesanbruch (Sonnenaufgang +30 min). Die Abwesenheits-Regel
    (Beginn der Abwesenheit) und „Automatik an“ beenden Handbetrieb in der Engine.
    """
    member = group.member(member_id)
    part = member.subgroup_id if member else None
    candidates: list[tuple[datetime, str]] = [(since + MAX_OVERRIDE, "max_48h")]
    point = next_switch_point(group, part, since, ctx)
    if point is not None:
        candidates.append((point, "switch_point"))
    if dawn_rule and state and _span_at(part_spans(group, part, since, since, ctx), since) is None:
        dawn = next_dawn(since, ctx)
        if dawn is not None:
            candidates.append((dawn, "dawn"))
    return min(candidates, key=lambda c: c[0])


# --- Prüfkette ----------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class MemberInputs:
    """Laufzeiteingaben für ein Gerät."""

    exists: bool = True
    temporary: Temporary | None = None
    override: Override | None = None
    master_enabled: bool = True
    presence: PresenceStatus = PresenceStatus.UNKNOWN


@dataclass(frozen=True, slots=True)
class Decision:
    """Soll und Grund (Spezifikation 5.2). ``target=None`` = nicht gesteuert / fehlt."""

    target: bool | None
    stage: int
    code: str
    until: datetime | None = None
    notes: tuple[str, ...] = ()
    extra: tuple[tuple[str, str], ...] = ()


def effective_presence(group: Group, member: Member) -> PresenceConfig:
    """Wirksame Anwesenheitseinstellung (Untergruppe: wie Gruppe / eigene / keine)."""
    sub = group.rules(member.subgroup_id)
    if sub is None or sub.presence_mode == "inherit":
        return group.presence
    if sub.presence_mode == "own" and sub.presence is not None:
        return sub.presence
    return PresenceConfig()


def early_off_time(config: PresenceConfig, span: Span, ctx: PlanContext) -> datetime | None:
    """Uhrzeit E im vereinigten Intervall (erste, die darin liegt; auch nach Mitternacht)."""
    if config.early_off_at is None:
        return None
    day = local_date(span.start, ctx.tz)
    last = local_date(span.end, ctx.tz)
    while day <= last:
        moment, _ = resolve_edge(config.early_off_at, day, ctx)
        if moment is not None and span.start <= moment < span.end:
            return moment
        day += timedelta(days=1)
    return None


def _not_in_window(group: Group, member: Member, now: datetime, ctx: PlanContext) -> Decision:
    sub = group.rules(member.subgroup_id)
    today = local_date(now, ctx.tz)
    if sub is not None:
        group_span = _span_at(part_spans(group, None, now, now, ctx), now)
        if group_span is not None:
            open_ids = [
                rw.window_id
                for d in (today - timedelta(days=1), today)
                for rw in plan_day_windows(group, d, ctx)
                if rw.skipped is None and rw.start is not None and rw.end is not None and rw.start <= now < rw.end
            ]
            if open_ids and all(i in sub.excluded_windows for i in open_ids):
                return Decision(False, 5, "window_excluded", extra=(("windows", ",".join(open_ids)),))
            return Decision(False, 6, "early_end", until=group_span.end)
    todays = plan_day_windows(group, today, ctx)
    if any(rw.skipped is None for rw in todays):
        return Decision(False, 5, "schedule")
    skipped = tuple((rw.window_id, rw.skipped or "") for rw in todays)
    return Decision(False, 5, "not_today", extra=skipped)


def decide(
    group: Group, member_id: str, now: datetime, ctx: PlanContext, inputs: MemberInputs | None = None
) -> Decision:
    """Prüfkette 5.2: die erste zutreffende Stufe liefert Soll und Grund.

    1 fehlt · 2 Vorübergehend · 3 nicht gesteuert · 4 Handbetrieb · 5 Zeitfenster ·
    6 Untergruppe früher aus · 7 Anwesenheit · 8 an.
    """
    inputs = inputs or MemberInputs()
    member = group.member(member_id)
    if member is None or not inputs.exists:
        return Decision(None, 1, "missing")
    temp = inputs.temporary
    if temp is not None and now < temp.until:
        return Decision(temp.state, 2, "temporary", until=temp.until)
    control = control_state(group, member.subgroup_id, now, ctx, master_enabled=inputs.master_enabled)
    if not control.controlled:
        return Decision(None, 3, "not_controlled", until=control.until, extra=(("reason", control.reason or ""),))
    ov = inputs.override
    if ov is not None and now < ov.until and now < ov.since + MAX_OVERRIDE:
        return Decision(
            ov.state, 4, "manual", until=ov.until, extra=(("source", ov.source), ("since", ov.since.isoformat()))
        )

    span = _span_at(part_spans(group, member.subgroup_id, now, now, ctx), now)
    if span is None:
        return _not_in_window(group, member, now, ctx)

    config = effective_presence(group, member)
    notes: tuple[str, ...] = ()
    if config.mode is PresenceMode.ONLY_WHEN_PRESENT:
        if inputs.presence is PresenceStatus.ABSENT:
            return Decision(False, 7, "away", until=span.end)
        if inputs.presence is PresenceStatus.UNKNOWN:
            notes = ("presence_unclear",)
    elif config.mode is PresenceMode.EARLY_OFF_WHEN_PRESENT:
        early = early_off_time(config, span, ctx)
        if early is None:
            notes = ("early_off_never_effective",)
        elif now >= early:
            if inputs.presence is PresenceStatus.PRESENT:
                return Decision(False, 7, "early_off_present", until=span.end, extra=(("since", early.isoformat()),))
            if inputs.presence is PresenceStatus.UNKNOWN:
                notes = ("presence_unclear",)
    return Decision(True, 8, "on_schedule", until=span.end, notes=notes)


# --- Gruppenstatus ------------------------------------------------------------


class GroupStatus(StrEnum):
    """Gruppenstatus (5.4), Vorrang von oben nach unten."""

    PROBLEM = "problem"
    PAUSED = "paused"
    OFF_SEASON = "off_season"
    TEMPORARY = "temporary"
    AWAY = "away"
    EARLY_OFF = "early_off"
    MANUAL_ON = "manual_on"
    MANUAL_OFF = "manual_off"
    PARTLY_MANUAL = "partly_manual"
    SWITCHING = "switching"
    ON_SCHEDULE = "on_schedule"
    OFF_SCHEDULE = "off_schedule"
    NOT_TODAY = "not_today"
    NO_DEVICES = "no_devices"


_PAUSE_REASONS = frozenset({"master_off", "paused", "paused_until", "subgroup_paused"})


def group_status(decisions: Sequence[Decision], *, problem: bool = False, switching: bool = False) -> GroupStatus:
    """Gruppenstatus aus den Geräte-Entscheidungen. ``problem``/``switching`` liefert die Engine."""
    if not decisions:
        return GroupStatus.NO_DEVICES
    if problem:
        return GroupStatus.PROBLEM
    reasons = [dict(d.extra).get("reason", "") for d in decisions if d.stage == 3]
    if len(reasons) == len(decisions):  # keines wird gesteuert
        if any(r in _PAUSE_REASONS for r in reasons):
            return GroupStatus.PAUSED
        return GroupStatus.OFF_SEASON
    codes = {d.code for d in decisions}
    if "temporary" in codes:
        return GroupStatus.TEMPORARY
    if "away" in codes:
        return GroupStatus.AWAY
    if "early_off_present" in codes:
        return GroupStatus.EARLY_OFF
    manual = [d for d in decisions if d.stage == 4]
    if manual:
        if len(manual) < len(decisions):
            return GroupStatus.PARTLY_MANUAL
        if all(d.target is True for d in manual):
            return GroupStatus.MANUAL_ON
        if all(d.target is False for d in manual):
            return GroupStatus.MANUAL_OFF
        return GroupStatus.PARTLY_MANUAL
    if switching:
        return GroupStatus.SWITCHING
    if any(d.target is True for d in decisions):
        return GroupStatus.ON_SCHEDULE
    if all(d.code == "not_today" for d in decisions if d.stage != 3):
        return GroupStatus.NOT_TODAY
    return GroupStatus.OFF_SCHEDULE


# --- Prüfung beim Speichern ---------------------------------------------------


@dataclass(frozen=True, slots=True)
class Issue:
    """Befund der Konfigurationsprüfung."""

    path: str
    code: str
    severity: str = "error"  # error | warning


def validate_group(group: Group, ctx: PlanContext, sample_year: int = 2026) -> list[Issue]:
    """Strukturprüfung plus Stichprobe (1. und 15. jedes Monats) für zeitabhängige Regeln."""
    issues: list[Issue] = []

    def check_edge(edge: EdgeSpec, path: str) -> None:
        if isinstance(edge.ref, FixedTime) and edge.ref.at.tzinfo is not None:
            issues.append(Issue(f"{path}.time", "invalid_time"))
        if isinstance(edge.ref, SunTime) and abs(edge.ref.offset_min) > 1440:
            issues.append(Issue(f"{path}.offset_min", "out_of_range"))
        for name, limit in (("not_before", edge.not_before), ("not_after", edge.not_after)):
            if limit is not None and limit.tzinfo is not None:
                issues.append(Issue(f"{path}.{name}", "invalid_time"))
                return
        if edge.not_before and edge.not_after and edge.not_before > edge.not_after:
            issues.append(Issue(path, "not_before_after_not_after"))

    def dup(ids: list[str], path: str) -> None:
        seen: set[str] = set()
        for i in ids:
            if i in seen:
                issues.append(Issue(path, f"duplicate_id:{i}"))
            seen.add(i)

    dup([w.id for w in group.windows], "windows")
    dup([s.id for s in group.subgroups], "subgroups")
    dup([m.id for m in group.members], "members")
    window_ids = {w.id for w in group.windows}
    sub_ids = {s.id for s in group.subgroups}
    for m in group.members:
        if m.subgroup_id is not None and m.subgroup_id not in sub_ids:
            issues.append(Issue(f"members.{m.id}.subgroup_id", "unknown_subgroup"))
    for w in group.windows:
        for mid in w.light_profiles:
            member = group.member(mid)
            path = f"windows.{w.id}.light_profiles.{mid}"
            if member is None:
                issues.append(Issue(path, "light_profile_unknown_member"))
            elif not member.entity_id.startswith("light."):
                issues.append(Issue(path, "light_profile_needs_light"))
        if not w.weekdays or not w.weekdays <= frozenset(range(7)):
            issues.append(Issue(f"windows.{w.id}.weekdays", "invalid_weekdays"))
        for name, edge in (("start", w.start), ("end", w.end)):
            check_edge(edge, f"windows.{w.id}.{name}")
    if group.season is not None:
        for name, date_spec in (("start", group.season.start), ("end", group.season.end)):
            if isinstance(date_spec, MovableDate) and abs(date_spec.offset_days) > 366:
                issues.append(Issue(f"season.{name}.offset_days", "out_of_range"))
        issues.extend(
            Issue("season", code) for code in validate_season(group.season) if not code.endswith(":offset_too_large")
        )
    for name, step in (("on", group.pattern.on), ("off", group.pattern.effective_off)):
        if step.interval.min_s < 0 or step.interval.max_s < step.interval.min_s:
            issues.append(Issue(f"pattern.{name}.interval", "invalid_interval"))
        if max(step.interval.min_s, step.interval.max_s) > 86400:
            issues.append(Issue(f"pattern.{name}.interval", "out_of_range"))
        if step.jitter_min > 1440:
            issues.append(Issue(f"pattern.{name}.jitter_min", "out_of_range"))
        if step.jitter_min < 0:
            issues.append(Issue(f"pattern.{name}.jitter_min", "negative_jitter"))

    def check_presence(config: PresenceConfig, path: str, *, active: bool = True) -> None:
        if config.early_off_at is not None:
            check_edge(config.early_off_at, f"{path}.early_off_at")
        for idx, source in enumerate(config.sources):
            if source.absent_after_min is not None and source.absent_after_min > 527040:
                issues.append(Issue(f"{path}.sources.{idx}.absent_after_min", "out_of_range"))
        if not active:
            return
        if config.mode is not PresenceMode.NONE and not config.sources:
            issues.append(Issue(path, "presence_without_source"))
        if config.mode is PresenceMode.EARLY_OFF_WHEN_PRESENT and config.early_off_at is None:
            issues.append(Issue(path, "early_off_without_time"))

    check_presence(group.presence, "presence")
    for s in group.subgroups:
        if s.presence is not None:
            # Ruhende Regeln dürfen unvollständig sein; beim Wiedereinschalten wird alles geprüft
            check_presence(
                s.presence, f"subgroups.{s.id}.presence", active=s.presence_mode == "own" and s.rules_enabled
            )
        for wid, spec_end in s.early_end.items():
            early_path = f"subgroups.{s.id}.early_end.{wid}"
            if isinstance(spec_end, BeforeEnd):
                if spec_end.minutes > 1440:
                    issues.append(Issue(f"{early_path}.minutes", "out_of_range"))
            else:
                check_edge(spec_end, early_path)
        for wid in (*s.excluded_windows, *s.early_end):
            if wid not in window_ids:
                issues.append(Issue(f"subgroups.{s.id}", f"unknown_window:{wid}"))

    if issues:
        return issues
    samples = [date(sample_year, m, d) for m in range(1, 13) for d in (1, 15)]
    ever_valid = {w.id: False for w in group.windows}
    for day in samples:
        for rw in plan_day_windows(group, day, ctx):
            if rw.skipped is None:
                ever_valid[rw.window_id] = True
    if group.season is None:
        for wid, ok in ever_valid.items():
            if not ok:
                issues.append(Issue(f"windows.{wid}", "window_never_valid", "warning"))
    active_rules = [s for s in group.subgroups if s.rules_enabled]
    for s in active_rules:
        for wid, spec in s.early_end.items():
            window = group.window(wid)
            assert window is not None
            for day in samples:
                rw = resolve_window(group, window, day, ctx)
                if rw.skipped is None and rw.end is not None:
                    raw = raw_early_end(spec, window, rw, ctx)
                    if raw is not None and raw > rw.end:
                        issues.append(Issue(f"subgroups.{s.id}.early_end.{wid}", "early_end_later_than_group"))
                        break
    for cfg, path in [
        (group.presence, "presence"),
        *((s.presence, f"subgroups.{s.id}.presence") for s in active_rules if s.presence_mode == "own" and s.presence),
    ]:
        if cfg is not None and cfg.mode is PresenceMode.EARLY_OFF_WHEN_PRESENT:
            hit = False
            for day in samples:
                spans = part_spans(
                    group, None, resolve_local(day, _midnight(), ctx.tz), resolve_local(day, _midnight(), ctx.tz), ctx
                )
                if any(early_off_time(cfg, sp, ctx) for sp in spans):
                    hit = True
                    break
            if not hit:
                issues.append(Issue(path, "early_off_never_effective", "warning"))
    return issues
