"""Konfigurationsdokument der API (Spezifikation 7): lesen → ändern → validieren → Diff → anwenden.

Rein, ohne Home Assistant. Das Dokument enthält nur **Konfiguration** (Einstellungen und aktive Gruppen),
nie Laufzeitzustand (Automatik, Pausen, Handbetrieb, „Vorübergehend“, Registry-IDs, Revisionen je Gruppe).
Das Schema liegt als JSON-Schema in ``schema/decor_scheduler-config.v1.json``; ein Test hält beide gleich.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from copy import deepcopy
from typing import Any

import probatio as pb

from .model import Group, Occasion
from .serialize import (
    EARLY_END_SCHEMA,
    PRESENCE_SCHEMA,
    SEASON_SCHEMA,
    SETTINGS_SCHEMA,
    STEP_SCHEMA,
    WINDOW_SCHEMA,
    GroupMeta,
    group_from_json,
    group_to_json,
)

DOC_VERSION = 1
GROUP_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
HISTORY_LIMIT = 20
TEMPLATE_LIMIT = 50
NAME_MAX = 80  # Gruppen-, Untergruppen- und Deko-Namen; gleiche Grenze wie group/create

_ID = pb.All(str, pb.Length(min=1))


def _opt_str(value: Any) -> str | None:
    if value is None or isinstance(value, str):
        return value
    raise pb.Invalid("expected string or null")


DOC_MEMBER_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Required("entity_id"): _ID,
        pb.Optional("decor_name", default=""): pb.All(str, pb.Length(max=NAME_MAX)),
        pb.Optional("subgroup_id", default=None): _opt_str,
        pb.Optional("order", default=0): int,
    }
)

DOC_SUBGROUP_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Optional("name", default=""): pb.All(str, pb.Length(max=NAME_MAX)),
        pb.Optional("excluded_windows", default=[]): [str],
        pb.Optional("early_end", default={}): {str: EARLY_END_SCHEMA},
        pb.Optional("presence", default="inherit"): pb.In(["inherit", "own", "none"]),
        pb.Optional("presence_config", default=None): pb.Any(None, PRESENCE_SCHEMA),
        pb.Optional("rules_enabled"): bool,  # fehlt = true
    }
)

_PATTERN_SCHEMA = pb.Schema({pb.Required("on"): STEP_SCHEMA, pb.Required("off"): STEP_SCHEMA})

DOC_GROUP_SCHEMA = pb.Schema(
    {
        pb.Required("id"): _ID,
        pb.Required("name"): pb.All(str, pb.Length(min=1, max=NAME_MAX)),
        pb.Required("occasion"): pb.In([o.value for o in Occasion]),
        pb.Required("windows"): [WINDOW_SCHEMA],
        pb.Optional("season", default=None): SEASON_SCHEMA,
        pb.Required("pattern"): _PATTERN_SCHEMA,
        pb.Required("presence"): PRESENCE_SCHEMA,
        pb.Optional("subgroups", default=[]): [DOC_SUBGROUP_SCHEMA],
        pb.Required("members"): [DOC_MEMBER_SCHEMA],
    }
)

CONFIG_DOC_SCHEMA = pb.Schema(
    {
        pb.Optional("version", default=DOC_VERSION): pb.In([DOC_VERSION]),
        pb.Optional("revision"): int,  # nur Lesehilfe; die Revision für ``apply`` steht im Befehl
        pb.Optional("settings"): SETTINGS_SCHEMA,
        pb.Required("groups"): [DOC_GROUP_SCHEMA],
        pb.Optional("archived"): [dict],  # nur lesen, wird ignoriert
    }
)


# --- Modell ⇄ Dokument ------------------------------------------------------------


def group_to_doc(group: Group, meta: GroupMeta | None = None) -> dict[str, Any]:
    """Gruppe als Dokument-Eintrag (ohne Laufzeitfelder)."""
    raw = group_to_json(group, meta or GroupMeta(), archived=False)
    for key in ("status", "archive", "automation", "revision"):
        raw.pop(key, None)
    for sub in raw["subgroups"]:
        sub.pop("automation", None)
    for member in raw["members"]:
        member.pop("registry_id", None)
    return deepcopy(raw)


def doc_to_group(doc_group: Mapping[str, Any], existing: Group | None = None) -> Group:
    """Validierter Dokument-Eintrag → Modell; Laufzeitfelder der laufenden Gruppe bleiben erhalten."""
    raw: dict[str, Any] = deepcopy(dict(doc_group))
    raw["status"] = "active"
    raw["revision"] = 1
    raw["automation"] = {
        "enabled": existing.automation_enabled if existing else True,
        "paused_until": existing.paused_until.isoformat() if existing and existing.paused_until else None,
    }
    sub_auto = {s.id: s.automation_enabled for s in existing.subgroups} if existing else {}
    for sub in raw.get("subgroups", []):
        sub["automation"] = sub_auto.get(sub["id"], True)
    for member in raw["members"]:
        member.setdefault("registry_id", None)
    group, _meta, _archived = group_from_json(raw)
    return group


# --- Prüfung -----------------------------------------------------------------------


def _pretty_path(doc: Any, path: list[Any]) -> str:
    """Pfad mit IDs statt Listenindex (``groups.g1.windows.abend.start``)."""
    parts: list[str] = []
    node = doc
    for key in path:
        if isinstance(node, list) and isinstance(key, int) and key < len(node):
            item = node[key]
            parts.append(str(item["id"]) if isinstance(item, dict) and isinstance(item.get("id"), str) else str(key))
            node = item
        else:
            parts.append(str(key))
            node = node.get(key) if isinstance(node, dict) else None
    return ".".join(parts)


def validate_doc(doc: Any) -> tuple[dict[str, Any] | None, list[dict[str, str]]]:
    """Schemaprüfung. Gibt (normalisiertes Dokument, Fehler mit Pfad) zurück."""
    try:
        result: dict[str, Any] = CONFIG_DOC_SCHEMA(doc)
        # Nur beim Laden des Stores gelten die Vorgaben für ausgelassene Einstellungen.
        if "settings" in result:
            result["settings"] = {key: result["settings"][key] for key in doc["settings"]}
    except pb.MultipleInvalid as err:
        return None, [{"path": _pretty_path(doc, list(e.path)), "code": "schema", "message": e.msg} for e in err.errors]
    except pb.Invalid as err:
        return None, [{"path": _pretty_path(doc, list(err.path)), "code": "schema", "message": err.msg}]
    errors: list[dict[str, str]] = []
    seen: set[str] = set()
    for g in result["groups"]:
        if g["id"] in seen:
            errors.append({"path": f"groups.{g['id']}", "code": "duplicate_id", "message": "duplicate group id"})
        seen.add(g["id"])
    return (None if errors else result), errors


# --- Diff --------------------------------------------------------------------------


def _keyed(value: Any) -> dict[str, Any] | None:
    if isinstance(value, list) and value and all(isinstance(v, dict) and isinstance(v.get("id"), str) for v in value):
        return {v["id"]: v for v in value}
    return None


def diff_docs(old: Any, new: Any, path: str = "") -> list[dict[str, Any]]:
    """Strukturdiff mit Pfaden; Listen aus Objekten mit ``id`` werden über die ID verglichen."""
    if old == new:
        return []
    if isinstance(old, dict) and isinstance(new, dict):
        out: list[dict[str, Any]] = []
        for key in [*old, *(k for k in new if k not in old)]:
            sub = f"{path}.{key}" if path else str(key)
            if key not in new:
                out.append({"path": sub, "change": "removed", "before": old[key], "after": None})
            elif key not in old:
                out.append({"path": sub, "change": "added", "before": None, "after": new[key]})
            else:
                out.extend(diff_docs(old[key], new[key], sub))
        return out
    ko, kn = _keyed(old), _keyed(new)
    if ko is not None and kn is not None:
        out = []
        for key in [*ko, *(k for k in kn if k not in ko)]:
            sub = f"{path}.{key}" if path else key
            if key not in kn:
                out.append({"path": sub, "change": "removed", "before": ko[key], "after": None})
            elif key not in ko:
                out.append({"path": sub, "change": "added", "before": None, "after": kn[key]})
            else:
                out.extend(diff_docs(ko[key], kn[key], sub))
        if [v["id"] for v in old] != [v["id"] for v in new] and not out:
            out.append({"path": path, "change": "reordered", "before": list(ko), "after": list(kn)})
        return out
    return [{"path": path, "change": "changed", "before": old, "after": new}]


def summarize(diff: list[dict[str, Any]], limit: int = 20) -> list[str]:
    """Kurzfassung eines Diffs für die Konfigurationshistorie."""
    return [f"{d['change']}:{d['path']}" for d in diff[:limit]]


# --- Vorlagen ------------------------------------------------------------------------


def _sun(event: str, offset: int) -> dict[str, Any]:
    return {"type": "sun", "event": event, "offset_min": offset, "not_before": None, "not_after": None}


def _at(hhmm: str) -> dict[str, Any]:
    return {"type": "time", "time": hhmm, "not_before": None, "not_after": None}


def _window(
    window_id: str, label: str, start: dict[str, Any], end: dict[str, Any], *, next_day: bool
) -> dict[str, Any]:
    return {
        "id": window_id,
        "label": label,
        "start": start,
        "end": end,
        "end_next_day": next_day,
        "weekdays": None,
    }


def builtin_templates() -> list[dict[str, Any]]:
    """Die Vorlagen der heutigen Modi (4.3, 4.15); ``custom`` startet ohne Fenster."""
    evening = _window("abend", "Abend", _sun("sunset", -30), _at("01:00"), next_day=True)
    return [
        {"id": "evening", "name": "Abends", "builtin": True, "windows": [evening]},
        {
            "id": "morning_evening",
            "name": "Früh und abends",
            "builtin": True,
            "windows": [_window("frueh", "Früh", _at("05:00"), _sun("sunrise", 30), next_day=False), evening],
        },
        {
            "id": "all_night",
            "name": "Ganze Nacht",
            "builtin": True,
            "windows": [_window("nacht", "Nacht", _sun("sunset", -30), _sun("sunrise", 30), next_day=True)],
        },
        {"id": "custom", "name": "Eigene", "builtin": True, "windows": []},
    ]
