"""Engine: Ereignistabelle 5.3 auf dem Planer (rein, ohne Home Assistant, ohne I/O).

Sans-IO: Die Engine bekommt Ereignisse (``tick``, ``device_changed``, ``source_changed``, direkte
Befehle, Konfigurationsänderungen) mit ``now`` und gibt **Befehle** (``Command``) zurück. Sie sendet
nichts selbst; der spätere HA-Adapter führt die Befehle aus und meldet Zustandsänderungen zurück.
``next_wakeup`` nennt den nächsten Zeitpunkt, zu dem ``tick`` aufgerufen werden muss.

Verbindlich: Spezifikation v2.0, Abschnitte 4.4, 4.7–4.11, 4.14, 5.1, 5.3, 5.6.
Nie periodisch durchsetzen: Es wird nur bei Ereignissen abgeglichen.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass, field, replace
from datetime import datetime, timedelta
from typing import Literal

from .model import (
    Group,
    Member,
    Occasion,
    Override,
    PresenceMode,
    Temporary,
    with_members,
)
from .planner import (
    Decision,
    Edge,
    GroupStatus,
    MemberInputs,
    PlanContext,
    _Event,
    _stagger,
    control_state,
    decide,
    early_off_time,
    effective_presence,
    group_status,
    next_edge,
    override_until,
    part_spans,
    plan_edges,
    season_phase,
)
from .presence import PresenceStatus, aggregate_presence, source_status
from .timeutil import DetRng

Key = tuple[str, str]  # (Gruppen-ID, Geräte-ID)
_ON_OFF = ("on", "off")
_MICRO = timedelta(microseconds=1)
_SHORT_STOP = timedelta(minutes=15)  # so lange darf ein Bewegungsmelder unbeobachtet sein, ohne neu zu zählen
_REPORT_PAUSE = timedelta(minutes=5)  # höchstens so oft gilt ein Wechsel desselben Geräts als Berichtigung
_NO_DATA = (None, "unknown", "unavailable")


def _is_tracker(entity_id: str) -> bool:
    return entity_id.split(".", 1)[0] in ("person", "device_tracker")


def _away(state: str | None) -> bool:
    return state != "home" and state not in _NO_DATA


class ConflictError(ValueError):
    """Ein Gerät würde in mehr als einer aktiven Gruppe stecken (4.2)."""


@dataclass(frozen=True, slots=True)
class Settings:
    """Globale Werte (Spezifikation 8.1 „Einstellungen“, 4.4, 4.14)."""

    dawn_rule: bool = True
    echo_s: int = 45
    settle_s: int = 60
    debounce_s: int = 3
    report_s: int = 5  # so lange nach Start oder Rückkehr berichtigt ein Gerät nur seinen Zustand
    retry_wait_s: tuple[int, ...] = (10, 60, 60)  # nach Versuch 0, 1, 2; danach „fehlgeschlagen“
    funk_min_ms: int = 150
    funk_max_ms: int = 300


@dataclass(frozen=True, slots=True)
class ContextInfo:
    """Context der Zustandsänderung (HA: ``state.context``)."""

    id: str | None = None
    parent_id: str | None = None
    user_id: str | None = None
    service: bool = False  # stammt aus einem Dienstaufruf (Automation mit Start- oder Zeitauslöser: kein parent_id)


@dataclass(slots=True)
class Command:
    """Ein Schaltbefehl an ein Gerät. ``delay_ms`` = Funknetz-Staffel (150–300 ms Abstand)."""

    entity_id: str
    target: bool
    group_id: str
    member_id: str
    reason: str
    ctx_id: str
    issued_at: datetime
    attempt: int = 0
    delay_ms: int = 0
    direct: bool = False


@dataclass(frozen=True, slots=True)
class LogEntry:
    """Verlaufseintrag (5.5), auch „übersprungen“."""

    time: datetime
    kind: str
    group_id: str = ""
    member_id: str = ""
    detail: str = ""


@dataclass(slots=True)
class _Pending:
    cmd: Command
    due: datetime
    confirmed: bool = False
    retry: bool = True


@dataclass(frozen=True, slots=True)
class _TempEntry:
    temp: Temporary
    restore: bool | None  # Zustand vor dem Befehl (für ungesteuerte Gruppen)


@dataclass(slots=True)
class DeviceView:
    """Letzter bekannter Zustand eines Geräts."""

    state: str | None = None  # on | off | unavailable | unknown | None (nie gesehen)
    exists: bool = True

    @property
    def available(self) -> bool:
        return self.exists and self.state in _ON_OFF

    @property
    def on(self) -> bool | None:
        return None if self.state not in _ON_OFF else self.state == "on"


@dataclass(slots=True)
class SourceView:
    """Letzter Zustand einer Anwesenheitsquelle."""

    state: str | None
    last_changed: datetime | None
    resumed: bool = False  # zählt über einen Neustart hinweg weiter


@dataclass(frozen=True, slots=True)
class StoppedSource:
    """Letzter bekannter Stand einer Anwesenheitsquelle vor dem Beenden."""

    state: str
    since: datetime
    seen: datetime  # bis hierhin beobachtet


@dataclass(frozen=True, slots=True)
class StopState:
    """Anwesenheit beim geordneten Beenden. Ohne sie wäre nach jedem Neustart unklar, seit wann niemand da ist."""

    sources: dict[str, StoppedSource] = field(default_factory=dict)
    present: dict[Key, datetime] = field(default_factory=dict)  # Gerät → bis wann sicher jemand da war


@dataclass(frozen=True, slots=True)
class RuntimeState:
    """Laufzeitzustand für den Store (überlebt Neustarts)."""

    master_enabled: bool = True
    overrides: dict[Key, Override] = field(default_factory=dict)
    override_reasons: dict[Key, str] = field(default_factory=dict)
    temporaries: dict[Key, tuple[Temporary, bool | None]] = field(default_factory=dict)
    # Saisonphase, deren letztes Fensterende noch nicht ausgeführt ist (5.1 „ausgeführtes Ende“): Gruppe → Ende
    season_end_pending: dict[str, datetime] = field(default_factory=dict)
    stopped: StopState | None = None  # nur nach geordnetem Beenden, nach einem Absturz unbekannt


@dataclass(frozen=True, slots=True)
class PreviewChange:
    """Ein Gerät, das eine Konfigurationsübernahme sofort schalten würde (Vorschau)."""

    group_id: str
    member_id: str
    entity_id: str
    target: bool
    code: str


@dataclass(frozen=True, slots=True)
class ReleaseResult:
    """Ergebnis je Gerät bei Abgabe mit „jetzt ausschalten“ (einmalig, 4.11)."""

    entity_id: str
    result: Literal["sent", "already_off", "not_reached"]


class Engine:
    """Ereignissteuerung der Gruppen einer Installation."""

    def __init__(
        self,
        ctx: PlanContext,
        settings: Settings | None = None,
        runtime: RuntimeState | None = None,
        new_ctx_id: Callable[[], str] | None = None,
    ) -> None:
        self.ctx = ctx
        self._new_ctx_id = new_ctx_id
        self.settings = settings or Settings()
        self.groups: dict[str, Group] = {}
        self.archived: dict[str, Group] = {}
        runtime = runtime or RuntimeState()
        self.master = runtime.master_enabled
        self.overrides: dict[Key, Override] = dict(runtime.overrides)
        self._ov_reason: dict[Key, str] = dict(runtime.override_reasons)
        self.temps: dict[Key, _TempEntry] = {k: _TempEntry(t, r) for k, (t, r) in runtime.temporaries.items()}
        self.season_end_pending: dict[str, datetime] = dict(runtime.season_end_pending)
        self.devices: dict[str, DeviceView] = {}
        self.sources: dict[str, SourceView] = {}
        self.pending: dict[str, _Pending] = {}
        self._releases: dict[str, str] = {}  # Abgabe überlebt das Entfernen des Mitglieds, keinen Folgebefehl
        self.failed: set[str] = set()
        self.log: list[LogEntry] = []
        self._log_new = 0
        self.cursor: datetime | None = None
        self.started_at: datetime | None = None
        self._reloaded = False
        self._settle_at: datetime | None = None
        self._own_ctx: dict[str, datetime] = {}
        self._sent: dict[str, list[tuple[bool, datetime]]] = {}
        self._debounce: dict[str, tuple[bool, datetime, bool]] = {}  # Zustand, seit, Berichtigung?
        self._returned: dict[str, datetime] = {}  # letzte Rückkehr eines Geräts aus „nicht erreichbar“
        self._corrected: dict[str, datetime] = {}  # letzte Berichtigung außerhalb der Beruhigungszeit
        stopped = runtime.stopped or StopState()
        self._unseen = dict(stopped.sources)  # Quellen, die sich seit dem Start noch nicht gemeldet haben
        self._was_present = dict(stopped.present)  # bis wann vor dem Start jemand da war, solange nichts Neues bekannt
        self._last_presence: dict[Key, PresenceStatus] = {}
        self._last_certain: dict[Key, PresenceStatus] = {}  # letzter sicherer Status (ohne UNKNOWN), 4.8
        self._left: dict[Key, datetime] = {}  # Ende des letzten „da“
        self._last_controlled: dict[Key, bool] = {}
        self._counter = 0
        self._batch = 0

    # ------------------------------------------------------------------ Hilfen

    def _log(self, now: datetime, kind: str, key: Key | None = None, detail: str = "") -> None:
        gid, mid = key if key else ("", "")
        self.log.append(LogEntry(now, kind, gid, mid, detail))
        self._log_new += 1
        del self.log[:-2000]

    def log_event(self, now: datetime, kind: str, group_id: str = "", detail: str = "") -> None:
        """Verlaufseintrag von außen (z. B. Konfigurationsänderung mit Urheber)."""
        self._log(now, kind, (group_id, "") if group_id else None, detail)

    def take_log(self) -> list[LogEntry]:
        """Neue Verlaufseinträge seit dem letzten Aufruf (für Speicher und Anzeige)."""
        count = min(self._log_new, len(self.log))
        self._log_new = 0
        return self.log[len(self.log) - count :] if count else []

    def kinds(self, kind: str) -> list[LogEntry]:
        return [e for e in self.log if e.kind == kind]

    def runtime_state(self, stopped_at: datetime | None = None) -> RuntimeState:
        """Laufzeitzustand zum Speichern; beim geordneten Beenden (``stopped_at``) samt Anwesenheit."""
        return RuntimeState(
            self.master,
            dict(self.overrides),
            dict(self._ov_reason),
            {k: (t.temp, t.restore) for k, t in self.temps.items()},
            dict(self.season_end_pending),
            self._stop_state(stopped_at) if stopped_at else None,
        )

    def _stop_state(self, now: datetime) -> StopState:
        sources = dict(self._unseen) if self._just_started(now) else {}  # noch nicht zurück: Stand von davor
        for entity_id, view in self.sources.items():
            if view.state is not None and view.state not in _NO_DATA and view.last_changed is not None:
                since = view.last_changed
                if not _is_tracker(entity_id) and not view.resumed and self.started_at is not None:
                    since = max(since, self.started_at)  # davor hat niemand zugesehen
                sources[entity_id] = StoppedSource(view.state, min(since, now), now)
        present = dict(self._was_present)
        for key, certain in self._last_certain.items():
            # Der erste Wert eines Helfers nach dem Start kann falsch sein (Template, dessen Quellen noch fehlen) und
            # soll Hand-an nicht beenden. Tracker und Melder haben dafür ihre Wartezeit.
            if certain is PresenceStatus.PRESENT and not self._helper(key):
                here = self._last_presence.get(key) is PresenceStatus.PRESENT
                if (until := now if here else self._left.get(key)) is not None:
                    present[key] = until
        return StopState(sources, present)

    def _helper(self, key: Key) -> bool:
        found = self._member(key)
        return found is not None and any(s.kind.value == "helper" for s in effective_presence(*found).sources)

    def _keys(self, group: Group) -> list[Key]:
        return [(group.id, m.id) for m in sorted(group.members, key=lambda m: (m.order, m.id))]

    def _all_keys(self) -> list[Key]:
        return [k for g in self.groups.values() for k in self._keys(g)]

    def _member(self, key: Key) -> tuple[Group, Member] | None:
        group = self.groups.get(key[0])
        member = group.member(key[1]) if group else None
        return (group, member) if group and member else None

    def _key_of(self, entity_id: str) -> Key | None:
        for g in self.groups.values():
            for m in g.members:
                if m.entity_id == entity_id:
                    return (g.id, m.id)
        return None

    def _controlled(self, group: Group, member: Member, now: datetime) -> bool:
        return control_state(group, member.subgroup_id, now, self.ctx, master_enabled=self.master).controlled

    def _presence(self, group: Group, member: Member, now: datetime) -> PresenceStatus:
        cfg = effective_presence(group, member)
        if cfg.mode is PresenceMode.NONE:
            return PresenceStatus.UNKNOWN
        statuses: list[PresenceStatus] = []
        for s in cfg.sources:
            view = self.sources.get(s.entity_id)
            statuses.append(
                source_status(
                    s,
                    state=view.state if view else None,
                    last_changed=view.last_changed if view else None,
                    now=now,
                    ha_started=None if view and view.resumed else self.started_at,
                )
            )
        return aggregate_presence(statuses)

    def _inputs(self, key: Key, group: Group, member: Member, now: datetime) -> MemberInputs:
        view = self.devices.get(member.entity_id)
        entry = self.temps.get(key)
        return MemberInputs(
            exists=view.exists if view else True,
            temporary=entry.temp if entry else None,
            override=self.overrides.get(key),
            master_enabled=self.master,
            presence=self._presence(group, member, now),
        )

    def decision(self, group_id: str, member_id: str, now: datetime) -> Decision:
        """Prüfkette jetzt (5.2) für ein Gerät."""
        key = (group_id, member_id)
        found = self._member(key)
        if found is None:
            return Decision(None, 1, "missing")
        group, member = found
        return decide(group, member_id, now, self.ctx, self._inputs(key, group, member, now))

    def member_presence(self, group_id: str, member_id: str, now: datetime) -> PresenceStatus | None:
        """Anwesenheit, wie sie die Prüfkette für das Gerät sieht (Stufe 7)."""
        found = self._member((group_id, member_id))
        return self._presence(found[0], found[1], now) if found else None

    def group_status(self, group_id: str, now: datetime) -> GroupStatus:
        group = self.groups[group_id]
        decisions = [self.decision(group_id, m.id, now) for m in group.members]
        entities = {m.entity_id for m in group.members}
        problem = bool(entities) and entities <= self.failed
        edges = plan_edges(group, now - timedelta(hours=6), now + timedelta(hours=6), self.ctx)
        switching = any(
            not p.confirmed and p.cmd.entity_id in entities and not p.cmd.direct for p in self.pending.values()
        ) or any(self._stagger_waiting(group, m, now, edges) for m in group.members)
        return group_status(decisions, problem=problem, switching=switching)

    def _finalize(self, out: list[Command]) -> list[Command]:
        """Funknetz schonen: 150–300 ms Abstand zwischen den Befehlen eines Aufrufs."""
        rng = DetRng(self.ctx.salt, "funk", self._batch)
        self._batch += 1
        delay = 0
        for i, cmd in enumerate(out):
            if i > 0:
                delay += rng.randint(self.settings.funk_min_ms, self.settings.funk_max_ms)
            if (pending := self.pending.get(cmd.entity_id)) is not None and pending.cmd is cmd:
                pending.due += timedelta(milliseconds=delay - cmd.delay_ms)
            cmd.delay_ms = delay
        return out

    # ----------------------------------------------------------------- Senden

    def _issue(
        self,
        key: Key,
        target: bool,
        now: datetime,
        out: list[Command],
        reason: str,
        *,
        direct: bool = False,
        retry: bool = True,
        attempt: int = 0,
    ) -> None:
        found = self._member(key)
        if found is None:
            return
        _, member = found
        self._counter += 1
        ctx_id = self._new_ctx_id() if self._new_ctx_id else f"decor-{self._counter:06d}"
        self._own_ctx[ctx_id] = now
        cmd = Command(member.entity_id, target, key[0], key[1], reason, ctx_id, now, attempt, 0, direct)
        wait = self.settings.retry_wait_s[min(attempt, len(self.settings.retry_wait_s) - 1)]
        self.pending[member.entity_id] = _Pending(cmd, now + timedelta(seconds=wait), retry=retry)
        if reason == "release":
            self._releases[member.entity_id] = ctx_id
        else:
            self._releases.pop(member.entity_id, None)
        self._debounce.pop(member.entity_id, None)
        out.append(cmd)
        self._log(now, "command", key, f"{'on' if target else 'off'}:{reason}")

    def mark_sent(self, cmd: Command) -> None:
        """Erst versendete Befehle können ein Echo ohne Context auslösen."""
        self._sent.setdefault(cmd.entity_id, []).append((cmd.target, cmd.issued_at))

    def _ensure(
        self, key: Key, target: bool, now: datetime, out: list[Command], reason: str, *, direct: bool = False
    ) -> bool:
        """Gerät auf ``target`` bringen, wenn nötig. True = Befehl erzeugt."""
        found = self._member(key)
        if found is None:
            return False
        _, member = found
        view = self.devices.get(member.entity_id)
        pend = self.pending.get(member.entity_id)
        in_flight = pend is not None and not pend.confirmed
        # Ein normales Aus verliert außerhalb der Saison seine Gültigkeit.
        if (
            in_flight
            and pend is not None
            and pend.cmd.target == target
            and (reason != "season_end" or pend.cmd.reason == "season_end")
        ):
            return False
        if view is not None and not view.available:
            self._log(now, "offline", key, f"{'on' if target else 'off'}:{reason}")
            return False
        if view is not None and view.on == target and not in_flight:
            return False
        self._issue(key, target, now, out, reason, direct=direct)
        return True

    def _stagger_waiting(self, group: Group, member: Member, now: datetime, edges: list[Edge] | None = None) -> bool:
        """Läuft für das Gerät eine Staffel, deren Schritt noch aussteht? (5.6)"""
        if edges is None:
            edges = plan_edges(group, now - timedelta(hours=6), now + timedelta(hours=6), self.ctx)
        mine = [e for e in edges if e.member_id == member.id and e.time > now]
        for e in mine:
            siblings = [x for x in edges if (x.window_id, x.name, x.target) == (e.window_id, e.name, e.target)]
            if any(x.time <= now for x in siblings):
                return True
        return False

    def _reconcile(self, key: Key, now: datetime, out: list[Command], reason: str = "reconcile") -> Decision | None:
        """Abgleich: Prüfkette auswerten, abweichendes Gerät schalten (sofort, ohne Schaltmuster)."""
        found = self._member(key)
        if found is None:
            return None
        group, member = found
        dec = decide(group, member.id, now, self.ctx, self._inputs(key, group, member, now))
        if dec.target is None:
            return dec
        if self._stagger_waiting(group, member, now):
            self._log(now, "waiting_stagger", key)
            return dec
        self._ensure(key, dec.target, now, out, reason)
        return dec

    def _reconcile_group(self, group: Group, now: datetime, out: list[Command], reason: str = "reconcile") -> None:
        for key in self._keys(group):
            self._reconcile(key, now, out, reason)

    def reconcile_all(self, now: datetime, *, clear_overrides: bool = False) -> list[Command]:
        out: list[Command] = []
        for key in self._all_keys():
            if clear_overrides:
                self.overrides.pop(key, None)
            self._reconcile(key, now, out)
        return self._finalize(out)

    # --------------------------------------------------------- Lebenszyklus

    def start(self, now: datetime, *, reloaded: bool = False) -> None:
        """HA-Start: Beruhigungszeit, danach Abgleich (4.14). Abgelaufenes wird nie nachgespielt.

        ``reloaded``: Nur die Integration startet neu, HA lief weiter und hat alles gesehen.
        """
        self.started_at = now
        self._reloaded = reloaded
        self.cursor = now
        self._settle_at = now + timedelta(seconds=self.settings.settle_s)
        self._was_present = {k: v for k, v in self._was_present.items() if self._member(k) and v <= now}
        self._unseen = {e: v for e, v in self._unseen.items() if e in self.sources}
        for entity_id in self.sources:
            self._resume_source(entity_id, now)
        for gid in self.season_end_pending.keys() - self.groups.keys():
            del self.season_end_pending[gid]
        for gid, group in list(self.groups.items()):
            if group.paused_until is not None and group.paused_until <= now:
                self.groups[gid] = replace(group, paused_until=None)
        for key, ov in list(self.overrides.items()):
            if now >= ov.until or now >= ov.since + timedelta(hours=48):
                self.overrides.pop(key)
                self._ov_reason.pop(key, None)
                self._log(now, "override_expired_offline", key)
        for key, entry in list(self.temps.items()):
            if entry.temp.until <= now:
                found = self._member(key)
                if entry.restore is not None and found and not self._controlled(*found, now):
                    continue  # Nur das Rückkehrziel wird nach der Beruhigungszeit noch gebraucht.
                self.temps.pop(key)
                self._log(now, "temporary_dropped_offline", key)
        self._sync_control(now)

    def _expire_overrides(self, now: datetime) -> list[Key]:
        dawn: list[Key] = []
        for key, ov in list(self.overrides.items()):
            if now >= ov.until or now >= ov.since + timedelta(hours=48):
                self.overrides.pop(key)
                reason = self._ov_reason.pop(key, "")
                self._log(now, "override_ended", key, reason)
                if reason == "dawn":
                    dawn.append(key)
        return dawn

    def _sync_control(self, now: datetime) -> None:
        """Verliert eine Gruppe die Steuerung (Pause, Hauptschalter, Saisonende): Handbetrieb verwerfen."""
        for key in self._all_keys():
            found = self._member(key)
            if found is None:
                continue
            group, member = found
            ctrl = self._controlled(group, member, now)
            if self._last_controlled.get(key) is True and not ctrl and key in self.overrides:
                self.overrides.pop(key)
                self._ov_reason.pop(key, None)
                self._log(now, "override_dropped", key, "not_controlled")
            self._last_controlled[key] = ctrl

    # --------------------------------------------------------------- Zeitgeber

    def _e_points(self, group: Group, first: datetime, last: datetime) -> list[tuple[datetime, list[str]]]:
        """Uhrzeit E je Teil, gestaffelt mit dem Aus-Muster (5.6); ein Eintrag je Schritt in [first, last]."""
        points: list[tuple[datetime, list[str]]] = []
        for part, members in group.rule_parts():
            cfg = effective_presence(group, members[0])
            if cfg.mode is not PresenceMode.EARLY_OFF_WHEN_PRESENT or cfg.early_off_at is None:
                continue
            # Schritte können nach E liegen: Spannen ab einem Tag vorher betrachten, Schritte danach filtern
            for span in part_spans(group, part, first - timedelta(days=1), last, self.ctx):
                e = early_off_time(cfg, span, self.ctx)
                if e is None or e > last:
                    continue
                event = _Event(False, e, f"e:{span.last_id}", span.day, {m.id: span.end for m in members}, plain=True)
                for step in _stagger(group, event, self.ctx):
                    if first <= step.time <= last:
                        points.append((step.time, [step.member_id]))
        return points

    def _source_deadlines(self, now: datetime) -> list[datetime]:
        result: list[datetime] = []
        for group in self.groups.values():
            for cfg in group.active_presence():
                for s in cfg.sources:
                    view = self.sources.get(s.entity_id)
                    if view is None or view.last_changed is None or view.state in ("on", "home", None):
                        continue
                    minutes = s.absent_after_min
                    if minutes is None:
                        minutes = 10 if s.kind.value == "tracker" else 90
                    ref = view.last_changed
                    if s.kind.value == "motion" and self.started_at is not None and not view.resumed:
                        ref = max(ref, self.started_at)
                    if s.kind.value != "helper":
                        result.append(ref + timedelta(minutes=minutes))
        return result

    def next_wakeup(self, now: datetime) -> datetime | None:
        """Nächster Zeitpunkt, an dem ``tick`` laufen muss (None = nichts geplant)."""
        after = self.cursor or now
        if self._settle_at is not None:
            return self._settle_at
        cands: list[datetime] = []
        for group in self.groups.values():
            edge = next_edge(group, after, self.ctx)
            if edge is not None:
                cands.append(edge.time)
            cands.extend(t for t, _ in self._e_points(group, after + _MICRO, after + timedelta(days=3)))
            if group.paused_until is not None:
                cands.append(group.paused_until)
            if group.season is not None:
                phase = season_phase(group, after, self.ctx)
                cands.extend(t for t in (phase.end, phase.next_start) if t is not None)
        cands.extend(ov.until for ov in self.overrides.values())
        cands.extend(ov.since + timedelta(hours=48) for ov in self.overrides.values())
        cands.extend(t.temp.until for t in self.temps.values())
        cands.extend(self._source_deadlines(now))
        cands.extend(p.due for p in self.pending.values() if not p.confirmed and p.retry)
        cands.extend(t + timedelta(seconds=self.settings.debounce_s) for _, t, _ in self._debounce.values())
        future = [c for c in cands if c > after]
        # Überfälliges (z. B. Wiederholung, deren Zeitpunkt schon vorbei ist) nie liegen lassen: sofort wecken
        overdue = [p.due for p in self.pending.values() if not p.confirmed and p.retry and p.due <= after]
        overdue += [t + timedelta(seconds=self.settings.debounce_s) for _, t, _ in self._debounce.values()]
        if any(c <= after for c in overdue):
            return now
        return min(future) if future else None

    # -------------------------------------------------------------------- Tick

    def tick(self, now: datetime) -> list[Command]:
        out: list[Command] = []
        if self.cursor is None:
            self.cursor = now
        if self._settle_at is not None:
            if now < self._settle_at:
                return []
            self._settle_at = None
            self._sync_control(now)
            self._sync_presence(now, [], initial=True)
            # Handaktionen aus der Beruhigungszeit zuerst festhalten, damit der Abgleich sie respektiert
            self._process_debounce(now, out)
            for key, entry in self.temps.items():
                if entry.temp.until <= now:
                    self._cancel_temporary_command(key, entry)
            out.extend(self.reconcile_all(now))
            self._finish_seasons(now, out)
            for key, entry in list(self.temps.items()):
                if entry.temp.until > now:
                    continue
                self.temps.pop(key)
                found = self._member(key)
                if not found or self._controlled(*found, now) or entry.restore is None:
                    continue
                view = self.devices.get(found[1].entity_id)
                if view and view.available and view.on != entry.restore:
                    self._issue(key, entry.restore, now, out, "temporary_restore", direct=True, retry=False)
            self._process_retries(now, out)  # Wiederholungen, die in der Beruhigungszeit fällig wurden
            self.cursor = now
            return self._finalize(out)
        first, self.cursor = self.cursor, now

        # 1. Automatik-Änderungen: Pause-Ablauf, Handbetrieb-Ablauf, „Vorübergehend“-Ablauf.
        for gid, group in list(self.groups.items()):
            if group.paused_until is not None and group.paused_until <= now:
                self.groups[gid] = replace(group, paused_until=None)
                self._log(now, "pause_ended", (gid, ""))
                self._sync_control(now)
                for key in self._keys(self.groups[gid]):
                    found = self._member(key)
                    if found and self._controlled(found[0], found[1], now):
                        self.overrides.pop(key, None)
                        self._ov_reason.pop(key, None)
                        self._reconcile(key, now, out, "pause_ended")
        for key in self._expire_overrides(now):
            self._reconcile(key, now, out, "dawn")
        self._finish_seasons(now, out)
        for key, entry in list(self.temps.items()):
            if entry.temp.until <= now:
                self._end_temporary(key, now, out)
        self._sync_control(now)

        # 2. Anwesenheit (Zeitablauf von Quellen).
        self._sync_presence(now, out)

        # 3. Planmäßige Schaltpunkte: Aus vor An (gleiche Sekunde).
        events: list[tuple[datetime, int, str, str, Edge | list[str]]] = []
        for group in self.groups.values():
            events.extend(
                (e.time, 1 if e.target else 0, "edge", group.id, e)
                for e in plan_edges(group, first + _MICRO, now + _MICRO, self.ctx)
            )
            events.extend(
                (t, 0, "early", group.id, ids) for t, ids in self._e_points(group, first + _MICRO, now + _MICRO)
            )
        events.sort(key=lambda ev: (ev[0], ev[1]))
        for when, _, kind, gid, payload in events:
            if kind == "edge" and isinstance(payload, Edge):
                self._handle_edge(payload, now, out)
            elif isinstance(payload, list):
                for mid in payload:
                    key = (gid, mid)
                    ov = self.overrides.get(key)
                    if ov is not None and ov.since < when:  # Handaktion in derselben Sekunde zählt danach
                        self.overrides.pop(key)
                        self._ov_reason.pop(key, None)
                        self._log(now, "override_ended", key, "early_off_time")
                    self._reconcile(key, now, out, "early_off_time")

        # 4. Entprellung und Wiederholungen.
        self._process_debounce(now, out)
        self._process_retries(now, out)
        return self._finalize(out)

    def _remember_season_end(self, group: Group, now: datetime) -> None:
        # Das letzte Fenster kann schon vor dem nächsten Sicherheitstick enden.
        phase = season_phase(group, now, self.ctx)
        if phase.active and phase.end is not None:
            self.season_end_pending[group.id] = phase.end
        else:
            self.season_end_pending.pop(group.id, None)

    def _finish_seasons(self, now: datetime, out: list[Command]) -> None:
        """5.1: Saisonphase endet erst mit dem **ausgeführten** letzten Fensterende – auch wenn HA dabei aus war."""
        for gid, group in self.groups.items():
            if group.season is None:
                self.season_end_pending.pop(gid, None)
                continue
            phase = season_phase(group, now, self.ctx)
            if phase.active and phase.end is not None:
                self.season_end_pending[gid] = phase.end
                continue
            end = self.season_end_pending.get(gid)
            if end is None or end > now:
                continue
            del self.season_end_pending[gid]
            for member in group.members:
                key = (gid, member.id)
                if not self._season_off_allowed(group, member, now):
                    continue
                if entry := self.temps.get(key):
                    if entry.temp.until > now:
                        self.temps[key] = replace(entry, restore=False)
                        continue
                    self.temps.pop(key)
                    self._cancel_temporary_command(key, entry)
                if self.overrides.pop(key, None) is not None:
                    self._ov_reason.pop(key, None)
                    self._log(now, "override_ended", key, "switch_point")
                self._ensure(key, False, now, out, "season_end")

    def _handle_edge(self, edge: Edge, now: datetime, out: list[Command]) -> None:
        key = (self._find_group(edge), edge.member_id)
        found = self._member(key)
        if found is None:
            return
        dec = self.decision(key[0], key[1], now)
        if dec.target is None:
            self._log(now, "skipped", key, f"{dec.code}:{edge.name}")
            return
        if dec.target != edge.target:
            # 5.3: Schaltpunkt = Abgleich. Gilt gerade etwas anderes (z. B. niemand da), auf dieses Soll bringen.
            self._log(now, "skipped", key, f"{dec.code}:{edge.name}")
            self._ensure(key, dec.target, now, out, f"reconcile:{edge.name}")
            return
        self._ensure(key, edge.target, now, out, f"plan:{edge.name}:{edge.window_id}")

    def _find_group(self, edge: Edge) -> str:
        for g in self.groups.values():
            if g.member(edge.member_id) is not None and any(m.entity_id == edge.entity_id for m in g.members):
                return g.id
        return ""

    # -------------------------------------------------------------- Anwesenheit

    def _restart_presence(self, key: Key, now: datetime) -> None:
        """Neues Gerät oder andere Anwesenheitsregel: vom jetzigen Stand aus weiterzählen, nicht vom alten."""
        found = self._member(key)
        self._was_present.pop(key, None)  # galt der alten Regel
        if found is None or effective_presence(*found).mode is PresenceMode.NONE:
            self._last_presence.pop(key, None)
            self._last_certain.pop(key, None)
            return
        self._last_presence[key] = status = self._presence(*found, now)
        if status is not PresenceStatus.UNKNOWN:  # sonst geht gerade jemand: Das letzte sichere „da“ zählt weiter
            self._last_certain[key] = status

    def _sync_presence(self, now: datetime, out: list[Command], *, initial: bool = False) -> None:
        for key in self._all_keys():
            found = self._member(key)
            if found is None:
                continue
            group, member = found
            cfg = effective_presence(group, member)
            if cfg.mode is PresenceMode.NONE:
                self._last_presence.pop(key, None)
                self._last_certain.pop(key, None)
                self._was_present.pop(key, None)
                continue
            status = self._presence(group, member, now)
            prev = self._last_presence.get(key)
            self._last_presence[key] = status
            if prev is PresenceStatus.PRESENT and status is not prev:
                self._left[key] = now
            certain_prev, was_present = self._last_certain.get(key), self._was_present.get(key)
            if status is not PresenceStatus.UNKNOWN:
                self._last_certain[key] = status
                self._was_present.pop(key, None)
            if not initial and (prev is None or prev is status):
                continue
            if not self._controlled(group, member, now):
                continue
            if cfg.mode is PresenceMode.ONLY_WHEN_PRESENT and status is PresenceStatus.ABSENT:
                ov = self.overrides.get(key)
                # Abwesenheit *beginnt* nur nach sicherem „da“ – eine Datenlücke mittendrin ist kein neuer Beginn (4.8).
                began = certain_prev is PresenceStatus.PRESENT and not initial
                if was_present is not None:  # „da“ war vor dem Neustart: Nur was in der Zeit geschaltet wurde, endet
                    began = ov is not None and ov.since <= was_present
                if began and ov is not None and ov.state:  # Abwesenheit beginnt: Hand-an endet, Hand-aus bleibt
                    self.overrides.pop(key)
                    self._ov_reason.pop(key, None)
                    self._log(now, "override_ended", key, "absence_began")
            if initial or prev is None:
                continue  # Der Abgleich aller Geräte folgt nach der Beruhigungszeit
            before = len(out)
            self._reconcile(key, now, out, "presence")
            changed = status is not PresenceStatus.UNKNOWN and certain_prev is not None and certain_prev is not status
            if changed or len(out) > before:
                origin = certain_prev if changed and certain_prev is not None else prev
                self._log(now, "presence_changed", key, f"{origin.value}->{status.value}")

    def source_changed(
        self, entity_id: str, state: str | None, now: datetime, last_changed: datetime | None = None
    ) -> list[Command]:
        """Zustand einer Anwesenheitsquelle hat sich geändert."""
        prev = self.sources.get(entity_id)
        if prev is None or prev.state != state or prev.last_changed is None:  # sonst nur neue Attribute
            if prev is not None and _is_tracker(entity_id) and _away(state) and _away(prev.state):
                # Zonenwechsel außer Haus: „nicht zu Hause seit“ bleibt der Zeitpunkt des Verlassens (4.6)
                last_changed = prev.last_changed
            self.sources[entity_id] = SourceView(state, last_changed or now)
            self._resume_source(entity_id, now)
        out: list[Command] = []
        if self._settle_at is None:
            self._sync_presence(now, out)
        return self._finalize(out)

    def _resume_source(self, entity_id: str, now: datetime) -> None:
        """Erste Meldung einer Quelle nach einem Neustart: War schon vorher niemand da, zählt die Zeit weiter."""
        view = self.sources[entity_id]
        if view.state in _NO_DATA or (before := self._unseen.pop(entity_id, None)) is None:
            return
        if before.seen > now or not self._just_started(now):
            return
        tracker = _is_tracker(entity_id)
        if not (_away(view.state) and _away(before.state) if tracker else view.state == before.state == "off"):
            return
        changed = view.last_changed or now
        if self._reloaded:  # HA hat zugesehen: Eine Änderung in der Zwischenzeit gilt
            view.last_changed = before.since if changed <= before.seen else changed
            view.resumed = True
        elif tracker:
            view.last_changed = min(before.since, changed)
        elif now - before.seen <= _SHORT_STOP:
            # Die Auszeit selbst hat niemand beobachtet, sie zählt nicht mit
            view.last_changed = before.since + (now - before.seen)
            view.resumed = True

    def _just_started(self, now: datetime) -> bool:
        """Meldet sich eine Quelle erst viel später, sagt der Stand von vor dem Neustart nichts mehr."""
        return self.started_at is not None and now - self.started_at <= _SHORT_STOP

    def rename_source(self, old: str, new: str) -> SourceView | None:
        """Dieselbe Quelle unter neuer Entity-ID; ihr Zustand meldet sich gleich neu. Rückgabe: bisheriger Stand."""
        if (before := self._unseen.pop(old, None)) is not None:
            self._unseen[new] = before
        if (view := self.sources.pop(old, None)) is not None:
            self.sources[new] = SourceView(None, None)
        return view

    def forget_source(self, entity_id: str) -> None:
        """Quelle wird nicht mehr verwendet: Kommt sie später wieder dazu, zählt nur ihr dann aktueller Stand."""
        self.sources.pop(entity_id, None)
        self._unseen.pop(entity_id, None)

    # ---------------------------------------------------------- Geräteereignisse

    def set_device(self, entity_id: str, state: str | None, *, exists: bool = True) -> None:
        """Anfangszustand eines Geräts (ohne Ereignis)."""
        self.devices[entity_id] = DeviceView(state, exists)
        if not exists:
            self.pending.pop(entity_id, None)

    def rename_device(self, old: str, new: str) -> None:
        """Dasselbe Gerät unter neuer Entity-ID: Fehlerstatus, offener Befehl und Echo-Erkennung gehen mit."""
        if old in self.failed:
            self.failed.remove(old)
            self.failed.add(new)
        if (pend := self.pending.pop(old, None)) is not None:
            pend.cmd.entity_id = new
            self.pending[new] = pend
        if (sent := self._sent.pop(old, None)) is not None:
            self._sent[new] = sent
        if (bounce := self._debounce.pop(old, None)) is not None:
            self._debounce[new] = bounce
        for times in (self._returned, self._corrected):
            if (since := times.pop(old, None)) is not None:
                times[new] = since

    def _own_ids(self, now: datetime) -> set[str]:
        ttl = timedelta(minutes=15)
        for cid in [c for c, t in self._own_ctx.items() if now - t > ttl]:
            del self._own_ctx[cid]
        return set(self._own_ctx)

    def _classify(
        self, entity_id: str, state: bool, ctx: ContextInfo, now: datetime
    ) -> tuple[Literal["own", "hand", "debounce", "report"], str, str | None]:
        own = self._own_ids(now)
        if ctx.id in own or (ctx.parent_id is not None and ctx.parent_id in own):
            return "own", "", None
        if ctx.user_id:
            return "hand", f"user:{ctx.user_id}", ctx.user_id
        if ctx.parent_id:
            return "hand", "automation", None
        echo = timedelta(seconds=self.settings.echo_s)
        for target, issued in reversed(self._sent.get(entity_id, [])):
            if target == state and timedelta(0) <= now - issued <= echo:
                return "own", "", None
        pend = self.pending.get(entity_id)
        if pend is not None and pend.cmd.target != state and now - pend.cmd.issued_at <= echo:
            return "debounce", "", None
        if not ctx.service and self._is_report(entity_id, now):
            return "report", "", None
        return "hand", "device", None

    def _is_report(self, entity_id: str, at: datetime) -> bool:
        """Kurz nach Start oder Rückkehr eines Geräts ist ein Wechsel ohne Urheber eine Berichtigung, kein Schalten.

        Manche Integrationen zeigen erst einen Platzhalter oder den Stand vor dem Ausfall und fragen den echten
        Zustand dann ab (Tasmota: erst „aus“, gut eine Sekunde später „an“). Das Fenster bleibt kurz, weil in dieser
        Zeit auch ein echter Tastendruck am Gerät als Berichtigung gilt.
        """

        def within(since: datetime | None, span: timedelta) -> bool:
            return since is not None and timedelta(0) <= at - since < span

        if within(self._corrected.get(entity_id), _REPORT_PAUSE):
            return False  # fällt das Gerät bei jedem Einschalten aus, darf daraus keine Schaltschleife werden
        window = timedelta(seconds=self.settings.report_s)
        booted = not self._reloaded and within(self.started_at, window)
        return booted or within(self._returned.get(entity_id), window)

    @staticmethod
    def _remember(times: dict[str, datetime], entity_id: str, now: datetime) -> None:
        for old in [e for e, t in times.items() if now - t >= _REPORT_PAUSE]:
            del times[old]
        times[entity_id] = now

    def _correct(self, key: Key, entity_id: str, on: bool, now: datetime, out: list[Command]) -> None:
        self._remember(self._corrected, entity_id, now)
        self._confirm(entity_id, on)
        self._reconcile(key, now, out, "back_online")

    def device_changed(
        self, entity_id: str, state: str | None, context: ContextInfo, now: datetime, *, first_seen: bool = False
    ) -> list[Command]:
        """Zustandsänderung eines Geräts (HA: ``state_changed``)."""
        out: list[Command] = []
        view = self.devices.setdefault(entity_id, DeviceView())
        old = None if first_seen else view.state
        view.state = state
        key = self._key_of(entity_id)
        if key is None or not view.exists:
            return out
        found = self._member(key)
        if found is None:
            return out
        group, member = found

        if state not in _ON_OFF:  # Verfügbarkeitsereignis, nie Handbetrieb
            self._log(now, "unavailable", key, str(state))
            return out
        if old == state:
            return out
        self.failed.discard(entity_id)
        if old not in _ON_OFF:  # Gerät zurück: Abgleich, solange zuständig
            self._log(now, "back_online", key)
            self._remember(self._returned, entity_id, now)
            if self._settle_at is not None:
                return out
            self._confirm(entity_id, state == "on")
            self._reconcile(key, now, out, "back_online")
            return self._finalize(out)

        new = state == "on"
        verdict, source, user = self._classify(entity_id, new, context, now)
        if verdict == "own":
            self._confirm(entity_id, new)
            self._debounce.pop(entity_id, None)
            pend = self.pending.get(entity_id)
            if pend is None or pend.confirmed:  # spätes Echo eines älteren Befehls: einmal korrigieren
                self._reconcile(key, now, out, "echo_correction")
        elif verdict == "debounce":
            self._debounce[entity_id] = (new, now, not context.service and self._is_report(entity_id, now))
            self._log(now, "debounce", key, state)
        elif verdict == "report":
            self._debounce.pop(entity_id, None)
            if self._settle_at is None:
                self._correct(key, entity_id, new, now, out)
        else:
            self._register_hand(key, new, now, source, user)
        return self._finalize(out)

    def profile_allowed(self, group_id: str, member_id: str, now: datetime) -> bool:
        """Profiles are only applied while the regular schedule owns the lamp."""
        return self._settle_at is None and self.decision(group_id, member_id, now).code == "on_schedule"

    def profile_can_update(self, entity_id: str) -> bool:
        pending = self.pending.get(entity_id)
        return entity_id not in self._debounce and (pending is None or pending.confirmed)

    def light_context(self, now: datetime) -> str:
        cid = self._new_ctx_id() if self._new_ctx_id else f"decor-light-{now.isoformat()}"
        self._own_ctx[cid] = now
        return cid

    def light_attributes_changed(self, entity_id: str, context: ContextInfo, now: datetime) -> None:
        # Without a context, transition updates and physical adjustments cannot be distinguished.
        if not (context.user_id or context.parent_id):
            return
        own = self._own_ids(now)
        if context.id in own or context.parent_id in own:
            return
        if (key := self._key_of(entity_id)) is not None:
            source = f"user:{context.user_id}" if context.user_id else "automation"
            self._register_hand(key, True, now, source, context.user_id)

    def _confirm(self, entity_id: str, state: bool) -> None:
        pend = self.pending.get(entity_id)
        if pend is not None and pend.cmd.target == state:
            pend.confirmed = True
            self.failed.discard(entity_id)

    def _register_hand(self, key: Key, state: bool, now: datetime, source: str, user_id: str | None) -> None:
        found = self._member(key)
        if found is None:
            return
        group, member = found
        self.pending.pop(member.entity_id, None)
        self._debounce.pop(member.entity_id, None)
        had_temp = self.temps.pop(key, None) is not None
        if not self._controlled(group, member, now):
            self._log(now, "external_ignored", key, source)
            return
        until, reason = override_until(group, member.id, state, now, self.ctx, dawn_rule=self.settings.dawn_rule)
        self.overrides[key] = Override(state, now, until, source, user_id)
        self._ov_reason[key] = reason
        self._log(
            now, "manual_detected", key, f"{source}:{'on' if state else 'off'}:{reason}" + (":temp" if had_temp else "")
        )

    def _process_debounce(self, now: datetime, out: list[Command]) -> None:
        for entity_id, (state, t, report) in list(self._debounce.items()):
            if now < t + timedelta(seconds=self.settings.debounce_s):
                continue
            del self._debounce[entity_id]
            view = self.devices.get(entity_id)
            key = self._key_of(entity_id)
            if key is not None and view is not None and view.on == state:
                if report:
                    self._correct(key, entity_id, state, now, out)
                else:
                    self._register_hand(key, state, now, "device", None)

    def _season_off_allowed(self, group: Group, member: Member, now: datetime) -> bool:
        view = self.devices.get(member.entity_id)
        return (
            view is not None
            and view.exists
            and control_state(group, member.subgroup_id, now, self.ctx, master_enabled=self.master).reason
            == "off_season"
        )

    def _matches_target(self, cmd: Command, now: datetime) -> bool:
        # Das letzte Aus gilt gerade dann, wenn die Saison keine Steuerung mehr erlaubt.
        if cmd.reason == "season_end":
            found = self._member((cmd.group_id, cmd.member_id))
            return found is not None and self._season_off_allowed(*found, now)
        return self.decision(cmd.group_id, cmd.member_id, now).target == cmd.target

    def still_valid(self, cmd: Command, now: datetime) -> bool:
        """Vor jedem Versand neu prüfen (5.6): überholt, nicht mehr zuständig/gesteuert, schon im Soll → verwerfen."""
        if (view := self.devices.get(cmd.entity_id)) is not None and not view.exists:
            return False
        if cmd.reason == "release":
            if self._releases.get(cmd.entity_id) != cmd.ctx_id:
                return False
            del self._releases[cmd.entity_id]
            return self._key_of(cmd.entity_id) is None
        pend = self.pending.get(cmd.entity_id)
        if pend is None or pend.cmd.ctx_id != cmd.ctx_id:
            return False
        if cmd.direct:
            if not pend.retry:
                del self.pending[cmd.entity_id]
            return True
        if not self._matches_target(cmd, now) or (view is not None and view.on == cmd.target):
            self.pending.pop(cmd.entity_id, None)
            self._log(now, "skipped", (cmd.group_id, cmd.member_id), "send_obsolete")
            return False
        return True

    def _process_retries(self, now: datetime, out: list[Command]) -> None:
        for entity_id, pend in list(self.pending.items()):
            if pend.confirmed or not pend.retry or now < pend.due:
                continue
            key = self._key_of(entity_id)
            view = self.devices.get(entity_id)
            if key is None or view is None:
                self.pending.pop(entity_id)
                continue
            if view.on == pend.cmd.target:  # Rückmeldung ohne Ereignis: erledigt
                pend.confirmed = True
                continue
            if not view.available:
                self.pending.pop(entity_id)
                self._log(now, "offline", key, "retry_dropped")
                continue
            if not pend.cmd.direct and not self._matches_target(pend.cmd, now):
                self.pending.pop(entity_id)
                self._log(now, "skipped", key, "retry_obsolete")
                continue
            if pend.cmd.attempt >= len(self.settings.retry_wait_s) - 1:
                self.pending.pop(entity_id)
                self.failed.add(entity_id)
                self._log(now, "failed", key, "on" if pend.cmd.target else "off")
                continue
            reason = "season_end" if pend.cmd.reason == "season_end" else "retry"
            self._issue(key, pend.cmd.target, now, out, reason, direct=pend.cmd.direct, attempt=pend.cmd.attempt + 1)

    # ----------------------------------------------------------- Direkte Befehle

    def _targets(self, group: Group, members: Iterable[str] | None, subgroup_id: str | None) -> list[Key]:
        if members is not None:
            wanted = set(members)
        elif subgroup_id is not None:
            wanted = {m.id for m in group.part_members(subgroup_id)}
        else:
            wanted = {m.id for m in group.members}
        return [(group.id, m.id) for m in sorted(group.members, key=lambda m: (m.order, m.id)) if m.id in wanted]

    def switch(
        self,
        group_id: str,
        state: bool,
        now: datetime,
        *,
        members: Iterable[str] | None = None,
        subgroup_id: str | None = None,
        user_id: str | None = None,
    ) -> list[Command]:
        """Deko-Schalter / Panel-Schalten (4.7): wirkt immer; Handbetrieb, wenn gesteuert."""
        group = self.groups[group_id]
        out: list[Command] = []
        for key in self._targets(group, members, subgroup_id):
            member = group.member(key[1])
            if member is None:
                continue
            if (device := self.devices.get(member.entity_id)) is not None and not device.exists:
                self._log(now, "not_reached", key, "missing")
                continue
            self.temps.pop(key, None)  # neuester Befehl gilt
            if self._controlled(group, member, now):
                until, reason = override_until(
                    group, member.id, state, now, self.ctx, dawn_rule=self.settings.dawn_rule
                )
                self.overrides[key] = Override(state, now, until, f"user:{user_id}" if user_id else "panel", user_id)
                self._ov_reason[key] = reason
            else:
                self.overrides.pop(key, None)
                self._ov_reason.pop(key, None)
            if not self._ensure(key, state, now, out, "direct", direct=True):
                view = self.devices.get(member.entity_id)
                if view is not None and not view.available:
                    self._log(now, "not_reached", key, "direct")
        return self._finalize(out)

    def switch_temporarily(
        self,
        group_id: str,
        state: bool,
        now: datetime,
        *,
        until: datetime | None = None,
        duration: timedelta | None = None,
        members: Iterable[str] | None = None,
        subgroup_id: str | None = None,
        user_id: str | None = None,
    ) -> list[Command]:
        """„Vorübergehend an/aus“ (4.7): absolute Ablaufzeit, ersetzt Handbetrieb und ältere Befehle."""
        end = until if until is not None else now + (duration or timedelta(0))
        if end <= now:
            raise ValueError("until must be in the future")
        group = self.groups[group_id]
        out: list[Command] = []
        for key in self._targets(group, members, subgroup_id):
            member = group.member(key[1])
            if member is None:
                continue
            if (device := self.devices.get(member.entity_id)) is not None and not device.exists:
                self._log(now, "not_reached", key, "missing")
                continue
            view = self.devices.get(member.entity_id)
            previous = self.temps.get(key)
            restore = previous.restore if previous else (view.on if view else None)
            self.temps[key] = _TempEntry(Temporary(state, end, user_id), restore)
            self.overrides.pop(key, None)
            self._ov_reason.pop(key, None)
            sent = self._ensure(key, state, now, out, "temporary", direct=True)
            if not sent and view is not None and not view.available:
                self._log(now, "not_reached", key, "temporary")
        return self._finalize(out)

    def _cancel_temporary_command(self, key: Key, entry: _TempEntry) -> None:
        # Auch eine Wiederholung kann noch auf Versand oder Bestätigung warten.
        if found := self._member(key):
            entity_id = found[1].entity_id
            pending = self.pending.get(entity_id)
            if pending and pending.cmd.direct and pending.cmd.target == entry.temp.state:
                del self.pending[entity_id]

    def _end_temporary(self, key: Key, now: datetime, out: list[Command]) -> None:
        entry = self.temps.pop(key)
        self._cancel_temporary_command(key, entry)
        found = self._member(key)
        if found is None:
            return
        self._log(now, "temporary_ended", key)
        if self._controlled(*found, now):
            self._reconcile(key, now, out, "temporary_ended")
        elif entry.restore is not None:
            self._ensure(key, entry.restore, now, out, "temporary_restore", direct=True)

    def clear_override(
        self, group_id: str, now: datetime, *, members: Iterable[str] | None = None, subgroup_id: str | None = None
    ) -> list[Command]:
        """„Zurück zur Automatik“: Handbetrieb und vorübergehende Befehle beenden."""
        out: list[Command] = []
        for key in self._targets(self.groups[group_id], members, subgroup_id):
            self.overrides.pop(key, None)
            self._ov_reason.pop(key, None)
            if key in self.temps:
                self._end_temporary(key, now, out)
            else:
                self._reconcile(key, now, out, "clear_override")
        return self._finalize(out)

    # ----------------------------------------------------- Automatik, Pause, Saison

    def set_master(self, enabled: bool, now: datetime) -> list[Command]:
        """Hauptschalter: aus verwirft Handbetrieb, an gleicht alle gesteuerten Gruppen ab."""
        self.master = enabled
        if not enabled:
            self._drop_overrides(self._all_keys())
            self._sync_control(now)
            return []
        out = self.reconcile_all(now, clear_overrides=True)
        self._sync_control(now)
        return out

    def _drop_overrides(self, keys: Iterable[Key]) -> None:
        for key in keys:
            self.overrides.pop(key, None)
            self._ov_reason.pop(key, None)

    def set_automation(
        self, group_id: str, enabled: bool, now: datetime, *, subgroup_id: str | None = None
    ) -> list[Command]:
        """Automatik der Gruppe/Untergruppe. Aus = pausiert (dauerhaft, ersetzt eine Pause mit Ablauf)."""
        group = self.groups[group_id]
        if subgroup_id is None:
            group = replace(group, automation_enabled=enabled, paused_until=None)
        else:
            subs = tuple(replace(s, automation_enabled=enabled) if s.id == subgroup_id else s for s in group.subgroups)
            group = replace(group, subgroups=subs)
        self.groups[group_id] = group
        keys = self._targets(group, None, subgroup_id)
        self._drop_overrides(keys)
        out: list[Command] = []
        if enabled:
            for key in keys:
                self._reconcile(key, now, out, "automation_on")
        self._sync_control(now)
        return self._finalize(out)

    def pause(self, group_id: str, until: datetime, now: datetime) -> None:
        """Pause mit Ablauf (4.9): keine automatischen Befehle, Handbetrieb verworfen."""
        group = self.groups[group_id]
        self.groups[group_id] = replace(group, paused_until=until)
        self._drop_overrides(self._keys(group))
        self._sync_control(now)

    def end_season(self, group_ids: Iterable[str], now: datetime, *, turn_off: bool = False) -> list[Command]:
        """Saison beenden (4.10): Automatik dauerhaft aus, Deko-Namen löschen, Vorübergehend verfällt."""
        out: list[Command] = []
        for gid in group_ids:
            group = self.groups[gid]
            members = tuple(replace(m, decor_name="") for m in group.members)
            self.groups[gid] = replace(group, automation_enabled=False, paused_until=None, members=members)
            for key in self._keys(group):
                self.temps.pop(key, None)
                self.overrides.pop(key, None)
                self._ov_reason.pop(key, None)
                if turn_off:
                    self._ensure(key, False, now, out, "season_end", direct=True)
        self._sync_control(now)
        return self._finalize(out)

    def start_season(self, group_ids: Iterable[str], now: datetime) -> list[Command]:
        """Saison starten (4.10): Automatik an, Abgleich."""
        out: list[Command] = []
        for gid in group_ids:
            out.extend(self.set_automation(gid, True, now))
        return out

    # ------------------------------------------------- Konfiguration, Abgabe, Archiv

    def owner_of(self, entity_id: str, ignore: str | None = None) -> str | None:
        for g in self.groups.values():
            if g.id != ignore and any(m.entity_id == entity_id for m in g.members):
                return g.id
        return None

    def _check_conflicts(self, group: Group) -> None:
        for m in group.members:
            owner = self.owner_of(m.entity_id, ignore=group.id)
            if owner is not None:
                raise ConflictError(f"{m.entity_id} steckt bereits in Gruppe {owner}")

    @staticmethod
    def _schedule_relevant(group: Group) -> Group:
        """Gruppe ohne Namen/Anlass/Deko-Namen: Änderungen daran lösen keinen Abgleich aus (5.3)."""
        return replace(
            group, name="", occasion=Occasion.OTHER, members=tuple(replace(m, decor_name="") for m in group.members)
        )

    def forget_departures(self, new: Group, staying: frozenset[str] = frozenset()) -> None:
        """Alle bisherigen Zuordnungen lösen, bevor der erste Abgleich neue Befehle erzeugt."""
        if old := self.groups.get(new.id):
            for m in old.members:
                if (current := new.member(m.id)) is None or current.entity_id != m.entity_id:
                    self._forget((old.id, m.id), m, keep_echo=m.entity_id in staying)

    def update_group(self, new: Group, now: datetime, *, check: bool = True) -> list[Command]:
        """Konfiguration gespeichert (5.3). Laufzeitfelder (Automatik/Pause) bleiben erhalten.

        ``check=False``: der Aufrufer hat den Endzustand aller Gruppen schon auf Konflikte geprüft und
        für alle Änderungen forget_departures aufgerufen
        (atomare Übernahme mehrerer Gruppen, Geräte können dabei zwischen Gruppen wandern).
        """
        if check:
            self._check_conflicts(new)
            self.forget_departures(new)
        old = self.groups.get(new.id)
        if old is None or self._schedule_changed(old, new):
            self._remember_season_end(new, now)
            # Ein bereits fälliges Saison-Aus kann noch auf Versand oder Wiederholung warten.
            if old and old.season and (old.season != new.season or new.id in self.season_end_pending):
                for m in new.members:
                    if (pending := self.pending.get(m.entity_id)) and pending.cmd.reason == "season_end":
                        del self.pending[m.entity_id]
        out: list[Command] = []
        if old is None:
            self.groups[new.id] = new
            self._sync_control(now)
            for key in self._keys(new):
                self._restart_presence(key, now)
            self._reconcile_group(new, now, out, "added")
            return self._finalize(out)
        merged = self.merged_group(new)
        self.groups[new.id] = merged
        self._sync_control(now)
        if self._schedule_relevant(old) == self._schedule_relevant(merged):
            return []
        if self._schedule_changed(old, merged):
            self._retime_overrides(merged, now)
        old_members = {m.id: m for m in old.members}
        for key in self._keys(merged):
            member = merged.member(key[1])
            prev = old_members.get(key[1])
            changed = member is not None and (
                prev is None or replace(prev, decor_name="") != replace(member, decor_name="")
            )
            if member and (
                prev is None
                or prev.entity_id != member.entity_id
                or effective_presence(old, prev) != effective_presence(merged, member)
            ):
                self._restart_presence(key, now)
            if changed or self._schedule_changed(old, merged):
                self._reconcile(key, now, out, "config_saved")
        return self._finalize(out)

    def _retime_overrides(self, group: Group, now: datetime) -> None:
        """Handbetrieb bleibt beim Speichern (5.3), endet aber am nächsten Schaltpunkt der **neuen** Zeiten (4.8)."""
        for key in self._keys(group):
            ov = self.overrides.get(key)
            if ov is None:
                continue
            rule = self.settings.dawn_rule
            until, reason = override_until(group, key[1], ov.state, ov.since, self.ctx, dawn_rule=rule)
            if until <= now:  # neuer Schaltpunkt läge schon zurück: ab jetzt rechnen, höchstens 48 h ab Handaktion
                until, reason = override_until(group, key[1], ov.state, now, self.ctx, dawn_rule=rule)
                cap = ov.since + timedelta(hours=48)
                if until > cap:
                    until, reason = cap, "max_48h"
            self.overrides[key] = replace(ov, until=until)
            self._ov_reason[key] = reason

    def merged_group(self, new: Group) -> Group:
        """``new`` mit den Laufzeitfeldern (Automatik, Pause, Untergruppen-Automatik) der laufenden Gruppe."""
        old = self.groups.get(new.id)
        if old is None:
            return new
        sub_auto = {s.id: s.automation_enabled for s in old.subgroups}
        subs = tuple(replace(s, automation_enabled=sub_auto.get(s.id, s.automation_enabled)) for s in new.subgroups)
        return replace(new, automation_enabled=old.automation_enabled, paused_until=old.paused_until, subgroups=subs)

    def preview_update(self, new: Group, now: datetime) -> list[PreviewChange]:
        """Trockenlauf von ``update_group``: Geräte, die die Übernahme **sofort** schalten würde (5.3)."""
        old = self.groups.get(new.id)
        merged = self.merged_group(new)
        if old is None:
            keys = [(merged.id, m.id) for m in merged.members]
            relevant = {k[1] for k in keys}
        else:
            if self._schedule_relevant(old) == self._schedule_relevant(merged):
                return []
            old_members = {m.id: m for m in old.members}
            schedule = self._schedule_changed(old, merged)
            relevant = set()
            for m in merged.members:
                prev = old_members.get(m.id)
                if schedule or prev is None or replace(prev, decor_name="") != replace(m, decor_name=""):
                    relevant.add(m.id)
        out: list[PreviewChange] = []
        for member in sorted(merged.members, key=lambda m: (m.order, m.id)):
            if member.id not in relevant:
                continue
            key = (merged.id, member.id)
            dec = decide(merged, member.id, now, self.ctx, self._inputs(key, merged, member, now))
            view = self.devices.get(member.entity_id)
            if dec.target is None or view is None or not view.available or view.on == dec.target:
                continue
            out.append(PreviewChange(merged.id, member.id, member.entity_id, dec.target, dec.code))
        return out

    @staticmethod
    def _schedule_changed(old: Group, new: Group) -> bool:
        return (
            tuple(replace(w, light_profiles={}) for w in old.windows)
            != tuple(replace(w, light_profiles={}) for w in new.windows)
            or old.season != new.season
            or old.pattern != new.pattern
            or old.presence != new.presence
            or old.subgroups != new.subgroups
        )

    def _forget(self, key: Key, member: Member | None, *, keep_echo: bool = False) -> None:
        self.overrides.pop(key, None)
        self._ov_reason.pop(key, None)
        self.temps.pop(key, None)
        self._last_controlled.pop(key, None)
        self._last_presence.pop(key, None)
        self._last_certain.pop(key, None)
        self._was_present.pop(key, None)
        self._left.pop(key, None)
        if member is not None:
            self.pending.pop(member.entity_id, None)
            self._debounce.pop(member.entity_id, None)
            if not keep_echo:
                self._sent.pop(member.entity_id, None)
            self.failed.discard(member.entity_id)

    def release(
        self,
        group_id: str,
        now: datetime,
        *,
        members: Iterable[str] | None = None,
        turn_off: bool = False,
        keep: frozenset[str] = frozenset(),
    ) -> tuple[list[Command], list[ReleaseResult]]:
        """Abgabe von Geräten (4.11): einmaliges „aus“ mit Ergebnis je Gerät, danach nichts nachholen.

        ``keep``: Geräte, die im selben Schritt in eine andere Gruppe wandern – kein Zwischen-Aus (4.11).
        """
        group = self.groups[group_id]
        out: list[Command] = []
        results: list[ReleaseResult] = []
        wanted = set(members) if members is not None else {m.id for m in group.members}
        for m in sorted(group.members, key=lambda m: (m.order, m.id)):
            if m.id not in wanted:
                continue
            key = (group_id, m.id)
            if turn_off and m.entity_id not in keep:
                view = self.devices.get(m.entity_id)
                if view is None or not view.available:
                    results.append(ReleaseResult(m.entity_id, "not_reached"))
                elif view.on is False:
                    results.append(ReleaseResult(m.entity_id, "already_off"))
                else:
                    self._issue(key, False, now, out, "release", direct=True, retry=False)
                    results.append(ReleaseResult(m.entity_id, "sent"))
            self.overrides.pop(key, None)
            self._ov_reason.pop(key, None)
            self.temps.pop(key, None)
        remaining = tuple(m for m in group.members if m.id not in wanted)
        self.groups[group_id] = with_members(group, remaining)
        for m in group.members:
            if m.id in wanted:
                self._forget((group_id, m.id), m, keep_echo=m.entity_id in keep)
        return self._finalize(out), results

    def archive_group(
        self, group_id: str, now: datetime, *, turn_off: bool = False
    ) -> tuple[list[Command], list[ReleaseResult]]:
        """Archivieren (4.11): Gruppe schaltet nie wieder, gibt ihre Geräte frei, Einstellungen bleiben."""
        group = self.groups[group_id]
        out, results = self.release(group_id, now, turn_off=turn_off)
        self.archived[group_id] = replace(group, automation_enabled=False, paused_until=None)
        self.season_end_pending.pop(group_id, None)
        del self.groups[group_id]
        return out, results

    def delete_group(
        self, group_id: str, now: datetime, *, turn_off: bool = False, keep: frozenset[str] = frozenset()
    ) -> tuple[list[Command], list[ReleaseResult]]:
        self.season_end_pending.pop(group_id, None)
        if group_id not in self.groups:  # archiviert: Geräte wurden schon beim Archivieren abgegeben
            self.archived.pop(group_id, None)
            return [], []
        out, results = self.release(group_id, now, turn_off=turn_off, keep=keep)
        self.groups.pop(group_id, None)
        self.archived.pop(group_id, None)
        return out, results

    def restore_group(self, group_id: str, now: datetime, *, automation_on: bool = True) -> list[Command]:
        """Wiederherstellen (4.11): gesperrt, solange ein Gerät in einer aktiven Gruppe steckt."""
        group = self.archived[group_id]
        self._check_conflicts(group)
        del self.archived[group_id]
        self.groups[group_id] = replace(group, automation_enabled=automation_on, paused_until=None)
        self._remember_season_end(group, now)
        out: list[Command] = []
        self._sync_control(now)
        for key in self._keys(self.groups[group_id]):
            self._restart_presence(key, now)
        if automation_on:
            self._reconcile_group(self.groups[group_id], now, out, "restored")
        return self._finalize(out)

    def add_group(self, group: Group, now: datetime) -> list[Command]:
        return self.update_group(group, now)
