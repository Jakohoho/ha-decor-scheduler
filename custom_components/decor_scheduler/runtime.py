"""Versandadapter: verbindet die reine Engine mit Home Assistant (Spezifikation 4.14, 5.3, 5.6, 10).

Die Engine bleibt ohne HA. Dieser Adapter
* liest Zustände (Geräte, Anwesenheitsquellen) und meldet Änderungen mit ihrem Context an die Engine,
* führt die Befehle der Engine aus (Context, Zeitlimit, höchstens 4 parallel, Logbuch-Ereignis vorher),
* hält genau einen UTC-Timer auf den nächsten fälligen Punkt (+ Sicherheits-Tick alle 5 min),
* speichert Konfiguration/Laufzeit (1 s) und Verlauf (300 s),
* pflegt Repairs und die Entitäten der Gruppen (Archiv deaktiviert sie).
"""

from __future__ import annotations

import asyncio
import logging
from collections import deque
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.components.light.const import (
    ATTR_BRIGHTNESS,
    ATTR_RGB_COLOR,
    ATTR_SUPPORTED_COLOR_MODES,
    ATTR_TRANSITION,
    COLOR_MODES_BRIGHTNESS,
    COLOR_MODES_COLOR,
    LightEntityFeature,
)
from homeassistant.const import (
    ATTR_ENTITY_ID,
    ATTR_SUPPORTED_FEATURES,
    EVENT_CALL_SERVICE,
    EVENT_HOMEASSISTANT_STOP,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
)
from homeassistant.core import (
    Context,
    CoreState,
    Event,
    EventStateChangedData,
    HomeAssistant,
    callback,
    valid_entity_id,
)
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_track_point_in_utc_time,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.sun import get_astral_event_date
from homeassistant.util import dt as dt_util
from homeassistant.util.ulid import ulid_now

from .configdoc import HISTORY_LIMIT, diff_docs, group_to_doc, summarize
from .const import (
    COMMAND_TIMEOUT,
    DOMAIN,
    EVENT_CATCHUP,
    EVENT_OVERRIDE,
    EVENT_SWITCH,
    ISSUE_ENTITY_MISSING,
    ISSUE_ENTITY_REPLACED,
    ISSUE_MEMBER_CONFLICT,
    MAX_PARALLEL_COMMANDS,
    SAFETY_TICK_SECONDS,
    SIGNAL_GROUPS_CHANGED,
    SIGNAL_UPDATE,
)
from .engine import Command, ConflictError, ContextInfo, DeviceView, Engine, PreviewChange, ReleaseResult, SourceView
from .model import Group, Member, PresenceConfig, with_members
from .planner import (
    GroupStatus,
    PlanContext,
    active_light_profile,
    interpolate_light,
    part_spans,
    plan_edges,
    validate_group,
)
from .serialize import (
    GroupMeta,
    group_from_json,
    group_to_json,
    runtime_from_json,
    runtime_to_json,
    settings_from_json,
    settings_to_json,
)
from .store import ConfigStore, HistoryStore

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

_LOGGER = logging.getLogger(__name__)
_MISSING_STATES = (None, "unknown", "unavailable")


class DecorError(ServiceValidationError):
    """Fehler einer Verwaltungsaktion (übersetzt über ``translation_key``)."""

    def __init__(self, translation_key: str, **placeholders: str) -> None:
        super().__init__(
            translation_domain=DOMAIN, translation_key=translation_key, translation_placeholders=placeholders
        )


class StaleRevisionError(DecorError):
    """Optimistic Locking: die Gruppe wurde inzwischen geändert."""

    def __init__(self) -> None:
        super().__init__("stale_revision")


class InvalidGroupError(DecorError):
    """Die Gruppe besteht die Planerprüfung nicht."""

    def __init__(self, problems: Iterable[str]) -> None:
        super().__init__("invalid_group", problems="; ".join(problems))


class DeviceConflictError(DecorError):
    """Ein Gerät steckt schon in einer anderen aktiven Gruppe."""

    def __init__(self, detail: str) -> None:
        super().__init__("device_conflict", detail=detail)


@dataclass(frozen=True, slots=True)
class MemberConflict:
    """Zwei Geräte (oder HA-Gruppen) mit gemeinsamen Mitgliedern stecken in aktiven Gruppen (4.1)."""

    group_id: str
    member_id: str
    entity_id: str
    other_group_id: str
    other_member_id: str
    other_entity_id: str

    @property
    def key(self) -> tuple[str, str, str, str]:
        return (self.group_id, self.member_id, self.other_group_id, self.other_member_id)


def device_identifier(group_id: str) -> tuple[str, str]:
    return (DOMAIN, f"group_{group_id}")


class DecorRuntime:
    """Laufzeitobjekt eines Config Entries (``entry.runtime_data``)."""

    def __init__(
        self,
        hass: HomeAssistant,
        entry: ConfigEntry[DecorRuntime],
        config_store: ConfigStore,
        history: HistoryStore,
        data: dict[str, Any],
    ) -> None:
        self.hass = hass
        self.entry = entry
        self.config_store = config_store
        self.history = history
        self.salt: str = data["salt"]
        self.revision: int = data["revision"]
        self.config_history: list[Any] = data["config_history"]
        self.templates: list[Any] = data["templates"]
        self.tour_seen: dict[str, str] = data["tour_seen"]
        self.member_conflicts: list[MemberConflict] = []
        # 4.1: unter der gespeicherten Entity-ID steckt inzwischen ein anderes Gerät – erst nach Bestätigung zuordnen
        self.unconfirmed: set[tuple[str, str]] = set()
        # Letzter Stand vor einer Umbenennung, bis der erste Zustand unter dem neuen Namen gemeldet ist
        self._renamed_devices: dict[str, tuple[datetime, DeviceView]] = {}
        self._renamed_sources: dict[str, tuple[datetime, SourceView]] = {}
        self.meta: dict[str, GroupMeta] = {}
        self.engine = Engine(
            self._plan_context(), runtime=runtime_from_json(data, data["master_enabled"]), new_ctx_id=ulid_now
        )
        settings, history_days = settings_from_json(data["settings"])
        self.engine.settings = settings
        self.history.days = history_days
        for raw in data["groups"]:
            group, meta, archived = group_from_json(raw)
            (self.engine.archived if archived else self.engine.groups)[group.id] = group
            self.meta[group.id] = meta
        self.last_doc: dict[str, Any] = self.snapshot_doc()
        self.last_switch: dict[str, datetime] = {}
        self.last_saved: dict[str, Any] | None = None
        self._stopped_at: datetime | None = None
        self._reloaded = hass.state is CoreState.running  # nur die Integration startet neu
        self._service_calls: deque[str] = deque(maxlen=500)  # Context-IDs der letzten Dienstaufrufe
        # Sofort und nicht erst ab async_start: Start-Automationen laufen womöglich vor uns
        entry.async_on_unload(hass.bus.async_listen(EVENT_CALL_SERVICE, self._service_called))
        self.entities_created: dict[str, set[str]] = {}
        self._sun_cache: dict[tuple[date, str], datetime | None] = {}
        self._unsub_wake: Callable[[], None] | None = None
        self._unsub_states: Callable[[], None] | None = None
        self._unsub: list[Callable[[], None]] = []
        self._sem = asyncio.Semaphore(MAX_PARALLEL_COMMANDS)
        self.sleep: Callable[[float], Awaitable[None]] = asyncio.sleep  # austauschbar für Tests (eingefrorene Uhr)
        self._profile_sent: dict[str, dict[str, Any]] = {}
        self._profile_busy: set[str] = set()
        self._started = False
        self._tasks: set[asyncio.Task[None]] = set()

    # ------------------------------------------------------------ Kontext, Sonne

    def _plan_context(self) -> PlanContext:
        # HA hält die geladene Zeitzone bereit; ein eigenes ZoneInfo-Objekt könnte im Event-Loop von der Platte lesen
        return PlanContext(dt_util.get_default_time_zone(), self._sun, self.salt)

    def _sun(self, day: date, event: str) -> datetime | None:
        key = (day, event)
        if key not in self._sun_cache:
            if len(self._sun_cache) > 4000:
                self._sun_cache.clear()
            self._sun_cache[key] = get_astral_event_date(self.hass, event, day)
        return self._sun_cache[key]

    @callback
    def _core_config_updated(self, _event: Event) -> None:
        self._sun_cache.clear()
        self.engine.ctx = self._plan_context()
        self._reschedule()

    # ---------------------------------------------------------- Laden, Speichern

    def collect(self) -> dict[str, Any]:
        """Gesamter Store-Inhalt (Konfiguration + Laufzeit)."""
        groups = [
            group_to_json(g, self.meta.setdefault(g.id, GroupMeta()), archived=False)
            for g in self.engine.groups.values()
        ] + [
            group_to_json(g, self.meta.setdefault(g.id, GroupMeta()), archived=True)
            for g in self.engine.archived.values()
        ]
        return {
            "salt": self.salt,
            "master_enabled": self.engine.master,
            "settings": settings_to_json(self.engine.settings, self.history.days),
            "revision": self.revision,
            "groups": groups,
            "config_history": self.config_history.copy(),
            "templates": self.templates.copy(),
            "tour_seen": self.tour_seen.copy(),
            **runtime_to_json(self.engine.runtime_state(self._stopped_at)),
        }

    def _persist(self, *, now: bool = False) -> None:
        """Konfiguration + Laufzeit sichern (1 s verzögert, bei Strukturänderung sofort); nur bei Änderung."""
        snapshot = self.collect()
        if snapshot == self.last_saved:
            return
        self.last_saved = snapshot
        if now:
            self._create_task(self.config_store.async_save(snapshot))
        else:
            self.config_store.async_delay_save(lambda: snapshot)

    def _create_task(self, coro: Any) -> None:
        task = self.entry.async_create_background_task(self.hass, coro, f"{DOMAIN}_task")
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    # ------------------------------------------------------------------- Start

    async def async_start(self, _hass: HomeAssistant | None = None) -> None:
        """Nach HA-Start: Zustände einlesen, Listener anmelden, Engine starten (4.14)."""
        if self._started:
            return
        self._started = True
        now = dt_util.utcnow()
        if self.history.entries:
            previous = self.history.entries[-1]
            if previous[0] < now.timestamp():
                # Nach hartem Abbruch ist nur das letzte gespeicherte Lebenszeichen belegt.
                kind = "offline" if previous[3] == "ha_stop" else "unknown"
                self.engine.log_event(now, "history_gap", detail=f"{kind}:{previous[0]}")
        self._check_registry_ids()
        self._load_states(now)
        self.engine.start(now, reloaded=self._reloaded)
        self.engine.log_event(now, "ha_start")
        self._persist(now=True)  # Stand vom Beenden ist verbraucht: Nach einem Absturz darf er nicht noch einmal gelten
        self._subscribe()
        self._unsub.append(self.hass.bus.async_listen(EVENT_HOMEASSISTANT_STOP, self._ha_stop))
        self._unsub.append(self.hass.bus.async_listen("core_config_updated", self._core_config_updated))
        self._unsub.append(self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, self._registry_updated))
        self._unsub.append(
            async_track_time_interval(self.hass, self._safety_tick, timedelta(seconds=SAFETY_TICK_SECONDS))
        )
        self._refresh_issues()
        self._after([], now)

    async def _ha_stop(self, _event: Event) -> None:
        self.async_stop()
        await self.history.async_flush()
        await self.config_store.async_save(self.collect())  # mit Anwesenheit, damit der Neustart sie fortsetzt

    @callback
    def async_stop(self) -> None:
        """Unload: Timer, Listener, Tasks (Spezifikation 10)."""
        if self._started:
            now = dt_util.utcnow()
            self._stopped_at = now
            self.engine.log_event(now, "ha_stop")
            self.history.add(self.engine.take_log())
            self.history.trim(now)
        self._started = False
        for unsub in (self._unsub_wake, self._unsub_states, *self._unsub):
            if unsub:
                unsub()
        self._unsub_wake = self._unsub_states = None
        self._unsub.clear()
        for task in list(self._tasks):
            task.cancel()
        self._tasks.clear()

    def _tracked_devices(self) -> set[str]:
        return {m.entity_id for g in self.engine.groups.values() for m in g.members}

    def _tracked_sources(self, groups: Iterable[Group] | None = None) -> set[str]:
        ids: set[str] = set()
        for g in self.engine.groups.values() if groups is None else groups:
            configs = [g.presence, *(s.presence for s in g.subgroups if s.presence is not None)]
            ids.update(s.entity_id for c in configs for s in c.sources)
        return ids

    def _check_registry_ids(self) -> None:
        """Abgleich mit der Registry (4.1): Umbenennungen nachziehen, die passierten, während wir nicht geladen waren;
        ein anderes Gerät unter derselben Entity-ID erst nach Bestätigung zuordnen."""
        registry = er.async_get(self.hass)
        self.unconfirmed.clear()
        for groups in (self.engine.groups, self.engine.archived):
            for gid, group in list(groups.items()):
                ids = self.meta[gid].registry_ids if gid in self.meta else {}
                for m in group.members:
                    rid = ids.get(m.id)
                    if not rid:
                        continue  # ohne unique_id: nur über die Entity-ID
                    entry = registry.async_get(rid)
                    if entry is not None and entry.entity_id != m.entity_id:
                        if groups is self.engine.archived and m.entity_id in self._tracked_devices():
                            # Der alte Name gehört inzwischen einem aktiven Gerät. Nur das
                            # Archivmitglied folgt seiner ID, nicht die aktive Gruppe samt Historie.
                            archived = groups[gid]
                            members = tuple(
                                replace(x, entity_id=entry.entity_id) if x.id == m.id else x for x in archived.members
                            )
                            groups[gid] = replace(archived, members=members)
                            self.meta[gid].revision += 1
                        else:
                            self._follow_rename(m.entity_id, entry.entity_id)
                    elif entry is None and (other := registry.async_get(m.entity_id)) is not None and other.id != rid:
                        self.unconfirmed.add((gid, m.id))

    def _registry_ids_for(self, group: Group, meta: GroupMeta) -> dict[str, str | None]:
        """Registry-IDs nach dem Speichern. Unbestätigte Geräte behalten ihre alte ID (Speichern ist keine Bestätigung);
        wurde ihr Gerät getauscht oder entfernt, ist die Frage erledigt."""
        old = self.engine.groups.get(group.id) or self.engine.archived.get(group.id)
        before = {m.id: m.entity_id for m in old.members} if old else {}
        ids: dict[str, str | None] = {}
        for m in group.members:
            key = (group.id, m.id)
            if before.get(m.id) == m.entity_id and (key in self.unconfirmed or self._registry_id(m.entity_id) is None):
                ids[m.id] = meta.registry_ids.get(m.id)
            else:
                self.unconfirmed.discard(key)
                ids[m.id] = self._registry_id(m.entity_id)
        for mid in set(before) - {m.id for m in group.members}:
            self.unconfirmed.discard((group.id, mid))
        return ids

    def confirm_member(self, group_id: str, member_id: str) -> None:
        """Reparatur „ist das richtige Gerät“: neues Gerät unter dieser Entity-ID übernehmen."""
        group = self.engine.groups.get(group_id)
        member = group.member(member_id) if group else None
        if group is None or member is None:
            raise DecorError("unknown_member")
        self.unconfirmed.discard((group_id, member_id))
        self.meta[group_id].registry_ids[member_id] = self._registry_id(member.entity_id)
        self._load_states(dt_util.utcnow())
        self._persist(now=True)
        self._refresh_issues()
        self._after(self.engine.reconcile_all(dt_util.utcnow()), dt_util.utcnow())

    def _unconfirmed_entities(self) -> set[str]:
        out: set[str] = set()
        for gid, mid in self.unconfirmed:
            group = self.engine.groups.get(gid)
            member = group.member(mid) if group else None
            if member is not None:
                out.add(member.entity_id)
        return out

    def _sync_device(self, entity_id: str) -> None:
        state = self.hass.states.get(entity_id)
        exists = state is not None or er.async_get(self.hass).async_get(entity_id) is not None
        if entity_id in self._unconfirmed_entities():
            exists = False  # gilt bis zur Bestätigung als fehlend: keine Befehle an ein fremdes Gerät
        self.engine.set_device(entity_id, state.state if state else None, exists=exists)

    def _load_states(self, _now: datetime, extra: Iterable[str] = ()) -> None:
        for entity_id in self._tracked_devices() | set(extra):
            self._sync_device(entity_id)
        self._load_sources(self.engine.groups.values())

    def _load_sources(self, groups: Iterable[Group]) -> None:
        # Für bekannte Quellen gilt der Beginn der Abwesenheit, nicht der letzte Zonenwechsel.
        for entity_id in self._tracked_sources(groups) - self.engine.sources.keys():
            state = self.hass.states.get(entity_id)
            self.engine.sources[entity_id] = SourceView(
                state.state if state else None, state.last_changed if state else None
            )

    def _subscribe(self) -> None:
        if self._unsub_states:
            self._unsub_states()
        devices, sources = self._tracked_devices(), self._tracked_sources()
        for unused in self.engine.sources.keys() - sources:
            self.engine.forget_source(unused)
            self._renamed_sources.pop(unused, None)
        unsubs = []
        if devices:
            unsubs.append(async_track_state_change_event(self.hass, devices, self._device_event))
        if sources:
            unsubs.append(async_track_state_change_event(self.hass, sources, self._source_event))

        def unsub() -> None:
            for u in unsubs:
                u()

        self._unsub_states = unsub

    # --------------------------------------------------------------- Ereignisse

    @staticmethod
    def _before_rename[V](known: dict[str, tuple[datetime, V]], event: Event[EventStateChangedData]) -> V | None:
        """Letzter Stand unter dem alten Namen, wenn ``event`` das erste Erscheinen kurz nach dem Umbenennen ist.

        Den neuen Zustand schreibt HA je nach Reihenfolge der Listener vor oder nach ``_follow_rename``, gemeldet
        wird er immer erst danach. Deshalb setzt nur diese Meldung das alte Gerät bzw. die alte Quelle fort.
        """
        if event.data["old_state"] is not None or event.data["new_state"] is None:
            return None
        renamed = known.pop(event.data["entity_id"], None)
        return renamed[1] if renamed and dt_util.utcnow() - renamed[0] <= timedelta(seconds=5) else None

    @staticmethod
    def _remember_rename[V](known: dict[str, tuple[datetime, V]], old: str, new: str, view: V, now: datetime) -> None:
        """Stand vor dem Umbenennen merken, bis sich die Entität unter dem neuen Namen meldet."""
        limit = now - timedelta(seconds=5)
        if (waiting := known.pop(old, None)) is not None and waiting[0] >= limit:
            view = waiting[1]  # unter ``old`` noch nie gemeldet: Es gilt weiter der Stand davor.
        for stale in [entity_id for entity_id, (since, _) in known.items() if since < limit]:
            del known[stale]
        known[new] = (now, view)

    @callback
    def _service_called(self, event: Event) -> None:
        self._service_calls.append(event.context.id)

    @callback
    def _device_event(self, event: Event[EventStateChangedData]) -> None:
        now = dt_util.utcnow()
        entity_id = event.data["entity_id"]
        new, old = event.data["new_state"], event.data["old_state"]
        if new is None:  # Entität verschwunden
            self._sync_device(entity_id)
            self._refresh_issues()
            self._after([], now)
            return
        c = new.context
        ctx = ContextInfo(c.id, c.parent_id, c.user_id, c.id in self._service_calls)
        if old is None or entity_id in self._unconfirmed_entities():  # erstes Erscheinen: Anfangszustand, kein Ereignis
            self._sync_device(entity_id)
            self._refresh_issues()  # kann eine HA-Gruppe sein (Mitglieder erst jetzt bekannt)
            commands: list[Command] = []
            if (previous := self._before_rename(self._renamed_devices, event)) is None:
                commands = self.engine.device_changed(entity_id, new.state, ContextInfo(), now, first_seen=True)
            elif previous.state != new.state:
                self.engine.devices[entity_id].state = previous.state
                commands = self.engine.device_changed(entity_id, new.state, ctx, now)
            self._after(commands, now)
            return
        if old.attributes.get("entity_id") != new.attributes.get("entity_id"):
            self._refresh_issues()  # HA-Gruppe hat andere Mitglieder: Konflikte neu prüfen (4.1)
        commands = self.engine.device_changed(entity_id, new.state, ctx, now)
        if old.state == new.state == "on" and any(
            old.attributes.get(k) != new.attributes.get(k)
            for k in (ATTR_BRIGHTNESS, ATTR_RGB_COLOR, "color_mode", "color_temp_kelvin", "effect")
        ):
            key = self.engine._key_of(entity_id)
            group = self.engine.groups.get(key[0]) if key else None
            if (
                key
                and group
                and any(
                    p.brightness is not None or p.rgb is not None
                    for w in group.windows
                    for p in w.light_profiles.get(key[1], ())
                )
            ):
                self.engine.light_attributes_changed(entity_id, ctx, now)
        self._after(commands, now)

    @callback
    def _source_event(self, event: Event[EventStateChangedData]) -> None:
        now = dt_util.utcnow()
        entity_id, new = event.data["entity_id"], event.data["new_state"]
        changed = new.last_changed if new else now
        if new and (previous := self._before_rename(self._renamed_sources, event)) is not None:
            # Auch „außer Haus seit“ gilt über Zonen hinweg weiter (source_changed).
            self.engine.sources[entity_id] = previous
            if previous.state == new.state:
                changed = previous.last_changed or changed
        self._after(self.engine.source_changed(entity_id, new.state if new else None, now, changed), now)

    @callback
    def _registry_updated(self, event: Event[er.EventEntityRegistryUpdatedData]) -> None:
        data = event.data
        if data["action"] == "update" and "entity_id" in data.get("changes", {}) and (old := data.get("old_entity_id")):
            self._follow_rename(old, data["entity_id"])
        if self._tracked_devices() & {data["entity_id"], data.get("old_entity_id", "")}:
            self._check_registry_ids()
            self._sync_device(data["entity_id"])
            self._refresh_issues()
            self._after([], dt_util.utcnow())

    def _follow_rename(self, old: str, new: str) -> None:
        """Mitglieder und Anwesenheitsquellen auch in wiederherstellbaren Ständen nachziehen."""

        def renamed(config: PresenceConfig) -> PresenceConfig:
            return replace(
                config,
                sources=tuple(replace(src, entity_id=new) if src.entity_id == old else src for src in config.sources),
            )

        def references(value: Any) -> Any:
            if isinstance(value, list):
                return [references(item) for item in value]
            if isinstance(value, dict):
                return {k: new if k == "entity_id" and v == old else references(v) for k, v in value.items()}
            return value

        changed = False
        for groups in (self.engine.groups, self.engine.archived):
            for gid, group in groups.items():
                updated = replace(
                    group,
                    members=tuple(replace(m, entity_id=new) if m.entity_id == old else m for m in group.members),
                    presence=renamed(group.presence),
                    subgroups=tuple(
                        replace(sub, presence=renamed(sub.presence)) if sub.presence else sub for sub in group.subgroups
                    ),
                )
                if updated != group:
                    groups[gid] = updated
                    self.meta[gid].revision += 1
                    changed = True
        if changed:
            now = dt_util.utcnow()
            self.engine.rename_device(old, new)
            if (device := self.engine.devices.pop(old, None)) is not None:
                self._remember_rename(self._renamed_devices, old, new, device, now)
                self._sync_device(new)
            if (source := self.engine.rename_source(old, new)) is not None:
                self._remember_rename(self._renamed_sources, old, new, source, now)
            self._subscribe()
            self.commit_config("entity_renamed")

        # Erst nach commit_config: Auch der dort ggf. angelegte Ausgangsstand zählt.
        for entries in (self.config_history, self.templates):
            for index, entry in enumerate(entries):
                updated_entry = references(entry)
                if updated_entry != entry:
                    entries[index] = updated_entry
                    changed = True
        if changed:
            self._persist(now=True)
            async_dispatcher_send(self.hass, SIGNAL_UPDATE)

    @callback
    def _safety_tick(self, _now: datetime) -> None:
        """Nur gegen verpasste Punkte (Uhrsprung); schaltet nichts, was nicht fällig ist (4.14)."""
        now = dt_util.utcnow()
        self._after(self.engine.tick(now), now)

    # ---------------------------------------------------------------- Zeitgeber

    @callback
    def _reschedule(self) -> None:
        if self._unsub_wake:
            self._unsub_wake()
            self._unsub_wake = None
        if not self._started:
            return
        wake = self.engine.next_wakeup(dt_util.utcnow())
        if any(
            (len(points) > 1 or len(group.windows) > 1)
            and (points[0].brightness is not None or points[0].rgb is not None)
            for group in self.engine.groups.values()
            for w in group.windows
            for points in w.light_profiles.values()
            if points
        ):
            minute = dt_util.utcnow().replace(second=0, microsecond=0) + timedelta(minutes=1)
            wake = min(wake, minute) if wake is not None else minute
        if wake is not None:
            self._unsub_wake = async_track_point_in_utc_time(self.hass, self._wake, wake)

    @callback
    def _wake(self, _now: datetime) -> None:
        self._unsub_wake = None
        now = dt_util.utcnow()
        self._after(self.engine.tick(now), now)

    # ------------------------------------------------------------ Nachbearbeitung

    @callback
    def _after(self, commands: list[Command], now: datetime | None = None) -> None:
        """Nach jedem Engine-Aufruf: Befehle senden, Verlauf, Speichern, Entitäten, Timer."""
        now = now or dt_util.utcnow()
        entries = self.engine.take_log()
        if entries:
            self.history.add(entries)
            for e in entries:
                if e.kind == "manual_detected":
                    self._fire_override(e.group_id, e.member_id, e.detail)
                elif e.kind == "offline" and (found := self.engine._member((e.group_id, e.member_id))):
                    # Etwas verpasst, bevor es unter dem neuen Namen da war: Rückkehr mit Abgleich, keine Fortsetzung.
                    self._renamed_devices.pop(found[1].entity_id, None)
            self.history.async_schedule_save(now)
        self._persist()
        if commands:
            for c in commands:
                self.last_switch[c.group_id] = now
            self._create_task(self._async_send(commands))
        self._sync_light_profiles(now)
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)
        self._reschedule()

    def _fire_override(self, group_id: str, member_id: str, detail: str) -> None:
        group = self.engine.groups.get(group_id)
        member = group.member(member_id) if group else None
        if member is None:
            return
        # "<source>:<on|off>:<reason>[:temp]"; bei einem Benutzer ist die Quelle "user:<id>" (enthält einen Doppelpunkt)
        parts = detail.split(":") + ["", "", ""]
        source, state = parts[0], parts[2] if parts[0] == "user" else parts[1]
        override = self.engine.overrides.get((group_id, member_id))
        self.hass.bus.async_fire(
            EVENT_OVERRIDE,
            {
                "entity_id": member.entity_id,
                "state": state,
                "source": source,
                "until": override.until.isoformat() if override else None,
                "group_id": group_id,
                "group_name": group.name if group else "",
            },
        )

    def _fire_switch(self, cmd: Command, context: Context) -> None:
        group = self.engine.groups.get(cmd.group_id)
        reason = cmd.reason
        event = EVENT_CATCHUP if reason in ("reconcile", "back_online") else EVENT_SWITCH
        window = ""
        if reason.startswith("plan:"):
            _, _, window_id = reason.split(":", 2)
            found = group.window(window_id) if group else None
            window = (found.label or found.id) if found else window_id
        self.hass.bus.async_fire(
            event,
            {
                "entity_id": cmd.entity_id,
                "state": "on" if cmd.target else "off",
                "group_id": cmd.group_id,
                "group_name": group.name if group else "",
                "reason": reason.split(":", 1)[0],
                "window": window,
            },
            context=context,
        )

    async def _async_send(self, commands: list[Command]) -> None:
        results = await asyncio.gather(*(self._send_one(c) for c in commands), return_exceptions=True)
        for result in results:
            if isinstance(result, Exception):
                _LOGGER.error("Versand fehlgeschlagen: %r", result, exc_info=result)

    def _light_payload(
        self,
        group: Group,
        member: Member,
        now: datetime,
        *,
        switching_on: bool = False,
    ) -> tuple[dict[str, Any], float] | None:
        if not self.engine.profile_allowed(group.id, member.id, now):
            return None
        state = self.hass.states.get(member.entity_id)
        if state is None or state.state not in (("on", "off") if switching_on else ("on",)):
            return None
        active = active_light_profile(group, member, now, self.engine.ctx)
        if active is None:
            return None
        piece, points = active
        minute = now.replace(second=0, microsecond=0)
        features = state.attributes.get(ATTR_SUPPORTED_FEATURES, 0)
        transition = 0.0
        if switching_on:
            sample_at = now
        elif len(points) > 1 and features & LightEntityFeature.TRANSITION:
            sample_at = min(minute + timedelta(minutes=1), piece.end)
            transition = (sample_at - now).total_seconds()
        else:
            sample_at = max(minute, piece.start)
        point = interpolate_light(points, (sample_at - piece.start) / (piece.end - piece.start))
        modes = set(state.attributes.get(ATTR_SUPPORTED_COLOR_MODES) or ())
        payload: dict[str, Any] = {}
        if point.brightness is not None and (not modes or modes & COLOR_MODES_BRIGHTNESS):
            payload[ATTR_BRIGHTNESS] = round(point.brightness * 255 / 100)
        if point.rgb is not None and (not modes or modes & COLOR_MODES_COLOR):
            payload[ATTR_RGB_COLOR] = tuple(round(v) for v in point.rgb)
        return (payload, transition) if payload else None

    def _sync_light_profiles(self, now: datetime) -> None:
        if not self._started:
            return
        active: set[str] = set()
        for group in self.engine.groups.values():
            profiled = {mid for w in group.windows for mid in w.light_profiles}
            for member in group.members:
                if member.id not in profiled:
                    continue
                entity = member.entity_id
                profile = self._light_payload(group, member, now)
                if profile is None:
                    continue
                active.add(entity)
                state = self.hass.states.get(entity)
                if (
                    entity not in self._profile_busy
                    and self.engine.profile_can_update(entity)
                    and self._profile_sent.get(entity) != profile[0]
                    and state is not None
                    and not all(state.attributes.get(k) == v for k, v in profile[0].items())
                ):
                    self._profile_busy.add(entity)
                    self._create_task(self._send_light_profile(group.id, member.id, entity))
        self._profile_sent = {entity: val for entity, val in self._profile_sent.items() if entity in active}

    async def _send_light_profile(self, group_id: str, member_id: str, entity_id: str) -> None:
        try:
            async with self._sem:
                group = self.engine.groups.get(group_id)
                member = group.member(member_id) if group else None
                if (
                    group is None
                    or member is None
                    or member.entity_id != entity_id
                    or not self._started
                    or not self.engine.profile_can_update(entity_id)
                ):
                    return
                now = dt_util.utcnow()
                profile = self._light_payload(group, member, now)
                if profile is None:
                    return
                payload, transition = profile
                if self._profile_sent.get(entity_id) == payload:
                    return
                self._profile_sent[entity_id] = payload
                async with asyncio.timeout(COMMAND_TIMEOUT):
                    await self.hass.services.async_call(
                        "light",
                        SERVICE_TURN_ON,
                        {
                            ATTR_ENTITY_ID: entity_id,
                            **payload,
                            **({ATTR_TRANSITION: transition} if transition else {}),
                        },
                        blocking=True,
                        context=Context(id=self.engine.light_context(now)),
                    )
        except (TimeoutError, HomeAssistantError) as err:
            self._profile_sent.pop(entity_id, None)
            _LOGGER.debug("Lichtprofil für %s fehlgeschlagen: %s", entity_id, err)
        finally:
            self._profile_busy.discard(entity_id)

    async def _send_one(self, cmd: Command) -> None:
        if cmd.delay_ms:
            await self.sleep(cmd.delay_ms / 1000)
        async with self._sem:
            if not self.engine.still_valid(cmd, dt_util.utcnow()):
                _LOGGER.debug("Befehl für %s überholt, verworfen", cmd.entity_id)  # 5.6: vor jedem Versand prüfen
                self._after([])
                return
            domain = cmd.entity_id.split(".", 1)[0]
            payload: dict[str, Any] = {ATTR_ENTITY_ID: cmd.entity_id}
            if domain == "light" and cmd.target and not cmd.direct:
                group = self.engine.groups.get(cmd.group_id)
                member = group.member(cmd.member_id) if group else None
                if group and member:
                    profile = self._light_payload(group, member, dt_util.utcnow(), switching_on=True)
                    if profile is not None:
                        self._profile_sent[cmd.entity_id] = profile[0]
                        payload.update(profile[0])
            try:
                async with asyncio.timeout(COMMAND_TIMEOUT):
                    context = Context(id=cmd.ctx_id)
                    self._fire_switch(cmd, context)
                    self.engine.mark_sent(cmd)
                    await self.hass.services.async_call(
                        domain,
                        SERVICE_TURN_ON if cmd.target else SERVICE_TURN_OFF,
                        payload,
                        blocking=True,
                        context=context,
                    )
            except (TimeoutError, HomeAssistantError) as err:
                if ATTR_BRIGHTNESS in payload or ATTR_RGB_COLOR in payload:
                    self._profile_sent.pop(cmd.entity_id, None)
                _LOGGER.debug("Befehl an %s fehlgeschlagen: %s", cmd.entity_id, err)  # Engine wiederholt (10 s, 60 s)

    # ----------------------------------------------------------- Direkte Befehle

    def _go(self, commands: list[Command]) -> None:
        self._after(commands)

    def master_switch(self, enabled: bool) -> None:
        self._go(self.engine.set_master(enabled, dt_util.utcnow()))

    def automation_switch(self, group_id: str, enabled: bool, subgroup_id: str | None = None) -> None:
        self._go(self.engine.set_automation(group_id, enabled, dt_util.utcnow(), subgroup_id=subgroup_id))

    def deko_switch(self, group_id: str, state: bool, user_id: str | None = None) -> None:
        self._go(self.engine.switch(group_id, state, dt_util.utcnow(), user_id=user_id))

    def switch_temporarily(
        self,
        group_id: str,
        state: bool,
        *,
        duration: timedelta | None = None,
        until: datetime | None = None,
        user_id: str | None = None,
    ) -> None:
        if (duration is None) == (until is None):
            raise DecorError("duration_or_until")
        now = dt_util.utcnow()
        until = dt_util.as_utc(until) if until is not None else None
        try:
            commands = self.engine.switch_temporarily(
                group_id, state, now, until=until, duration=duration, user_id=user_id
            )
        except ValueError as err:
            raise DecorError("until_in_past") from err
        self._go(commands)

    def pause(self, group_id: str, *, duration: timedelta | None = None, until: datetime | None = None) -> None:
        if (duration is None) == (until is None):
            raise DecorError("duration_or_until")
        now = dt_util.utcnow()
        end = dt_util.as_utc(until) if until is not None else now + (duration or timedelta(0))
        if end <= now:
            raise DecorError("until_in_past")
        self.engine.pause(group_id, end, now)
        self._after([], now)

    def clear_override(self, group_id: str) -> None:
        self._go(self.engine.clear_override(group_id, dt_util.utcnow()))

    def command_switch(
        self,
        group_id: str,
        state: bool,
        *,
        members: Iterable[str] | None = None,
        subgroup_id: str | None = None,
        user_id: str | None = None,
    ) -> None:
        """Schalten aus dem Panel (4.7) für Gerät, Untergruppe oder Gruppe; Context trägt den Benutzer."""
        self._require_scope(group_id, members, subgroup_id)
        self._go(
            self.engine.switch(
                group_id, state, dt_util.utcnow(), members=members, subgroup_id=subgroup_id, user_id=user_id
            )
        )

    def command_temporarily(
        self,
        group_id: str,
        state: bool,
        *,
        duration: timedelta | None = None,
        until: datetime | None = None,
        members: Iterable[str] | None = None,
        subgroup_id: str | None = None,
        user_id: str | None = None,
    ) -> None:
        if (duration is None) == (until is None):
            raise DecorError("duration_or_until")
        self._require_scope(group_id, members, subgroup_id)
        now = dt_util.utcnow()
        try:
            commands = self.engine.switch_temporarily(
                group_id,
                state,
                now,
                until=dt_util.as_utc(until) if until is not None else None,
                duration=duration,
                members=members,
                subgroup_id=subgroup_id,
                user_id=user_id,
            )
        except ValueError as err:
            raise DecorError("until_in_past") from err
        self._go(commands)

    def command_clear_override(
        self, group_id: str, *, members: Iterable[str] | None = None, subgroup_id: str | None = None
    ) -> None:
        self._require_scope(group_id, members, subgroup_id)
        self._go(self.engine.clear_override(group_id, dt_util.utcnow(), members=members, subgroup_id=subgroup_id))

    def pause_until_dawn(self, group_id: str) -> datetime:
        """Pause bis Tagesanbruch (Sonnenaufgang +30 min); ohne Sonnenaufgang → DecorError."""
        from .planner import next_dawn  # nur hier gebraucht

        end = next_dawn(dt_util.utcnow(), self.engine.ctx)
        if end is None:
            raise DecorError("no_dawn")
        self.pause(group_id, until=end)
        return end

    def _require_scope(self, group_id: str, members: Iterable[str] | None, subgroup_id: str | None) -> None:
        group = self.engine.groups.get(group_id)
        if group is None:
            raise DecorError("unknown_group")
        if subgroup_id is not None and group.subgroup(subgroup_id) is None:
            raise DecorError("unknown_subgroup")
        if members is not None and any(group.member(m) is None for m in members):
            raise DecorError("unknown_member")

    def end_season(self, group_ids: Iterable[str], *, turn_off: bool = False) -> None:
        ids = list(group_ids)
        self._go(self.engine.end_season(ids, dt_util.utcnow(), turn_off=turn_off))
        self._bump(ids)  # Deko-Namen gelöscht = Gruppe geändert

    def _bump(self, group_ids: Iterable[str]) -> None:
        """Gruppen-Revision erhöhen, wenn sich ihr Inhalt ohne ``async_save_group`` geändert hat."""
        for gid in group_ids:
            if gid in self.meta:
                self.meta[gid].revision += 1

    def entity_problems(self, group: Group) -> list[tuple[str, str]]:
        """Nur Schalter und Lichter, keine eigenen Entitäten der Integration (4.1). ``(member_id, code)``."""
        registry = er.async_get(self.hass)
        found: list[tuple[str, str]] = []
        for m in group.members:
            if not valid_entity_id(m.entity_id) or m.entity_id.split(".", 1)[0] not in ("switch", "light"):
                found.append((m.id, "invalid_entity"))
            elif (entry := registry.async_get(m.entity_id)) is not None and entry.platform == DOMAIN:
                found.append((m.id, "own_entity"))
        return found

    def _check_entities(self, group: Group) -> None:
        if problems := self.entity_problems(group):
            raise InvalidGroupError(f"members.{mid}: {code}" for mid, code in problems)

    def start_season(self, group_ids: Iterable[str]) -> None:
        self._go(self.engine.start_season(list(group_ids), dt_util.utcnow()))

    # --------------------------------------------------------------- Gruppen

    def _expand(self, entity_id: str, _seen: frozenset[str] = frozenset()) -> set[str]:
        """Gruppen-Entitäten (``light.deko_alle``) rekursiv auf ihre Mitglieder auflösen (4.1)."""
        result = {entity_id}
        if entity_id in _seen:
            return result
        state = self.hass.states.get(entity_id)
        members = state.attributes.get("entity_id") if state else None
        if isinstance(members, list | tuple):
            for member in members:
                if isinstance(member, str):
                    result |= self._expand(member, _seen | {entity_id})
        return result

    def find_conflicts(self, groups: Iterable[Group]) -> list[MemberConflict]:
        """Überschneidungen zwischen Geräten aktiver Gruppen, HA-Gruppen aufgelöst (auch innerhalb einer Gruppe)."""
        items = [(g, m, self._expand(m.entity_id)) for g in groups for m in g.members]
        found: list[MemberConflict] = []
        for i, (ga, ma, ea) in enumerate(items):
            for gb, mb, eb in items[i + 1 :]:
                if ea & eb:
                    found.append(MemberConflict(ga.id, ma.id, ma.entity_id, gb.id, mb.id, mb.entity_id))
        return found

    def _check_conflicts(self, group: Group) -> None:
        mine = {e for m in group.members for e in self._expand(m.entity_id)}
        for other in self.engine.groups.values():
            if other.id == group.id:
                continue
            for m in other.members:
                if self._expand(m.entity_id) & mine:
                    raise DeviceConflictError(f"{m.entity_id} → {other.name or other.id}")

    def update_conflicts(self, now: datetime | None = None) -> None:
        """Konflikte neu bestimmen (nach HA-Gruppenänderungen, Speichern, Start); neue gehen in den Verlauf."""
        found = self.find_conflicts(self.engine.groups.values())
        known = {c.key for c in self.member_conflicts}
        self.member_conflicts = found
        now = now or dt_util.utcnow()
        for c in found:
            if c.key not in known:
                self.engine.log_event(now, "member_conflict", c.group_id, f"{c.entity_id}|{c.other_entity_id}")

    def _registry_id(self, entity_id: str) -> str | None:
        entry = er.async_get(self.hass).async_get(entity_id)
        return entry.id if entry else None

    def async_save_group(self, group: Group, *, expected_revision: int | None = None) -> int:
        """Gruppe anlegen oder ändern (atomar, mit Revision). Gibt die neue Revision zurück."""
        problems = [f"{i.path}: {i.code}" for i in validate_group(group, self.engine.ctx) if i.severity == "error"]
        if problems:
            raise InvalidGroupError(problems)
        self._check_entities(group)
        if group.id in self.engine.archived:
            raise DecorError("group_archived")
        meta = self.meta.get(group.id)
        if meta is not None and expected_revision is not None and meta.revision != expected_revision:
            raise StaleRevisionError
        self._check_conflicts(group)
        now = dt_util.utcnow()
        for m in group.members:
            self._sync_device(m.entity_id)
        meta = meta or GroupMeta(revision=0)
        meta.registry_ids = self._registry_ids_for(group, meta)
        meta.revision += 1
        self.meta[group.id] = meta
        old = self.engine.groups.get(group.id)
        self._load_sources([group])
        try:
            commands = self.engine.update_group(group, now)
        except ConflictError as err:
            raise DeviceConflictError(str(err)) from err
        self._load_states(now)
        self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        if old is not None:
            self._sync_registry(old, group)
        async_dispatcher_send(self.hass, SIGNAL_GROUPS_CHANGED, {group.id})
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)
        return meta.revision

    def _sync_registry(self, old: Group, new: Group) -> None:
        """Umbenennung → Gerätename; gelöschte Untergruppen → Entität aus der Registry."""
        devices, registry = dr.async_get(self.hass), er.async_get(self.hass)
        device = devices.async_get_device_by_identifier(device_identifier(new.id), self.entry.entry_id)
        if device is not None and (device.name != new.name or device.model != new.occasion.value):
            devices.async_update_device(device.id, name=new.name, model=new.occasion.value)
        gone = {s.id for s in old.subgroups} - {s.id for s in new.subgroups}
        for sid in gone:
            uid = f"{new.id}_{sid}_subgroup_automation"
            if entity_id := registry.async_get_entity_id("switch", DOMAIN, uid):
                registry.async_remove(entity_id)
            self._forget_entities(new.id, only=[uid])

    # Entitäten-Registry der Gruppe

    def group_entities(self, group_id: str) -> list[er.RegistryEntry]:
        registry = er.async_get(self.hass)
        device = dr.async_get(self.hass).async_get_device_by_identifier(
            device_identifier(group_id), self.entry.entry_id
        )
        return er.async_entries_for_device(registry, device.id, include_disabled_entities=True) if device else []

    def archive_group(self, group_id: str, *, with_devices: bool = True, turn_off: bool = False) -> list[ReleaseResult]:
        """Archivieren (4.11): schaltet nie wieder, Entitäten und Gerät deaktiviert (IDs bleiben)."""
        if group_id not in self.engine.groups:
            raise DecorError("unknown_group")
        now = dt_util.utcnow()
        registry, devices = er.async_get(self.hass), dr.async_get(self.hass)
        entities = self.group_entities(group_id)
        meta = self.meta.setdefault(group_id, GroupMeta())
        meta.archive_at, meta.archive_with_devices = now, with_devices
        meta.enabled_entities = [e.unique_id for e in entities if e.disabled_by is None]
        commands, results = self.engine.archive_group(group_id, now, turn_off=turn_off)
        if not with_devices:
            self.engine.archived[group_id] = with_members(self.engine.archived[group_id], ())
        meta.revision += 1
        for entry in entities:
            if entry.disabled_by is None:
                registry.async_update_entity(entry.entity_id, disabled_by=er.RegistryEntryDisabler.INTEGRATION)
        device = devices.async_get_device_by_identifier(device_identifier(group_id), self.entry.entry_id)
        if device is not None:
            devices.async_update_device(device.id, disabled_by=dr.DeviceEntryDisabler.INTEGRATION)
        self._forget_entities(group_id)
        self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        return results

    def _forget_entities(self, group_id: str, *, only: Iterable[str] | None = None) -> None:
        """Gemerkte Entitäten einer Gruppe vergessen, damit sie später neu angelegt werden können."""
        prefix = f"{group_id}_"
        for created in self.entities_created.values():
            for uid in [u for u in created if u.startswith(prefix) and (only is None or u in only)]:
                created.discard(uid)

    def replaced_members(self, group: Group) -> set[str]:
        """Im Archiv kann ein anderes Gerät dieselbe Entity-ID übernommen haben."""
        ids = self.meta[group.id].registry_ids
        return {
            m.id
            for m in group.members
            if (saved := ids.get(m.id)) and (current := self._registry_id(m.entity_id)) and current != saved
        }

    def restore_group(
        self,
        group_id: str,
        *,
        automation_on: bool = True,
        move: Iterable[str] = (),
        drop: Iterable[str] = (),
    ) -> None:
        """Wiederherstellen (4.11): gesperrt bei Konflikt; Entitäten wieder aktiv; altes Laufzeitwissen bleibt weg.

        ``move``: Mitglieds-IDs dieser Gruppe, deren Geräte aus anderen aktiven Gruppen hierher wandern (ohne Aus).
        ``drop``: Geräte, die diese Gruppe nicht mitnimmt (z. B. fehlende). Alles wird vorher geprüft; bleibt ein
        Konflikt, ändert sich nichts.
        """
        group = self.engine.archived.get(group_id)
        if group is None:
            raise DecorError("unknown_group")
        drop_ids, move_ids = set(drop), set(move)
        if any(group.member(m) is None for m in drop_ids | move_ids):
            raise DecorError("unknown_member")
        group = with_members(group, tuple(m for m in group.members if m.id not in drop_ids))
        taking = [self._expand(m.entity_id) for m in group.members if m.id in move_ids]
        upserts: dict[str, Group] = {}
        for other in self.engine.groups.values():
            keep = tuple(om for om in other.members if not any(self._expand(om.entity_id) & e for e in taking))
            if len(keep) != len(other.members):
                upserts[other.id] = with_members(other, keep)
        mine = {e for m in group.members for e in self._expand(m.entity_id)}
        for other in {**self.engine.groups, **upserts}.values():  # Vorprüfung auf dem Endzustand
            for om in other.members:
                if self._expand(om.entity_id) & mine:
                    raise DeviceConflictError(f"{om.entity_id} → {other.name or other.id}")
        if upserts:
            self.apply_groups(upserts)
        self.engine.archived[group_id] = group
        if drop_ids:
            for mid in drop_ids:
                self.meta[group_id].registry_ids.pop(mid, None)
                self.unconfirmed.discard((group_id, mid))
        now = dt_util.utcnow()
        meta = self.meta[group_id]
        replaced = self.replaced_members(group)
        for m in group.members:
            key = (group_id, m.id)
            if m.id in replaced:
                self.unconfirmed.add(key)
                # Beim ersten Abgleich ist die Gruppe noch nicht in der aktiven Gerätesicht.
                self.engine.set_device(m.entity_id, None, exists=False)
            else:
                self.unconfirmed.discard(key)
                self._sync_device(m.entity_id)
        self._load_sources([group])
        try:
            commands = self.engine.restore_group(group_id, now, automation_on=automation_on)
        except ConflictError as err:
            raise DeviceConflictError(str(err)) from err
        registry, devices = er.async_get(self.hass), dr.async_get(self.hass)
        device = devices.async_get_device_by_identifier(device_identifier(group_id), self.entry.entry_id)
        if device is not None:
            devices.async_update_device(device.id, disabled_by=None)
        for entry in self.group_entities(group_id):
            if entry.unique_id in meta.enabled_entities and entry.disabled_by is not None:
                registry.async_update_entity(entry.entity_id, disabled_by=None)
        meta.archive_at, meta.enabled_entities = None, []
        meta.revision += 1
        self._load_states(now)
        self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        async_dispatcher_send(self.hass, SIGNAL_GROUPS_CHANGED, {group_id})

    def delete_group(
        self,
        group_id: str,
        *,
        turn_off: bool = False,
        keep: frozenset[str] = frozenset(),
        defer_subscribe: bool = False,
    ) -> list[ReleaseResult]:
        """Löschen (4.11): Abgabe, Registry wird aufgeräumt. ``keep``: Geräte, die in eine andere Gruppe wandern."""
        if group_id not in self.engine.groups and group_id not in self.engine.archived:
            raise DecorError("unknown_group")
        now = dt_util.utcnow()
        registry, devices = er.async_get(self.hass), dr.async_get(self.hass)
        entities = self.group_entities(group_id)
        commands, results = self.engine.delete_group(group_id, now, turn_off=turn_off, keep=keep)
        for entry in entities:
            registry.async_remove(entry.entity_id)
        device = devices.async_get_device_by_identifier(device_identifier(group_id), self.entry.entry_id)
        if device is not None:
            devices.async_remove_device(device.id)
        self.meta.pop(group_id, None)
        self._forget_entities(group_id)
        # Bei einer Sammeländerung können neue Gruppen dieselben Quellen weiterverwenden.
        if not defer_subscribe:
            self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        return results

    def remove_member(self, group_id: str, member_id: str, *, turn_off: bool = False) -> list[ReleaseResult]:
        """Gerät entfernen = Abgabe (4.11)."""
        group = self.engine.groups.get(group_id)
        if group is None:
            raise DecorError("unknown_group")
        if group.member(member_id) is None:
            raise DecorError("unknown_member")
        self.unconfirmed.discard((group_id, member_id))
        now = dt_util.utcnow()
        commands, results = self.engine.release(group_id, now, members=[member_id], turn_off=turn_off)
        self.meta[group_id].revision += 1
        self.meta[group_id].registry_ids.pop(member_id, None)
        self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        return results

    def replace_member(self, group_id: str, member_id: str, entity_id: str) -> None:
        """Gerät ersetzen (4.1): übernimmt Deko-Name, Untergruppe und Position."""
        group = self.engine.groups.get(group_id)
        member = group.member(member_id) if group else None
        if group is None:
            raise DecorError("unknown_group")
        if member is None:
            raise DecorError("unknown_member")
        updated = with_members(
            group, tuple(replace(m, entity_id=entity_id) if m.id == member_id else m for m in group.members)
        )
        self.apply_groups({group_id: updated})  # prüft auch Doppelungen innerhalb der Gruppe

    def reset_names(
        self, group_id: str, *, subgroup_id: str | None = None, only_main: bool = False, member_id: str | None = None
    ) -> None:
        """Deko-Namen löschen (4.12) – nur Namen: kein Schalten, keine Zuordnungsänderung."""
        group = self.engine.groups.get(group_id)
        if group is None:
            raise DecorError("unknown_group")

        def hit(m: Member) -> bool:
            if member_id is not None:
                return m.id == member_id
            if subgroup_id is not None:
                return m.subgroup_id == subgroup_id
            return m.subgroup_id is None if only_main else True

        self.engine.groups[group_id] = replace(
            group, members=tuple(replace(m, decor_name="") if hit(m) else m for m in group.members)
        )
        self._bump([group_id])
        self._persist(now=True)
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)

    # ------------------------------------------------- Konfigurationsdokument, Historie

    def snapshot_doc(self) -> dict[str, Any]:
        """Konfiguration (Einstellungen + aktive Gruppen) ohne Laufzeitzustand – Grundlage von Diff und Historie."""
        return {
            "version": 1,
            "settings": settings_to_json(self.engine.settings, self.history.days),
            "groups": [group_to_doc(g, self.meta.get(g.id) or GroupMeta()) for g in self.engine.groups.values()],
        }

    def config_document(self) -> dict[str, Any]:
        """Dokument für ``config/get``: Snapshot + Revision + archivierte Gruppen (nur lesen)."""
        doc = self.snapshot_doc()
        doc["revision"] = self.revision
        doc["archived"] = [group_to_doc(g, self.meta.get(g.id) or GroupMeta()) for g in self.engine.archived.values()]
        return doc

    def commit_config(self, action: str, user_id: str | None = None, group_id: str = "") -> bool:
        """Änderung der Konfiguration festhalten: Revision, Historie (20 Stände), Verlauf mit Urheber.

        Gibt ``False`` zurück, wenn sich die Konfiguration nicht geändert hat (z. B. nur Laufzeitzustand).
        """
        doc = self.snapshot_doc()
        if doc == self.last_doc:
            return False
        now = dt_util.utcnow()
        if not self.config_history:  # Ausgangsstand als erster Wiederherstellungspunkt
            self.config_history.append(
                {
                    "id": self.revision,
                    "time": now.isoformat(),
                    "user_id": None,
                    "action": "baseline",
                    "summary": [],
                    "config": self.last_doc,
                }
            )
        previous = self.last_doc
        last = self.config_history[-1]
        if (
            len(self.config_history) >= 2
            and action == last["action"] == "settings"
            and user_id is not None
            and user_id == last["user_id"]
            and timedelta(0) <= now - datetime.fromisoformat(last["time"]) <= timedelta(minutes=10)
        ):
            self.config_history.pop()
            previous = self.config_history[-1]["config"]
        summary = summarize(diff_docs(previous, doc))
        self.revision += 1
        self.config_history.append(
            {
                "id": self.revision,
                "time": now.isoformat(),
                "user_id": user_id,
                "action": action,
                "summary": summary,
                "config": doc,
            }
        )
        del self.config_history[:-HISTORY_LIMIT]
        self.last_doc = doc
        self.engine.log_event(now, "config", group_id, f"{action}:{user_id or ''}")
        self._persist(now=True)
        self._after([], now)
        return True

    def apply_settings(self, values: dict[str, Any]) -> None:
        """Globale Einstellungen übernehmen (Tagesanbruch-Regel, Verlaufsdauer, Echo-Fenster, Beruhigungszeit)."""
        settings, days = settings_from_json({**settings_to_json(self.engine.settings, self.history.days), **values})
        self.engine.settings = replace(
            self.engine.settings, **{f: getattr(settings, f) for f in values if hasattr(settings, f)}
        )
        self.history.days = days
        self._persist(now=True)
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)

    def apply_groups(
        self,
        upserts: dict[str, Group],
        deletes: Iterable[str] = (),
        *,
        turn_off: bool = False,
    ) -> list[ReleaseResult]:
        """Mehrere Gruppen **atomar** übernehmen (Prüfung des Endzustands, danach erst ändern).

        Geräte dürfen dabei zwischen den Gruppen wandern („verschieben“, kein Zwischen-Aus). Neue Konflikte
        (gegenüber dem Stand davor) sperren die Übernahme; schon bestehende (z. B. durch spätere Änderung
        einer HA-Gruppe) blockieren unbeteiligte Änderungen nicht.
        """
        removed = [g for g in dict.fromkeys(deletes)]
        for gid in removed:
            if gid not in self.engine.groups:
                raise DecorError("unknown_group")
        for group in upserts.values():
            if group.id in self.engine.archived:
                raise DecorError("group_archived")
            problems = [f"{i.path}: {i.code}" for i in validate_group(group, self.engine.ctx) if i.severity == "error"]
            if problems:
                raise InvalidGroupError(problems)
            self._check_entities(group)
        final = {gid: g for gid, g in self.engine.groups.items() if gid not in removed}
        final.update(upserts)
        before = {c.key for c in self.find_conflicts(self.engine.groups.values())}
        fresh = [c for c in self.find_conflicts(final.values()) if c.key not in before]
        if fresh:
            c = fresh[0]
            other = final[c.other_group_id]
            raise DeviceConflictError(f"{c.entity_id} ↔ {c.other_entity_id} → {other.name or other.id}")
        now = dt_util.utcnow()
        results: list[ReleaseResult] = []
        staying = frozenset(m.entity_id for g in final.values() for m in g.members)  # verschoben, nicht abgegeben
        for gid in removed:
            results.extend(self.delete_group(gid, turn_off=turn_off, keep=staying, defer_subscribe=True))
        commands: list[Command] = []
        olds: dict[str, Group | None] = {}
        self._load_sources(upserts.values())
        for group in upserts.values():
            self.engine.forget_departures(group, staying)
        # Erst alle alten Bestätigungsfragen bereinigen, bevor irgendein Gerät abgeglichen wird.
        for gid, group in upserts.items():
            meta = self.meta.get(gid) or GroupMeta(revision=0)
            meta.registry_ids = self._registry_ids_for(group, meta)
            meta.revision += 1
            self.meta[gid] = meta
            olds[gid] = self.engine.groups.get(gid)
        for group in upserts.values():
            for m in group.members:
                self._sync_device(m.entity_id)
        for group in upserts.values():
            commands.extend(self.engine.update_group(group, now, check=False))
        self._load_states(now)
        self._subscribe()
        self._refresh_issues()
        self._persist(now=True)
        self._after(commands, now)
        for gid in upserts:
            if (old := olds[gid]) is not None:
                self._sync_registry(old, self.engine.groups[gid])
        async_dispatcher_send(self.hass, SIGNAL_GROUPS_CHANGED, set(upserts))
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)
        return results

    def preview_changes(self, upserts: dict[str, Group]) -> list[PreviewChange]:
        """Welche Geräte würde die Übernahme sofort schalten? (Trockenlauf, ändert nichts)"""
        now = dt_util.utcnow()
        changes: list[PreviewChange] = []
        sources = self.engine.sources
        self.engine.sources = sources.copy()
        try:
            self._load_sources(upserts.values())
            for group in upserts.values():
                for m in group.members:
                    if m.entity_id not in self.engine.devices:
                        self._sync_device(m.entity_id)
                changes.extend(self.engine.preview_update(group, now))
        finally:
            self.engine.sources = sources
        return changes

    def plan_for(self, group: Group, day: date) -> list[dict[str, Any]]:
        """Tagesplan einer (auch noch nicht gespeicherten) Gruppe."""
        tz = self.engine.ctx.tz
        start = datetime.combine(day, datetime.min.time(), tzinfo=tz)
        edges = plan_edges(group, start, start + timedelta(days=1), self.engine.ctx)
        names = {m.id: m.decor_name for m in group.members}
        return [
            {
                "time": e.time.astimezone(tz).isoformat(),
                "entity_id": e.entity_id,
                "decor_name": names.get(e.member_id, ""),
                "state": "on" if e.target else "off",
                "window": e.window_id,
            }
            for e in edges
        ]

    # ------------------------------------------------------------------ Status

    def group_status(self, group_id: str) -> GroupStatus:
        return self.engine.group_status(group_id, dt_util.utcnow())

    def last_switch_of(self, group_id: str) -> datetime | None:
        """Zeitpunkt des letzten Befehls der Gruppe (RAM, sonst aus dem Verlauf)."""
        if (when := self.last_switch.get(group_id)) is not None:
            return when
        for entry in reversed(self.history.entries):
            if entry[1] == group_id and entry[3] == "command":
                return datetime.fromtimestamp(entry[0], tz=dt_util.UTC)
        return None

    def next_switch(self, group_id: str) -> datetime | None:
        group = self.engine.groups.get(group_id)
        if group is None:
            return None
        from .planner import next_edge  # lokal: nur für die Anzeige

        edge = next_edge(group, dt_util.utcnow(), self.engine.ctx)
        return edge.time if edge else None

    def in_window(self, group_id: str) -> bool:
        """Liegt die Gruppe gerade in einem Zeitfenster (auch wenn Anwesenheit sie ausschaltet)?"""
        group = self.engine.groups.get(group_id)
        if group is None:
            return False
        now = dt_util.utcnow()
        return any(
            span.start <= now < span.end
            for part in {member.subgroup_id for member in group.members}
            for span in part_spans(group, part, now, now, self.engine.ctx)
        )

    def deko_is_on(self, group_id: str) -> bool:
        group = self.engine.groups.get(group_id)
        if group is None:
            return False
        views = (self.engine.devices.get(m.entity_id) for m in group.members)
        return any(v is not None and v.on is True for v in views)

    def problems(self) -> list[tuple[str, str]]:
        """Problem-Sensor (6): Gerät fehlt · offline bei Soll an · Befehl fehlgeschlagen · Quelle nicht erreichbar."""
        result: list[tuple[str, str]] = [("failed", e) for e in sorted(self.engine.failed)]
        now = dt_util.utcnow()
        for group in self.engine.groups.values():
            for m in group.members:
                view = self.engine.devices.get(m.entity_id)
                if view is not None and not view.exists:
                    result.append(("missing", m.entity_id))
                elif view is not None and not view.available and self.engine.decision(group.id, m.id, now).target:
                    result.append(("offline", m.entity_id))
        result.extend(("member_conflict", e) for e in sorted({c.entity_id for c in self.member_conflicts}))
        for entity_id in sorted(
            {s.entity_id for g in self.engine.groups.values() for c in g.active_presence() for s in c.sources}
        ):
            view_s = self.engine.sources.get(entity_id)
            if view_s is None or view_s.state in _MISSING_STATES:
                result.append(("source", entity_id))
        return result

    def plan(self, group_id: str, day: date) -> list[dict[str, Any]]:
        """Tagesplan eines Tages (für ``get_plan``): Schaltbefehle in lokaler Zeit."""
        group = self.engine.groups.get(group_id)
        if group is None:
            raise DecorError("unknown_group")
        return self.plan_for(group, day)

    # ------------------------------------------------------------------ Repairs

    @callback
    def _refresh_issues(self) -> None:
        """Gerät einer **aktiven** Gruppe fehlt → Reparatur (entfernen/ersetzen); erledigte verschwinden."""
        if not self._started:
            return
        self.update_conflicts()
        with ir.async_refresh_issues(
            self.hass, DOMAIN, issue_id_pattern=f"{ISSUE_MEMBER_CONFLICT}_", config_entry_id=self.entry.entry_id
        ):
            for c in self.member_conflicts:
                ga, gb = self.engine.groups.get(c.group_id), self.engine.groups.get(c.other_group_id)
                ir.async_create_issue(
                    self.hass,
                    DOMAIN,
                    f"{ISSUE_MEMBER_CONFLICT}_{c.group_id}_{c.member_id}_{c.other_group_id}_{c.other_member_id}",
                    config_entry_id=self.entry.entry_id,
                    is_fixable=False,
                    severity=ir.IssueSeverity.WARNING,
                    translation_key=ISSUE_MEMBER_CONFLICT,
                    translation_placeholders={
                        "entity_id": c.entity_id,
                        "group": ga.name if ga else c.group_id,
                        "other_entity_id": c.other_entity_id,
                        "other_group": gb.name if gb else c.other_group_id,
                    },
                )
        with ir.async_refresh_issues(
            self.hass, DOMAIN, issue_id_pattern=f"{ISSUE_ENTITY_REPLACED}_", config_entry_id=self.entry.entry_id
        ):
            for gid, mid in sorted(self.unconfirmed):
                grp = self.engine.groups.get(gid)
                mem = grp.member(mid) if grp else None
                if grp is None or mem is None:
                    continue
                ir.async_create_issue(
                    self.hass,
                    DOMAIN,
                    f"{ISSUE_ENTITY_REPLACED}_{gid}_{mid}",
                    config_entry_id=self.entry.entry_id,
                    data={"group_id": gid, "member_id": mid, "confirm": 1},
                    is_fixable=True,
                    severity=ir.IssueSeverity.WARNING,
                    translation_key=ISSUE_ENTITY_REPLACED,
                    translation_placeholders={
                        "entity_id": mem.entity_id,
                        "group": grp.name,
                        "name": mem.decor_name or mem.entity_id,
                    },
                )
        registry = er.async_get(self.hass)
        with ir.async_refresh_issues(
            self.hass, DOMAIN, issue_id_pattern=f"{ISSUE_ENTITY_MISSING}_", config_entry_id=self.entry.entry_id
        ):
            for group in self.engine.groups.values():
                for m in group.members:
                    if self.hass.states.get(m.entity_id) is None and registry.async_get(m.entity_id) is None:
                        ir.async_create_issue(
                            self.hass,
                            DOMAIN,
                            f"{ISSUE_ENTITY_MISSING}_{group.id}_{m.id}",
                            config_entry_id=self.entry.entry_id,
                            data={"group_id": group.id, "member_id": m.id},
                            is_fixable=True,
                            severity=ir.IssueSeverity.WARNING,
                            translation_key=ISSUE_ENTITY_MISSING,
                            translation_placeholders={
                                "entity_id": m.entity_id,
                                "group": group.name,
                                "name": m.decor_name or m.entity_id,
                            },
                        )
