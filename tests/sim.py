"""Testharness für die Engine: Uhr, simulierte Geräte (Echo, Offline, Zwischenzustand, Context-Verlust)."""

from __future__ import annotations

import heapq
import itertools
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from custom_components.decor_scheduler.engine import Command, ContextInfo, Engine
from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.planner import PlanContext


@dataclass
class SimDevice:
    """Simuliertes Gerät. ``echo_s`` = Verzögerung der Rückmeldung nach dem Befehl."""

    entity_id: str
    state: str = "off"
    echo_s: float = 0.2
    drop_context: bool = False  # Rückmeldung ohne unseren Context (Z2M/Tasmota-Fall)
    intermediate: bool = False  # meldet erst den Gegenzustand, dann den Zielzustand
    ignore: bool = False  # führt Befehle nie aus
    received: list[tuple[datetime, bool]] = field(default_factory=list)


@dataclass
class Sim:
    """Treibt die Engine mit einer Uhr; führt Befehle gegen simulierte Geräte aus."""

    engine: Engine
    now: datetime
    devices: dict[str, SimDevice] = field(default_factory=dict)
    sent: list[tuple[datetime, str, bool, str]] = field(default_factory=list)
    _queue: list[tuple[datetime, int, str, str, ContextInfo]] = field(default_factory=list)
    _seq: itertools.count[int] = field(default_factory=itertools.count)

    # --- Aufbau ---------------------------------------------------------------

    def add_group(self, group: Group, **device_kwargs: object) -> None:
        self.engine.groups[group.id] = group
        for m in group.members:
            self.add_device(m.entity_id, **device_kwargs)

    def add_device(self, entity_id: str, state: str = "off", **kwargs: object) -> SimDevice:
        dev = SimDevice(entity_id, state, **kwargs)  # type: ignore[arg-type]
        self.devices[entity_id] = dev
        self.engine.set_device(entity_id, state)
        return dev

    def boot(self, settle: bool = True) -> None:
        self.engine.start(self.now)
        if settle:
            self.advance_to(self.now + timedelta(seconds=self.engine.settings.settle_s))

    # --- Ausführung -----------------------------------------------------------

    def execute(self, commands: list[Command]) -> None:
        for cmd in commands:
            if not self.engine.still_valid(cmd, self.now + timedelta(milliseconds=cmd.delay_ms)):
                continue
            dev = self.devices[cmd.entity_id]
            at = self.now + timedelta(milliseconds=cmd.delay_ms)
            self.engine.mark_sent(cmd)
            self.sent.append((at, cmd.entity_id, cmd.target, cmd.reason))
            dev.received.append((at, cmd.target))
            if dev.state == "unavailable" or dev.ignore:
                continue
            target = "on" if cmd.target else "off"
            ctx = ContextInfo(id=None if dev.drop_context else cmd.ctx_id)
            echo = at + timedelta(seconds=dev.echo_s)
            if dev.intermediate:
                other = "off" if cmd.target else "on"
                self._push(echo, cmd.entity_id, target, ctx)
                self._push(echo + timedelta(seconds=1), cmd.entity_id, other, ctx)  # Zwischenzustand
                self._push(echo + timedelta(seconds=2), cmd.entity_id, target, ctx)
            else:
                self._push(echo, cmd.entity_id, target, ctx)

    def _push(self, at: datetime, entity_id: str, state: str, ctx: ContextInfo) -> None:
        heapq.heappush(self._queue, (at, next(self._seq), entity_id, state, ctx))

    def _deliver(self, upto: datetime) -> bool:
        if not self._queue or self._queue[0][0] > upto:
            return False
        at, _, entity_id, state, ctx = heapq.heappop(self._queue)
        self.now = max(self.now, at)
        self.devices[entity_id].state = state
        self.execute(self.engine.device_changed(entity_id, state, ctx, self.now))
        return True

    def advance_to(self, until: datetime) -> None:
        """Uhr bis ``until`` laufen lassen: Geräteereignisse und Engine-Wecker in Zeitreihenfolge."""
        while True:
            wake = self.engine.next_wakeup(self.now)
            nxt = self._queue[0][0] if self._queue else None
            cands = [t for t in (wake, nxt) if t is not None and t <= until]
            if not cands:
                break
            at = min(cands)
            self.now = max(self.now, at)
            while self._deliver(at):
                pass
            if wake is not None and wake <= at:
                self.execute(self.engine.tick(self.now))
        self.now = until

    def advance(self, **kwargs: float) -> None:
        self.advance_to(self.now + timedelta(**kwargs))

    # --- Eingriffe von außen --------------------------------------------------

    def hand(self, entity_id: str, state: str, *, user: str | None = None, parent: str | None = None) -> None:
        """Jemand schaltet das Gerät (Schalter am Gerät, HA-Nutzer, fremde Automation)."""
        self.devices[entity_id].state = state
        ctx = ContextInfo(id="ext-ctx", user_id=user, parent_id=parent)
        self.execute(self.engine.device_changed(entity_id, state, ctx, self.now))

    def set_unavailable(self, entity_id: str) -> None:
        self.devices[entity_id].state = "unavailable"
        self.execute(self.engine.device_changed(entity_id, "unavailable", ContextInfo(), self.now))

    def set_available(self, entity_id: str, state: str) -> None:
        self.devices[entity_id].state = state
        self.execute(self.engine.device_changed(entity_id, state, ContextInfo(), self.now))

    def state(self, entity_id: str) -> str:
        return self.devices[entity_id].state

    def sent_for(self, entity_id: str) -> list[tuple[datetime, bool]]:
        return [(t, tg) for t, e, tg, _ in self.sent if e == entity_id]


def make_sim(ctx: PlanContext, start: datetime) -> Sim:
    return Sim(Engine(ctx), start)
