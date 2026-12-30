"""Store-Format (JSON) ⇄ Modell, mit probatio-Validierung beim Laden und Schreiben (Spezifikation 10).

Rein, ohne Home Assistant. Zeitpunkte sind ISO-8601 (UTC), Uhrzeiten ``HH:MM``.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime, time
from typing import Any

import probatio as pb

from .dates import FixedDate, MovableDate, Season
from .engine import RuntimeState, Settings, StoppedSource, StopState
from .model import (
    ALL_WEEKDAYS,
    BeforeEnd,
    EarlyEndSpec,
    EdgeSpec,
    FixedTime,
    Group,
    Interval,
    LightPoint,
    Member,
    Occasion,
    Order,
    Override,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
    Subgroup,
    SunTime,
    Temporary,
    Window,
)
from .planner import PlanContext, validate_group

# --- Hilfsvalidatoren ----------------------------------------------------------


def _hhmm(value: Any) -> str:
    if not isinstance(value, str):
        raise pb.Invalid("expected HH:MM")
    try:
        time.fromisoformat(value)
    except ValueError as err:
        raise pb.Invalid("expected HH:MM") from err
    return value


def _iso(value: Any) -> str:
    if not isinstance(value, str):
        raise pb.Invalid("expected ISO datetime")
    try:
        datetime.fromisoformat(value)
    except ValueError as err:
        raise pb.Invalid("expected ISO datetime") from err
    return value


_ID = pb.All(str, pb.Length(min=1))
_OPT_HHMM = pb.Any(None, _hhmm)


def _edge_complete(edge: dict[str, Any]) -> dict[str, Any]:
    if edge["type"] == "time" and "time" in edge:
        return edge
    if edge["type"] == "sun" and "event" in edge:
        return edge
    raise pb.Invalid("edge incomplete")


EDGE_SCHEMA = pb.Schema(
    pb.All(
        {
            pb.Required("type"): pb.In(["time", "sun"]),
            "time": _hhmm,
            "event": pb.In(["sunrise", "sunset"]),
            "offset_min": int,
            "not_before": _OPT_HHMM,
            "not_after": _OPT_HHMM,
        },
        _edge_complete,
    )
)

EARLY_END_SCHEMA = pb.Schema(
    pb.Any(
        {pb.Required("type"): "before_end", pb.Required("minutes"): pb.All(int, pb.Range(min=0))},
        EDGE_SCHEMA,
    )
)

_DATE_SCHEMA = pb.Schema(
    pb.Any(
        {
            pb.Required("type"): "fixed",
            pb.Required("month"): pb.All(int, pb.Range(min=1, max=12)),
            pb.Required("day"): pb.All(int, pb.Range(min=1, max=31)),
        },
        {
            pb.Required("type"): "movable",
            pb.Required("anchor"): pb.In(["advent_1", "easter_sunday"]),
            pb.Required("offset_days"): int,
        },
    )
)

_INTERVAL_SCHEMA = pb.Schema(
    pb.Any(
        None,
        {pb.Required("type"): "fixed", pb.Required("seconds"): pb.All(int, pb.Range(min=0))},
        {
            pb.Required("type"): "random",
            pb.Required("min_s"): pb.All(int, pb.Range(min=0)),
            pb.Required("max_s"): pb.All(int, pb.Range(min=0)),
        },
    )
)

STEP_SCHEMA = pb.Schema(
    {
        pb.Required("mode"): pb.In([o.value for o in Order]),
        pb.Optional("interval"): _INTERVAL_SCHEMA,
        pb.Optional("jitter_min", default=0): pb.All(int, pb.Range(min=0)),
        pb.Optional("like_on"): bool,
        pb.Optional("reverse"): bool,
    }
)

SOURCE_SCHEMA = pb.Schema(
    {
        pb.Required("entity_id"): _ID,
        pb.Required("kind"): pb.In([k.value for k in SourceKind]),
        pb.Optional("absent_after_min"): pb.Any(None, pb.All(int, pb.Range(min=0))),
        pb.Optional("present_when_on", default=True): bool,
    }
)

PRESENCE_SCHEMA = pb.Schema(
    {
        pb.Required("mode"): pb.In([m.value for m in PresenceMode]),
        pb.Optional("early_off_at"): pb.Any(None, EDGE_SCHEMA),
        pb.Optional("sources", default=[]): [SOURCE_SCHEMA],
    }
)


def _light_number(low: int, high: int) -> Any:
    def validate(value: Any) -> float:
        if type(value) not in (int, float) or not low <= value <= high:
            raise pb.Invalid(f"expected number between {low} and {high}")
        return float(value)

    return validate


def _light_profile(points: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if any(point.keys() != points[0].keys() for point in points):
        raise pb.Invalid("light profile points must use the same set of channels")
    return points


_LIGHT_PROFILE = pb.All(
    [{"brightness": _light_number(1, 100), "rgb": pb.All([_light_number(0, 255)], pb.Length(min=3, max=3))}],
    pb.Length(min=1, max=12),
    _light_profile,
)

WINDOW_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Optional("label", default=""): str,
        pb.Required("start"): EDGE_SCHEMA,
        pb.Required("end"): EDGE_SCHEMA,
        pb.Optional("end_next_day", default=False): bool,
        pb.Optional("light_profiles"): {_ID: _LIGHT_PROFILE},
        pb.Optional("weekdays"): pb.Any(None, [pb.All(int, pb.Range(min=0, max=6))]),
    }
)

SEASON_SCHEMA = pb.Schema(
    pb.Any(None, {pb.Required("start"): _DATE_SCHEMA, pb.Required("end"): _DATE_SCHEMA}),
)

SUBGROUP_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Optional("name", default=""): str,
        pb.Optional("automation", default=True): bool,
        pb.Optional("excluded_windows", default=[]): [str],
        pb.Optional("early_end", default={}): {str: EARLY_END_SCHEMA},
        pb.Optional("presence", default="inherit"): pb.In(["inherit", "own", "none"]),
        pb.Optional("presence_config"): pb.Any(None, PRESENCE_SCHEMA),
        pb.Optional("rules_enabled"): bool,  # fehlt = true; keine Vorgabe, sonst stünde es in jeder Datei
    }
)

MEMBER_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Required("entity_id"): _ID,
        pb.Optional("registry_id"): pb.Any(None, str),
        pb.Optional("decor_name", default=""): str,
        pb.Optional("subgroup_id"): pb.Any(None, str),
        pb.Optional("order", default=0): int,
    }
)

GROUP_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Required("name"): str,
        pb.Required("occasion"): pb.In([o.value for o in Occasion]),
        pb.Required("status"): pb.In(["active", "archived"]),
        pb.Optional("archive"): pb.Any(
            None,
            {pb.Required("at"): _iso, pb.Required("with_devices"): bool, pb.Optional("enabled", default=[]): [str]},
        ),
        pb.Required("automation"): {
            pb.Required("enabled"): bool,
            pb.Optional("paused_until"): pb.Any(None, _iso),
        },
        pb.Optional("revision", default=1): int,
        pb.Required("windows"): [WINDOW_SCHEMA],
        pb.Optional("season"): SEASON_SCHEMA,
        pb.Required("pattern"): {
            pb.Required("on"): STEP_SCHEMA,
            pb.Required("off"): STEP_SCHEMA,
        },
        pb.Required("presence"): PRESENCE_SCHEMA,
        pb.Optional("subgroups", default=[]): [SUBGROUP_SCHEMA],
        pb.Required("members"): [MEMBER_SCHEMA],
    }
)

_OVERRIDE_SCHEMA = pb.Schema(
    {
        pb.Required("group"): str,
        pb.Required("member"): str,
        pb.Required("state"): bool,
        pb.Required("since"): _iso,
        pb.Required("until"): _iso,
        pb.Optional("source", default=""): str,
        pb.Optional("user_id"): pb.Any(None, str),
        pb.Optional("reason", default=""): str,
    }
)

_TEMPORARY_SCHEMA = pb.Schema(
    {
        pb.Required("group"): str,
        pb.Required("member"): str,
        pb.Required("state"): bool,
        pb.Required("until"): _iso,
        pb.Optional("user_id"): pb.Any(None, str),
        pb.Optional("restore"): pb.Any(None, bool),
    }
)

SETTINGS_SCHEMA = pb.Schema(
    {
        pb.Optional("dawn_rule", default=True): bool,
        pb.Optional("history_days", default=14): pb.All(int, pb.Range(min=1, max=90)),
        pb.Optional("echo_s", default=45): pb.All(int, pb.Range(min=5, max=300)),
        pb.Optional("settle_s", default=60): pb.All(int, pb.Range(min=0, max=600)),
    }
)


def _opt_str(value: Any) -> str | None:
    if value is None or isinstance(value, str):
        return value
    raise pb.Invalid("expected string or null")


TEMPLATE_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Required("name"): pb.All(str, pb.Length(min=1, max=80)),
        pb.Required("config"): dict,
    }
)

HISTORY_ENTRY_SCHEMA = pb.Schema(
    {
        pb.Required("id"): int,
        pb.Required("time"): _iso,
        pb.Optional("user_id", default=None): _opt_str,
        pb.Required("action"): str,
        pb.Optional("summary", default=[]): [str],
        pb.Required("config"): dict,
    }
)

CONFIG_DATA_SCHEMA = pb.Schema(
    {
        pb.Required("salt"): _ID,
        pb.Optional("master_enabled", default=True): bool,
        pb.Optional("settings", default={}): SETTINGS_SCHEMA,
        pb.Optional("revision", default=1): int,
        pb.Required("groups"): [GROUP_SCHEMA],
        pb.Optional("overrides", default=[]): [_OVERRIDE_SCHEMA],
        pb.Optional("temporaries", default=[]): [_TEMPORARY_SCHEMA],
        pb.Optional("season_end_pending", default={}): {str: _iso},
        # Nur beim geordneten Beenden geschrieben. Entbehrlich: Unbrauchbares verwirft runtime_from_json.
        pb.Optional("last_stop"): object,
        pb.Optional("config_history", default=[]): pb.All([HISTORY_ENTRY_SCHEMA], pb.Length(max=20)),
        pb.Optional("tour_seen", default={}): {str: _iso},
        pb.Optional("templates", default=[]): pb.All([TEMPLATE_SCHEMA], pb.Length(max=50)),
    },
    extra=pb.ALLOW_EXTRA,  # neue optionale Felder späterer Minor-Versionen
)

EVENTS_DATA_SCHEMA = pb.Schema({pb.Required("entries"): [list]}, extra=pb.ALLOW_EXTRA)


class StoreDataError(ValueError):
    """Gespeicherte oder zu speichernde Daten sind ungültig."""


def validate(schema: pb.Schema, data: Any, what: str) -> Any:
    """Schema anwenden; Fehler mit Pfad als ``StoreDataError``."""
    try:
        return schema(data)
    except pb.Invalid as err:
        raise StoreDataError(f"{what}: {err}") from err


# --- Modell → JSON ---------------------------------------------------------------


def _hm(value: time) -> str:
    return value.strftime("%H:%M")


def edge_to_json(edge: EdgeSpec) -> dict[str, Any]:
    ref = edge.ref
    out: dict[str, Any] = (
        {"type": "time", "time": _hm(ref.at)}
        if isinstance(ref, FixedTime)
        else {"type": "sun", "event": ref.event, "offset_min": ref.offset_min}
    )
    out["not_before"] = _hm(edge.not_before) if edge.not_before else None
    out["not_after"] = _hm(edge.not_after) if edge.not_after else None
    return out


def early_end_to_json(spec: EarlyEndSpec) -> dict[str, Any]:
    if isinstance(spec, BeforeEnd):
        return {"type": "before_end", "minutes": spec.minutes}
    return edge_to_json(spec)


def date_to_json(spec: FixedDate | MovableDate) -> dict[str, Any]:
    if isinstance(spec, FixedDate):
        return {"type": "fixed", "month": spec.month, "day": spec.day}
    return {"type": "movable", "anchor": spec.anchor, "offset_days": spec.offset_days}


def _interval_to_json(iv: Interval) -> dict[str, Any] | None:
    if iv.min_s == 0 and iv.max_s == 0:
        return None
    if iv.min_s == iv.max_s:
        return {"type": "fixed", "seconds": iv.min_s}
    return {"type": "random", "min_s": iv.min_s, "max_s": iv.max_s}


def _step_to_json(step: StepPattern) -> dict[str, Any]:
    return {"mode": step.mode.value, "interval": _interval_to_json(step.interval), "jitter_min": step.jitter_min}


def presence_to_json(cfg: PresenceConfig) -> dict[str, Any]:
    return {
        "mode": cfg.mode.value,
        "early_off_at": edge_to_json(cfg.early_off_at) if cfg.early_off_at else None,
        "sources": [
            {
                "entity_id": s.entity_id,
                "kind": s.kind.value,
                "absent_after_min": s.absent_after_min,
                "present_when_on": s.present_when_on,
            }
            for s in cfg.sources
        ],
    }


def _iso_or_none(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


@dataclass(slots=True)
class GroupMeta:
    """Zusatzdaten einer Gruppe, die nicht im Planer-Modell stehen."""

    revision: int = 1
    archive_at: datetime | None = None
    archive_with_devices: bool = True
    registry_ids: dict[str, str | None] = field(default_factory=dict)  # member_id → Registry-ID
    enabled_entities: list[str] = field(default_factory=list)  # unique_ids, die beim Archivieren aktiv waren


def group_to_json(group: Group, meta: GroupMeta, *, archived: bool) -> dict[str, Any]:
    pattern = group.pattern
    off = pattern.off
    off_json = _step_to_json(off if off is not None else pattern.on)
    off_json["like_on"] = off is None
    off_json["reverse"] = pattern.reverse_off
    return {
        "id": group.id,
        "name": group.name,
        "occasion": group.occasion.value,
        "status": "archived" if archived else "active",
        "archive": (
            {
                "at": _iso_or_none(meta.archive_at),
                "with_devices": meta.archive_with_devices,
                "enabled": list(meta.enabled_entities),
            }
            if archived
            else None
        ),
        "automation": {"enabled": group.automation_enabled, "paused_until": _iso_or_none(group.paused_until)},
        "revision": meta.revision,
        "windows": [
            {
                "id": w.id,
                "label": w.label,
                "start": edge_to_json(w.start),
                "end": edge_to_json(w.end),
                "end_next_day": w.end_next_day,
                **(
                    {
                        "light_profiles": {
                            mid: [
                                {
                                    **({"brightness": p.brightness} if p.brightness is not None else {}),
                                    **({"rgb": list(p.rgb)} if p.rgb is not None else {}),
                                }
                                for p in points
                            ]
                            for mid, points in w.light_profiles.items()
                        }
                    }
                    if w.light_profiles
                    else {}
                ),
                "weekdays": None if w.weekdays == ALL_WEEKDAYS else sorted(w.weekdays),
            }
            for w in group.windows
        ],
        "season": (
            {"start": date_to_json(group.season.start), "end": date_to_json(group.season.end)} if group.season else None
        ),
        "pattern": {"on": _step_to_json(pattern.on), "off": off_json},
        "presence": presence_to_json(group.presence),
        "subgroups": [
            {
                "id": s.id,
                "name": s.name,
                "automation": s.automation_enabled,
                "excluded_windows": sorted(s.excluded_windows),
                "early_end": {k: early_end_to_json(v) for k, v in s.early_end.items()},
                "presence": s.presence_mode,
                "presence_config": presence_to_json(s.presence) if s.presence else None,
                **({} if s.rules_enabled else {"rules_enabled": False}),
            }
            for s in group.subgroups
        ],
        "members": [
            {
                "id": m.id,
                "entity_id": m.entity_id,
                "registry_id": meta.registry_ids.get(m.id),
                "decor_name": m.decor_name,
                "subgroup_id": m.subgroup_id,
                "order": m.order,
            }
            for m in group.members
        ],
    }


# --- JSON → Modell ---------------------------------------------------------------


def _t(value: str | None) -> time | None:
    return time.fromisoformat(value) if value else None


def edge_from_json(data: Mapping[str, Any]) -> EdgeSpec:
    ref: FixedTime | SunTime
    if data["type"] == "time":
        ref = FixedTime(time.fromisoformat(data["time"]))
    else:
        ref = SunTime(data["event"], data.get("offset_min", 0))
    return EdgeSpec(ref, _t(data.get("not_before")), _t(data.get("not_after")))


def early_end_from_json(data: Mapping[str, Any]) -> EarlyEndSpec:
    if data["type"] == "before_end":
        return BeforeEnd(data["minutes"])
    return edge_from_json(data)


def date_from_json(data: Mapping[str, Any]) -> FixedDate | MovableDate:
    if data["type"] == "fixed":
        return FixedDate(data["month"], data["day"])
    return MovableDate(data["anchor"], data["offset_days"])


def _interval_from_json(data: Mapping[str, Any] | None) -> Interval:
    if not data:
        return Interval()
    if data["type"] == "fixed":
        return Interval.fixed(data["seconds"])
    return Interval.between(data["min_s"], data["max_s"])


def _step_from_json(data: Mapping[str, Any]) -> StepPattern:
    return StepPattern(Order(data["mode"]), _interval_from_json(data.get("interval")), data.get("jitter_min", 0))


def presence_from_json(data: Mapping[str, Any]) -> PresenceConfig:
    early = data.get("early_off_at")
    return PresenceConfig(
        PresenceMode(data["mode"]),
        edge_from_json(early) if early else None,
        tuple(
            Source(
                s["entity_id"],
                SourceKind(s["kind"]),
                s.get("absent_after_min"),
                s.get("present_when_on", True),
            )
            for s in data.get("sources", [])
        ),
    )


def _dt(value: str | None) -> datetime | None:
    return datetime.fromisoformat(value) if value else None


def group_from_json(data: Mapping[str, Any]) -> tuple[Group, GroupMeta, bool]:
    """Validierte Gruppendaten → (Modell, Zusatzdaten, archiviert)."""
    data = validate(GROUP_SCHEMA, data, f"group {data.get('id', '?')}")
    off = data["pattern"]["off"]
    pattern = Pattern(
        on=_step_from_json(data["pattern"]["on"]),
        off=None if off.get("like_on") else _step_from_json(off),
        reverse_off=bool(off.get("reverse", False)),
    )
    windows = tuple(
        Window(
            id=w["id"],
            start=edge_from_json(w["start"]),
            end=edge_from_json(w["end"]),
            end_next_day=w["end_next_day"],
            weekdays=ALL_WEEKDAYS if w.get("weekdays") is None else frozenset(w["weekdays"]),
            label=w["label"],
            light_profiles={
                mid: tuple(LightPoint(p.get("brightness"), tuple(p["rgb"]) if "rgb" in p else None) for p in points)
                for mid, points in w.get("light_profiles", {}).items()
            },
        )
        for w in data["windows"]
    )
    subgroups = tuple(
        Subgroup(
            id=s["id"],
            name=s["name"],
            automation_enabled=s["automation"],
            excluded_windows=frozenset(s["excluded_windows"]),
            early_end={k: early_end_from_json(v) for k, v in s["early_end"].items()},
            presence_mode=s["presence"],
            presence=presence_from_json(s["presence_config"]) if s.get("presence_config") else None,
            rules_enabled=s.get("rules_enabled", True),
        )
        for s in data["subgroups"]
    )
    members = tuple(
        Member(m["id"], m["entity_id"], m["decor_name"], m.get("subgroup_id"), m["order"]) for m in data["members"]
    )
    season = None
    if data.get("season"):
        season = Season(date_from_json(data["season"]["start"]), date_from_json(data["season"]["end"]))
    group = Group(
        id=data["id"],
        name=data["name"],
        occasion=Occasion(data["occasion"]),
        windows=windows,
        season=season,
        pattern=pattern,
        presence=presence_from_json(data["presence"]),
        subgroups=subgroups,
        members=members,
        automation_enabled=data["automation"]["enabled"],
        paused_until=_dt(data["automation"].get("paused_until")),
    )
    archive = data.get("archive")
    meta = GroupMeta(
        revision=data["revision"],
        archive_at=_dt(archive["at"]) if archive else None,
        archive_with_devices=archive["with_devices"] if archive else True,
        enabled_entities=list(archive["enabled"]) if archive else [],
        registry_ids={m["id"]: m.get("registry_id") for m in data["members"]},
    )
    return group, meta, data["status"] == "archived"


def check_group(group: Group, ctx: PlanContext) -> list[str]:
    """Strukturprüfung des Planers als Klartext-Liste (Fehler, nicht Warnungen)."""
    return [f"{i.path}: {i.code}" for i in validate_group(group, ctx) if i.severity == "error"]


# --- Laufzeit, Einstellungen ------------------------------------------------------


def runtime_to_json(runtime: RuntimeState) -> dict[str, Any]:
    return {
        "overrides": [
            {
                "group": g,
                "member": m,
                "state": ov.state,
                "since": ov.since.isoformat(),
                "until": ov.until.isoformat(),
                "source": ov.source,
                "user_id": ov.user_id,
                "reason": runtime.override_reasons.get((g, m), ""),
            }
            for (g, m), ov in runtime.overrides.items()
        ],
        "temporaries": [
            {
                "group": g,
                "member": m,
                "state": t.state,
                "until": t.until.isoformat(),
                "user_id": t.user_id,
                "restore": restore,
            }
            for (g, m), (t, restore) in runtime.temporaries.items()
        ],
        "season_end_pending": {g: end.isoformat() for g, end in runtime.season_end_pending.items()},
        **({"last_stop": _stop_to_json(runtime.stopped)} if runtime.stopped else {}),
    }


def _stop_to_json(stop: StopState) -> dict[str, Any]:
    return {
        "sources": {
            e: {"state": v.state, "since": v.since.isoformat(), "seen": v.seen.isoformat()}
            for e, v in stop.sources.items()
        },
        "present": [{"group": g, "member": m, "until": until.isoformat()} for (g, m), until in stop.present.items()],
    }


def _stop_from_json(data: Any) -> StopState | None:
    """Stand vom Beenden; ohne brauchbare Angaben zählt die Anwesenheit nach dem Start neu."""

    def moment(value: Any) -> datetime:
        result = datetime.fromisoformat(value)
        if result.tzinfo is None:
            raise ValueError("no time zone")
        return result

    try:
        sources = {
            e: StoppedSource(v["state"], moment(v["since"]), moment(v["seen"])) for e, v in data["sources"].items()
        }
        if any(not isinstance(v.state, str) or v.since > v.seen for v in sources.values()):
            return None
        return StopState(sources, {(p["group"], p["member"]): moment(p["until"]) for p in data["present"]})
    except AttributeError, KeyError, TypeError, ValueError:
        return None


def runtime_from_json(data: Mapping[str, Any], master_enabled: bool) -> RuntimeState:
    overrides: dict[tuple[str, str], Override] = {}
    reasons: dict[tuple[str, str], str] = {}
    for o in data.get("overrides", []):
        key = (o["group"], o["member"])
        overrides[key] = Override(
            o["state"],
            datetime.fromisoformat(o["since"]),
            datetime.fromisoformat(o["until"]),
            o.get("source", ""),
            o.get("user_id"),
        )
        reasons[key] = o.get("reason", "")
    temporaries = {
        (t["group"], t["member"]): (
            Temporary(t["state"], datetime.fromisoformat(t["until"]), t.get("user_id")),
            t.get("restore"),
        )
        for t in data.get("temporaries", [])
    }
    pending = {g: datetime.fromisoformat(v) for g, v in (data.get("season_end_pending") or {}).items()}
    return RuntimeState(
        master_enabled, overrides, reasons, temporaries, pending, _stop_from_json(data.get("last_stop"))
    )


def settings_to_json(settings: Settings, history_days: int) -> dict[str, Any]:
    return {
        "dawn_rule": settings.dawn_rule,
        "history_days": history_days,
        "echo_s": settings.echo_s,
        "settle_s": settings.settle_s,
    }


def settings_from_json(data: Mapping[str, Any]) -> tuple[Settings, int]:
    return (
        Settings(dawn_rule=data["dawn_rule"], echo_s=data["echo_s"], settle_s=data["settle_s"]),
        data["history_days"],
    )
