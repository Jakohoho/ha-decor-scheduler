"""Verwaltungslogik hinter der WebSocket-API (Spezifikation 7): Ansichten, Suche, Prüfkette, Verlauf,
Konfigurationsprüfung/-übernahme, Historie. Reine Funktionen auf ``DecorRuntime``; keine Transportdetails.

Jede Änderung der Konfiguration läuft über ``DecorRuntime.commit_config`` (Revision, Historie, Verlauf mit Urheber).
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable, Mapping
from dataclasses import replace
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .configdoc import (
    GROUP_ID_PATTERN,
    builtin_templates,
    diff_docs,
    doc_to_group,
    group_to_doc,
    validate_doc,
)
from .const import DOMAIN, SIGNAL_UPDATE
from .dates import Season
from .engine import PreviewChange
from .model import OCCASION_SEASON_PRESETS, Group, Member, Occasion, with_members
from .planner import Control, Decision, control_state, validate_group
from .runtime import DecorError, DecorRuntime, DeviceConflictError
from .serialize import GroupMeta, date_to_json

DEVIATION_KINDS = frozenset(
    {
        "manual_detected",
        "unavailable",
        "offline",
        "not_reached",
        "failed",
        "external_ignored",
        "member_conflict",
        "skipped",
        "back_online",
    }
)
STAGES = ("exists", "temporary", "controlled", "manual", "window", "early_end", "presence", "on")


class InvalidConfigError(DecorError):
    """Das Konfigurationsdokument besteht die Prüfung nicht (``errors`` mit Pfaden)."""

    def __init__(self, errors: list[dict[str, str]]) -> None:
        text = "; ".join(f"{e['path']}: {e.get('message') or e['code']}" for e in errors[:10])
        super().__init__("invalid_config", errors=text)
        self.errors = errors


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def new_id() -> str:
    return uuid.uuid4().hex


# --------------------------------------------------------------------------- Ansichten


def decision_view(dec: Decision) -> dict[str, Any]:
    return {
        "target": dec.target,
        "stage": dec.stage,
        "code": dec.code,
        "until": _iso(dec.until),
        "notes": list(dec.notes),
        "extra": dict(dec.extra),
    }


def member_view(rt: DecorRuntime, group: Group, member: Member, now: datetime) -> dict[str, Any]:
    engine = rt.engine
    key = (group.id, member.id)
    device = engine.devices.get(member.entity_id)
    override = engine.overrides.get(key)
    temp = engine.temps.get(key)
    pending = engine.pending.get(member.entity_id)
    state = rt.hass.states.get(member.entity_id)
    execution = None
    if member.entity_id in engine.failed:
        execution = "failed"
    elif pending is not None and not pending.confirmed:
        execution = "pending"
    return {
        "id": member.id,
        "entity_id": member.entity_id,
        "decor_name": member.decor_name,
        "subgroup_id": member.subgroup_id,
        "order": member.order,
        "name": state.name if state else None,
        "state": device.state if device else None,
        "exists": device.exists if device else True,
        "decision": decision_view(engine.decision(group.id, member.id, now)),
        "override": (
            {
                "state": override.state,
                "since": _iso(override.since),
                "until": _iso(override.until),
                "source": override.source,
                "user_id": override.user_id,
            }
            if override
            else None
        ),
        "temporary": (
            {
                "state": temp.temp.state,
                "until": _iso(temp.temp.until),
                "user_id": temp.temp.user_id,
                "restore": temp.restore,
            }
            if temp
            else None
        ),
        "execution": execution,
    }


def automation_hold(rt: DecorRuntime, group: Group, now: datetime) -> str | None:
    """Warum die Automatik gerade kein vorhandenes Gerät der Gruppe steuert (None = sie steuert mindestens eines)."""

    def control(part: str | None) -> Control:
        return control_state(group, part, now, rt.engine.ctx, master_enabled=rt.engine.master)

    if not (main := control(None)).controlled:
        return main.reason  # gilt für alle Teile, auch wenn zusätzlich eine Untergruppe pausiert ist
    devices = rt.engine.devices
    parts = {m.subgroup_id for m in group.members if (d := devices.get(m.entity_id)) is None or d.exists}
    return "subgroup_paused" if parts and not any(control(p).controlled for p in parts) else None


def group_view(rt: DecorRuntime, group_id: str, now: datetime) -> dict[str, Any]:
    group = rt.engine.groups[group_id]
    meta = rt.meta.get(group_id) or GroupMeta()
    ordered = sorted(group.members, key=lambda m: (m.order, m.id))
    return {
        "id": group.id,
        "name": group.name,
        "occasion": group.occasion.value,
        "revision": meta.revision,
        "status": rt.group_status(group_id).value,
        "automation": {
            "enabled": group.automation_enabled,
            "paused_until": _iso(group.paused_until),
            "subgroups": {s.id: s.automation_enabled for s in group.subgroups},
            "hold": automation_hold(rt, group, now),
        },
        "next_switch": _iso(rt.next_switch(group_id)),
        "last_switch": _iso(rt.last_switch_of(group_id)),
        "in_window": rt.in_window(group_id),
        "deko_on": rt.deko_is_on(group_id),
        "members": [member_view(rt, group, m, now) for m in ordered],
        "config": group_to_doc(group, meta),
    }


def archived_view(rt: DecorRuntime, group_id: str) -> dict[str, Any]:
    group = rt.engine.archived[group_id]
    meta = rt.meta.get(group_id) or GroupMeta()
    return {
        "id": group.id,
        "name": group.name,
        "occasion": group.occasion.value,
        "archived_at": _iso(meta.archive_at),
        "with_devices": meta.archive_with_devices,
        "members": [
            {"id": m.id, "entity_id": m.entity_id, "decor_name": m.decor_name, "subgroup_id": m.subgroup_id}
            for m in sorted(group.members, key=lambda m: (m.order, m.id))
        ],
        "config": group_to_doc(group, meta),
    }


def all_templates(rt: DecorRuntime) -> list[dict[str, Any]]:
    return [*builtin_templates(), *({**t, "builtin": False} for t in rt.templates)]


def occasions() -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for occasion in Occasion:
        preset: Season | None = OCCASION_SEASON_PRESETS[occasion]
        out.append(
            {
                "id": occasion.value,
                "season": {"start": date_to_json(preset.start), "end": date_to_json(preset.end)} if preset else None,
            }
        )
    return out


def problems_view(rt: DecorRuntime) -> list[dict[str, str]]:
    return [{"kind": k, "entity_id": e} for k, e in rt.problems()]


def conflicts_view(rt: DecorRuntime) -> list[dict[str, str]]:
    return [
        {
            "group_id": c.group_id,
            "member_id": c.member_id,
            "entity_id": c.entity_id,
            "other_group_id": c.other_group_id,
            "other_member_id": c.other_member_id,
            "other_entity_id": c.other_entity_id,
        }
        for c in rt.member_conflicts
    ]


def state_snapshot(rt: DecorRuntime) -> dict[str, Any]:
    """Gesamtstand für ``subscribe``. ``groups`` ist ein Objekt nach ID, ``group_order`` die Reihenfolge."""
    now = dt_util.utcnow()
    tz = rt.engine.ctx.tz
    today = now.astimezone(tz).date()
    groups = {gid: group_view(rt, gid, now) for gid in rt.engine.groups}
    for gid, view in groups.items():
        view["plan"] = _plan_cached(rt, gid, today)
    return {
        "now": now.isoformat(),
        "revision": rt.revision,
        "master": rt.engine.master,
        "settings": config_settings(rt),
        "occasions": occasions(),
        "templates": all_templates(rt),
        "group_order": list(groups),
        "groups": groups,
        "archived": {gid: archived_view(rt, gid) for gid in rt.engine.archived},
        "problems": problems_view(rt),
        "conflicts": conflicts_view(rt),
    }


def config_settings(rt: DecorRuntime) -> dict[str, Any]:
    s = rt.engine.settings
    return {"dawn_rule": s.dawn_rule, "history_days": rt.history.days, "echo_s": s.echo_s, "settle_s": s.settle_s}


_PLAN_CACHE: dict[tuple[int, str, int, date], dict[str, Any]] = {}


def _plan_cached(rt: DecorRuntime, group_id: str, today: date) -> dict[str, Any]:
    meta = rt.meta.get(group_id) or GroupMeta()
    key = (id(rt), group_id, meta.revision, today)
    if key not in _PLAN_CACHE:
        if len(_PLAN_CACHE) > 200:
            _PLAN_CACHE.clear()
        group = rt.engine.groups[group_id]
        _PLAN_CACHE[key] = {
            "today": rt.plan_for(group, today),
            "tomorrow": rt.plan_for(group, today + timedelta(days=1)),
        }
    return _PLAN_CACHE[key]


def state_delta(prev: Mapping[str, Any], cur: Mapping[str, Any]) -> dict[str, Any] | None:
    """Unterschied zweier Stände: geänderte Gruppen, entfernte Gruppen, geänderte übrige Schlüssel."""
    delta: dict[str, Any] = {}
    changed = {gid: v for gid, v in cur["groups"].items() if prev["groups"].get(gid) != v}
    removed = [gid for gid in prev["groups"] if gid not in cur["groups"]]
    if changed:
        delta["groups"] = changed
    if removed:
        delta["removed_groups"] = removed
    for key, value in cur.items():
        if key in ("groups", "now"):
            continue
        if prev.get(key) != value:
            delta[key] = value
    if not delta:
        return None
    delta["now"] = cur["now"]
    return delta


# ------------------------------------------------------------------------------ Suche


def _area_name(hass: Any, entity_id: str) -> str | None:
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None:
        return None
    area_id = ent.area_id
    if area_id is None and ent.device_id:
        device = dr.async_get(hass).async_get(ent.device_id)
        area_id = device.area_id if device else None
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return area.name if area else None


def assignments(rt: DecorRuntime, entity_id: str) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for archived, groups in ((False, rt.engine.groups), (True, rt.engine.archived)):
        for g in groups.values():
            for m in g.members:
                if m.entity_id == entity_id:
                    out.append(
                        {
                            "group_id": g.id,
                            "group_name": g.name,
                            "member_id": m.id,
                            "subgroup_id": m.subgroup_id,
                            "decor_name": m.decor_name,
                            "archived": archived,
                        }
                    )
    return out


def search_devices(rt: DecorRuntime, query: str, limit: int = 50) -> list[dict[str, Any]]:
    """Gerät finden (4.13): HA-Name, Entity-ID, Deko-Name, Bereich; je Treffer Zuordnung und Statuszeile."""
    hass = rt.hass
    registry = er.async_get(hass)
    own = {e.entity_id for e in registry.entities.values() if e.platform == DOMAIN}
    tokens = [t for t in query.lower().split() if t]
    assigned: dict[str, set[str]] = {}  # aufgelöste Entität → Gruppen-IDs
    for g in rt.engine.groups.values():
        for m in g.members:
            for e in rt._expand(m.entity_id):
                assigned.setdefault(e, set()).add(g.id)
    candidates = {s.entity_id for s in hass.states.async_all(["switch", "light"])}
    candidates |= {m.entity_id for g in (*rt.engine.groups.values(), *rt.engine.archived.values()) for m in g.members}
    now = dt_util.utcnow()
    results: list[dict[str, Any]] = []
    for entity_id in sorted(candidates - own):
        state = hass.states.get(entity_id)
        name = state.name if state else None
        area = _area_name(hass, entity_id)
        found = assignments(rt, entity_id)
        haystack = " ".join(
            [entity_id, name or "", area or "", *(a["decor_name"] for a in found), *(a["group_name"] for a in found)]
        ).lower()
        if not all(t in haystack for t in tokens):
            continue
        expanded = rt._expand(entity_id)
        members_in_use = {e for e in expanded if e != entity_id and e in assigned}
        blocked_by = sorted({g for e in members_in_use for g in assigned[e]})
        item: dict[str, Any] = {
            "entity_id": entity_id,
            "name": name,
            "area": area,
            "domain": entity_id.split(".", 1)[0],
            "state": state.state if state else None,
            "exists": state is not None or registry.async_get(entity_id) is not None,
            "assignments": found,
            "ha_group_members": sorted(expanded - {entity_id}) or None,
            "blocked_by_groups": blocked_by,
            "line": None,
        }
        active = next((a for a in found if not a["archived"]), None)
        if active is not None:
            dec = rt.engine.decision(active["group_id"], active["member_id"], now)
            item["line"] = decision_view(dec)
        results.append(item)
        if len(results) >= limit:
            break
    return results


# ------------------------------------------------------------------------- Prüfkette


def explain(rt: DecorRuntime, entity_id: str, group_id: str | None = None) -> dict[str, Any]:
    """„Prüfkette jetzt“ (5.2) je Zuordnung des Geräts in aktiven Gruppen."""
    now = dt_util.utcnow()
    out: list[dict[str, Any]] = []
    for g in rt.engine.groups.values():
        if group_id is not None and g.id != group_id:
            continue
        for m in g.members:
            if m.entity_id != entity_id:
                continue
            dec = rt.engine.decision(g.id, m.id, now)
            ctrl = control_state(g, m.subgroup_id, now, rt.engine.ctx, master_enabled=rt.engine.master)
            presence = rt.engine.member_presence(g.id, m.id, now)
            out.append(
                {
                    "group_id": g.id,
                    "group_name": g.name,
                    "member": member_view(rt, g, m, now),
                    "decision": decision_view(dec),
                    "chain": [
                        {
                            "stage": n,
                            "name": name,
                            "result": "applies" if n == dec.stage else ("passed" if n < dec.stage else "not_reached"),
                        }
                        for n, name in enumerate(STAGES, start=1)
                    ],
                    "control": {"controlled": ctrl.controlled, "reason": ctrl.reason, "until": _iso(ctrl.until)},
                    "presence": presence.value if presence else None,
                    "next_edges": rt.plan_for(g, now.astimezone(rt.engine.ctx.tz).date()),
                }
            )
    return {
        "entity_id": entity_id,
        "evaluated_at": now.isoformat(),
        "assignments": assignments(rt, entity_id),
        "chains": out,
    }


# ------------------------------------------------------------------------------ Verlauf


def _entry_view(entry: list[Any]) -> dict[str, Any]:
    ts, gid, mid, kind, detail = entry
    return {
        "time": datetime.fromtimestamp(ts, tz=dt_util.UTC).isoformat(),
        "group_id": gid,
        "member_id": mid,
        "kind": kind,
        "detail": detail,
    }


def history_list(
    rt: DecorRuntime,
    *,
    days: int | None = None,
    group_id: str | None = None,
    entity_id: str | None = None,
    only_deviations: bool = False,
    config_only: bool = False,
    limit: int = 500,
) -> list[dict[str, Any]]:
    """Verlauf, neueste zuerst. Konfigurationsänderungen (``kind == "config"``) getrennt filterbar."""
    keys: set[tuple[str, str]] | None = None
    if entity_id is not None:
        keys = {
            (g.id, m.id)
            for groups in (rt.engine.groups, rt.engine.archived)
            for g in groups.values()
            for m in g.members
            if m.entity_id == entity_id
        }
    cutoff = (dt_util.utcnow() - timedelta(days=days)).timestamp() if days else 0.0
    out: list[dict[str, Any]] = []
    for entry in reversed(rt.history.entries):
        if entry[0] < cutoff:
            break
        is_config = entry[3] == "config"
        if config_only != is_config and (config_only or is_config):
            continue
        if group_id is not None and entry[1] != group_id:
            continue
        if keys is not None and (entry[1], entry[2]) not in keys:
            continue
        if only_deviations and entry[3] not in DEVIATION_KINDS:
            continue
        out.append(_entry_view(entry))
        if len(out) >= limit:
            break
    return out


# ----------------------------------------------------- Konfiguration prüfen / übernehmen


def _merged_doc(rt: DecorRuntime, groups: Mapping[str, Group], removed: Iterable[str], settings: Any) -> dict[str, Any]:
    """Konfigurationsstand nach der Übernahme (kanonisch), für Diff und Historie."""
    gone = set(removed)
    order = [gid for gid in rt.engine.groups if gid not in gone] + [
        gid for gid in groups if gid not in rt.engine.groups
    ]
    final = {gid: groups.get(gid) or rt.engine.groups[gid] for gid in order}
    return {
        "version": 1,
        "settings": settings,
        "groups": [group_to_doc(g, rt.meta.get(g.id) or GroupMeta()) for g in final.values()],
    }


def validate_config(
    rt: DecorRuntime,
    doc: Any,
    *,
    revision: int | None = None,
    delete_missing: bool = False,
    skipped: list[dict[str, str]] | None = None,
) -> tuple[dict[str, Any], dict[str, Group], list[str]]:
    """Trockenlauf (``config/validate``): Fehler mit Pfad, Diff, Schaltzeiten heute/morgen, sofort betroffene Geräte."""
    report: dict[str, Any] = {
        "valid": False,
        "errors": [],
        "warnings": [],
        "revision": rt.revision,
        "diff": [],
        "schedule": {},
        "affected": [],
        "removed_groups": [],
        "skipped": skipped or [],
    }
    parsed, errors = validate_doc(doc)
    report["errors"] = errors
    if revision is not None and revision != rt.revision:
        errors.append({"path": "revision", "code": "stale_revision", "message": "configuration changed meanwhile"})
    if parsed is None:
        return report, {}, []
    ctx = rt.engine.ctx
    upserts: dict[str, Group] = {}
    for g in parsed["groups"]:
        gid = g["id"]
        if gid in rt.engine.archived:
            errors.append({"path": f"groups.{gid}", "code": "group_archived", "message": "group is archived"})
            continue
        if gid not in rt.engine.groups and not GROUP_ID_PATTERN.match(gid):
            errors.append({"path": f"groups.{gid}.id", "code": "invalid_id", "message": "invalid group id"})
            continue
        try:
            group = doc_to_group(g, rt.engine.groups.get(gid))
        except (ValueError, KeyError) as err:  # Modellgrenzen jenseits des Schemas
            errors.append({"path": f"groups.{gid}", "code": "invalid", "message": str(err)})
            continue
        for issue in validate_group(group, ctx):
            entry = {"path": f"groups.{gid}.{issue.path}", "code": issue.code, "message": issue.code}
            (errors if issue.severity == "error" else report["warnings"]).append(entry)
        for mid, code in rt.entity_problems(group):
            errors.append({"path": f"groups.{gid}.members.{mid}.entity_id", "code": code, "message": code})
        upserts[gid] = group
    removed = [gid for gid in rt.engine.groups if gid not in upserts] if delete_missing else []
    report["removed_groups"] = removed
    final = {gid: g for gid, g in rt.engine.groups.items() if gid not in removed}
    final.update(upserts)
    before = {c.key for c in rt.find_conflicts(rt.engine.groups.values())}
    for c in rt.find_conflicts(final.values()):
        if c.key not in before:
            errors.append(
                {
                    "path": f"groups.{c.group_id}.members.{c.member_id}",
                    "code": "member_conflict",
                    "message": f"{c.entity_id} overlaps {c.other_entity_id} in group {c.other_group_id}",
                }
            )
    settings = {**config_settings(rt), **(parsed.get("settings") or {})}
    new_doc = _merged_doc(rt, upserts, removed, settings)
    report["diff"] = diff_docs(rt.snapshot_doc(), new_doc)
    tz = ctx.tz
    today = dt_util.utcnow().astimezone(tz).date()
    for gid, group in upserts.items():
        if any(e["path"].startswith(f"groups.{gid}.") for e in errors):
            continue
        report["schedule"][gid] = {
            "today": rt.plan_for(group, today),
            "tomorrow": rt.plan_for(group, today + timedelta(days=1)),
        }
    if not errors:
        report["affected"] = [_change(c) for c in rt.preview_changes(upserts)]
    report["valid"] = not errors
    report["errors"] = errors
    return report, upserts, removed


def _change(c: PreviewChange) -> dict[str, Any]:
    return {
        "group_id": c.group_id,
        "member_id": c.member_id,
        "entity_id": c.entity_id,
        "state": "on" if c.target else "off",
        "reason": c.code,
    }


def apply_config(
    rt: DecorRuntime,
    doc: Any,
    *,
    revision: int,
    user_id: str | None,
    delete_missing: bool = False,
    turn_off: bool = False,
    action: str = "config_apply",
    skipped: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """``config/apply``: atomar, nur mit passender Revision; Wiederherstellungspunkt über die Historie."""
    report, upserts, removed = validate_config(
        rt, doc, revision=revision, delete_missing=delete_missing, skipped=skipped
    )
    if not report["valid"]:
        if any(e["code"] == "stale_revision" for e in report["errors"]):
            from .runtime import StaleRevisionError

            raise StaleRevisionError
        raise InvalidConfigError(report["errors"])
    parsed, _ = validate_doc(doc)
    assert parsed is not None
    results = rt.apply_groups(upserts, removed, turn_off=turn_off)
    if parsed.get("settings"):
        rt.apply_settings(parsed["settings"])
    changed = rt.commit_config(action, user_id)
    report["applied"] = True
    report["changed"] = changed
    report["revision"] = rt.revision
    report["release_results"] = [{"entity_id": r.entity_id, "result": r.result} for r in results]
    return report


def history_overview(rt: DecorRuntime, *, include_config: bool = False) -> list[dict[str, Any]]:
    out = []
    for entry in reversed(rt.config_history):
        item = {
            "id": entry["id"],
            "time": entry["time"],
            "user_id": entry["user_id"],
            "action": entry["action"],
            "summary": entry["summary"],
            "groups": [g["id"] for g in entry["config"]["groups"]],
        }
        if include_config:
            item["config"] = entry["config"]
        out.append(item)
    return out


def restore_config(
    rt: DecorRuntime,
    history_id: int,
    *,
    revision: int | None,
    user_id: str | None,
    dry_run: bool,
    turn_off: bool = False,
) -> dict[str, Any]:
    """``config/restore``: Stand aus der Historie als **neue** Konfigurationsübernahme (gleiche Prüfung, Konfliktsperre,
    Vorschau). Laufzeitzustände (Handbetrieb, Pausen, „Vorübergehend“) werden nie zurückgespielt."""
    entry = next((e for e in rt.config_history if e["id"] == history_id), None)
    if entry is None:
        raise DecorError("unknown_history")
    doc = {k: v for k, v in entry["config"].items() if k in ("version", "settings", "groups")}
    skipped: list[dict[str, str]] = []
    kept = []
    for g in doc["groups"]:
        if g["id"] in rt.engine.archived:  # archivierte Gruppen werden über ihr Wiederherstellen reaktiviert
            skipped.append({"group_id": g["id"], "reason": "group_archived"})
        else:
            kept.append(g)
    doc["groups"] = kept
    if dry_run:
        report, _, _ = validate_config(rt, doc, revision=revision, delete_missing=True, skipped=skipped)
        return report
    assert revision is not None
    return apply_config(
        rt,
        doc,
        revision=revision,
        user_id=user_id,
        delete_missing=True,
        turn_off=turn_off,
        action=f"restore:{history_id}",
        skipped=skipped,
    )


# ------------------------------------------------------------------------ Gruppen-Befehle


def _canon_group(rt: DecorRuntime, raw: Any) -> Group:
    """Ein einzelner Gruppen-Eintrag durch dieselbe Prüfung wie das Dokument."""
    parsed, errors = validate_doc({"groups": [raw]})
    if parsed is None:
        raise InvalidConfigError(errors)
    gid = parsed["groups"][0]["id"]
    return doc_to_group(parsed["groups"][0], rt.engine.groups.get(gid))


def default_group_doc(group_id: str, name: str, occasion: str) -> dict[str, Any]:
    return group_to_doc(Group(group_id, name, Occasion(occasion)))


def template_by_id(rt: DecorRuntime, template_id: str) -> dict[str, Any]:
    for tpl in all_templates(rt):
        if tpl["id"] == template_id:
            return tpl
    raise DecorError("unknown_template")


def create_group(
    rt: DecorRuntime,
    *,
    name: str,
    occasion: str,
    template: str | None,
    config: Mapping[str, Any] | None,
    members: list[dict[str, Any]] | None,
    user_id: str | None,
) -> str:
    """Neue Gruppe (8.2: Standard „Früh und abends“, täglich, ohne Saison, gleichzeitig, Anwesenheit egal)."""
    gid = new_id()
    doc = default_group_doc(gid, name, occasion)
    tpl = template_by_id(rt, template or "morning_evening")
    if "config" in tpl:  # eigene Vorlage: Einstellungen einer Gruppe
        for key in ("windows", "season", "pattern", "presence", "subgroups"):
            if key in tpl["config"]:
                doc[key] = tpl["config"][key]
    else:
        doc["windows"] = tpl["windows"]
    doc.update({k: v for k, v in (config or {}).items() if k not in ("id", "members")})
    doc["name"], doc["occasion"] = name, occasion
    doc["members"] = [{"id": new_id()[:8], **m} for m in (members or [])]
    group = _canon_group(rt, doc)
    rt.apply_groups({gid: group})
    rt.commit_config("group_create", user_id, gid)
    return gid


def update_group(rt: DecorRuntime, raw: Any, *, revision: int, user_id: str | None) -> int:
    from .runtime import StaleRevisionError

    gid = raw.get("id") if isinstance(raw, Mapping) else None
    if not isinstance(gid, str):
        raise InvalidConfigError([{"path": "group.id", "code": "schema", "message": "group id must be a string"}])
    if gid in rt.engine.archived:
        raise DecorError("group_archived")
    if gid not in rt.engine.groups:
        raise DecorError("unknown_group")
    meta = rt.meta.get(gid) or GroupMeta()
    if meta.revision != revision:
        raise StaleRevisionError
    group = _canon_group(rt, raw)
    rt.apply_groups({gid: group})
    rt.commit_config("group_update", user_id, gid)
    return (rt.meta.get(gid) or GroupMeta()).revision


def duplicate_group(rt: DecorRuntime, group_id: str, name: str | None, user_id: str | None) -> str:
    """Duplizieren übernimmt nur Einstellungen (keine Geräte, kein Laufzeitzustand, 4.11)."""
    src = rt.engine.groups.get(group_id) or rt.engine.archived.get(group_id)
    if src is None:
        raise DecorError("unknown_group")
    gid = new_id()
    doc = group_to_doc(src, rt.meta.get(group_id))
    doc["id"], doc["name"], doc["members"] = gid, name or src.name, []
    doc["windows"] = _template_windows(doc["windows"])
    rt.apply_groups({gid: _canon_group(rt, doc)})
    rt.commit_config("group_duplicate", user_id, gid)
    return gid


def _template_windows(windows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Templates and duplicates do not carry the members that own the profiles.
    return [{k: v for k, v in w.items() if k != "light_profiles"} for w in windows]


def save_template(rt: DecorRuntime, group_id: str, name: str, user_id: str | None) -> str:
    src = rt.engine.groups.get(group_id) or rt.engine.archived.get(group_id)
    if src is None:
        raise DecorError("unknown_group")
    doc = group_to_doc(src, rt.meta.get(group_id))
    config = {k: doc[k] for k in ("windows", "season", "pattern", "presence", "subgroups")}
    config["windows"] = _template_windows(doc["windows"])
    config["subgroups"] = [{**s, "id": s["id"]} for s in doc["subgroups"]]
    tid = new_id()
    rt.templates.append({"id": tid, "name": name, "config": config})
    del rt.templates[:-50]
    rt._persist(now=True)
    async_dispatcher_send(rt.hass, SIGNAL_UPDATE)
    return tid


def delete_template(rt: DecorRuntime, template_id: str) -> None:
    before = len(rt.templates)
    rt.templates[:] = [t for t in rt.templates if t["id"] != template_id]
    if len(rt.templates) == before:
        raise DecorError("unknown_template")
    rt._persist(now=True)
    async_dispatcher_send(rt.hass, SIGNAL_UPDATE)


def restore_check(rt: DecorRuntime, group_id: str) -> dict[str, Any]:
    """Vorprüfung fürs Wiederherstellen (4.11): Konflikte, fehlende Geräte, was sofort schalten würde."""
    group = rt.engine.archived.get(group_id)
    if group is None:
        raise DecorError("unknown_group")
    mine = {m.id: rt._expand(m.entity_id) for m in group.members}
    conflicts: list[dict[str, str]] = []
    for other in rt.engine.groups.values():
        for om in other.members:
            oe = rt._expand(om.entity_id)
            for mid, me in mine.items():
                if me & oe:
                    member = group.member(mid)
                    conflicts.append(
                        {
                            "entity_id": member.entity_id if member else "",
                            "member_id": mid,
                            "group_id": other.id,
                            "group_name": other.name,
                            "other_entity_id": om.entity_id,
                        }
                    )
    registry = er.async_get(rt.hass)
    missing = [
        m.entity_id
        for m in group.members
        if rt.hass.states.get(m.entity_id) is None and registry.async_get(m.entity_id) is None
    ]
    replaced = rt.replaced_members(group)
    for m in group.members:
        if m.id not in replaced:
            rt._sync_device(m.entity_id)
    preview = rt.preview_changes({group_id: replace(group, automation_enabled=True, paused_until=None)})
    return {
        "blocked": bool(conflicts),
        "conflicts": conflicts,
        "missing": missing,
        "would_switch": [_change(c) for c in preview if c.member_id not in replaced],
    }


def group_text(rt: DecorRuntime, group_id: str) -> str:
    """„Als Text anzeigen“ (nur lesen): Einstellungen einer Gruppe als kurzer Text."""
    group = rt.engine.groups.get(group_id) or rt.engine.archived.get(group_id)
    if group is None:
        raise DecorError("unknown_group")
    doc = group_to_doc(group, rt.meta.get(group_id))
    lines = [f"{group.name} [{group.occasion.value}] ({'archived' if group_id in rt.engine.archived else 'active'})"]

    def edge(e: Mapping[str, Any]) -> str:
        if e["type"] == "time":
            return str(e["time"])
        off = e.get("offset_min", 0)
        return f"{e['event']}{off:+d}min" if off else str(e["event"])

    for w in doc["windows"]:
        days = "daily" if not w["weekdays"] else ",".join(str(d) for d in w["weekdays"])
        nxt = " (+1 day)" if w["end_next_day"] else ""
        lines.append(f"window {w['label'] or w['id']}: {edge(w['start'])} - {edge(w['end'])}{nxt}, {days}")
    if doc["season"]:
        lines.append(f"season: {doc['season']['start']} - {doc['season']['end']}")
    lines.append(f"pattern on: {doc['pattern']['on']['mode']}, off: {doc['pattern']['off']['mode']}")
    lines.append(f"presence: {doc['presence']['mode']}")
    for s in doc["subgroups"]:
        lines.append(
            f"subgroup {s['name'] or s['id']}: presence={s['presence']}, early_end={list(s['early_end'])}"
            + ("" if s.get("rules_enabled", True) else " (rules ignored)")
        )
    for m in doc["members"]:
        lines.append(f"device {m['entity_id']} as '{m['decor_name']}' in {m['subgroup_id'] or 'main'}")
    return "\n".join(lines)


# ------------------------------------------------------------------------ Geräte-Befehle


def _replace_members(group: Group, members: Iterable[Member]) -> Group:
    return with_members(group, tuple(members))


def member_add(
    rt: DecorRuntime,
    group_id: str,
    entity_id: str,
    *,
    subgroup_id: str | None,
    decor_name: str,
    move: bool,
    user_id: str | None,
) -> str:
    group = rt.engine.groups.get(group_id)
    if group is None:
        raise DecorError("unknown_group")
    if subgroup_id is not None and group.subgroup(subgroup_id) is None:
        raise DecorError("unknown_subgroup")
    owner_id = rt.engine.owner_of(entity_id, ignore=group_id)
    if owner_id is not None and not move:
        owner = rt.engine.groups[owner_id]
        raise DeviceConflictError(f"{entity_id} → {owner.name or owner.id}")
    if owner_id is None and any(m.entity_id == entity_id for m in group.members):
        raise DeviceConflictError(f"{entity_id} → {group.name or group.id}")
    member_id = new_id()[:8]
    order = max((m.order for m in group.members), default=-1) + 1
    name = decor_name
    upserts: dict[str, Group] = {}
    if owner_id is not None:  # „hierher verschieben“: Deko-Name bleibt, kein Zwischen-Aus
        source = rt.engine.groups[owner_id]
        old = next(m for m in source.members if m.entity_id == entity_id)
        name = decor_name or old.decor_name
        upserts[owner_id] = _replace_members(source, (m for m in source.members if m.id != old.id))
    new_member = Member(member_id, entity_id, name, subgroup_id, order)
    upserts[group_id] = _replace_members(group, (*group.members, new_member))
    rt.apply_groups(upserts)
    rt.commit_config("member_move" if owner_id else "member_add", user_id, group_id)
    return member_id


def member_move(
    rt: DecorRuntime, group_id: str, member_id: str, target_group_id: str, subgroup_id: str | None, user_id: str | None
) -> str:
    src, dst = rt.engine.groups.get(group_id), rt.engine.groups.get(target_group_id)
    if src is None or dst is None:
        raise DecorError("unknown_group")
    member = src.member(member_id)
    if member is None:
        raise DecorError("unknown_member")
    if group_id == target_group_id:
        raise DecorError("same_group")
    if subgroup_id is not None and dst.subgroup(subgroup_id) is None:
        raise DecorError("unknown_subgroup")
    new_id_ = member.id if dst.member(member.id) is None else new_id()[:8]
    moved = replace(
        member, id=new_id_, subgroup_id=subgroup_id, order=max((m.order for m in dst.members), default=-1) + 1
    )
    rt.apply_groups(
        {
            group_id: _replace_members(src, (m for m in src.members if m.id != member_id)),
            target_group_id: _replace_members(dst, (*dst.members, moved)),
        }
    )
    rt.commit_config("member_move", user_id, target_group_id)
    return new_id_


def member_set(
    rt: DecorRuntime,
    group_id: str,
    member_id: str,
    *,
    decor_name: str | None,
    subgroup_id: str | None | bool,
    order: int | None,
    user_id: str | None,
) -> None:
    group = rt.engine.groups.get(group_id)
    if group is None:
        raise DecorError("unknown_group")
    member = group.member(member_id)
    if member is None:
        raise DecorError("unknown_member")
    changes: dict[str, Any] = {}
    if decor_name is not None:
        changes["decor_name"] = decor_name
    if subgroup_id is not False:
        if subgroup_id is not None and group.subgroup(str(subgroup_id)) is None:
            raise DecorError("unknown_subgroup")
        changes["subgroup_id"] = subgroup_id
    if order is not None:
        changes["order"] = order
    updated = replace(member, **changes)
    rt.apply_groups({group_id: _replace_members(group, (updated if m.id == member_id else m for m in group.members))})
    rt.commit_config("member_set", user_id, group_id)


def member_reorder(rt: DecorRuntime, group_id: str, member_ids: list[str], user_id: str | None) -> None:
    group = rt.engine.groups.get(group_id)
    if group is None:
        raise DecorError("unknown_group")
    if sorted(member_ids) != sorted(m.id for m in group.members):
        raise DecorError("unknown_member")
    position = {mid: i for i, mid in enumerate(member_ids)}
    rt.apply_groups({group_id: _replace_members(group, (replace(m, order=position[m.id]) for m in group.members))})
    rt.commit_config("member_reorder", user_id, group_id)


def names_scope(
    rt: DecorRuntime,
    group_id: str | None,
    *,
    subgroup_id: str | None,
    only_main: bool,
    member_id: str | None,
    include_archived: bool,
) -> list[tuple[str, Member]]:
    """Betroffene Deko-Namen (Vorschau von ``names/reset``)."""
    groups: list[Group]
    if group_id is None:
        groups = list(rt.engine.groups.values()) + (list(rt.engine.archived.values()) if include_archived else [])
    else:
        found = rt.engine.groups.get(group_id)
        if found is None:
            raise DecorError("unknown_group")
        groups = [found]
    hits: list[tuple[str, Member]] = []
    for g in groups:
        for m in g.members:
            if not m.decor_name:
                continue
            if member_id is not None and m.id != member_id:
                continue
            if subgroup_id is not None and m.subgroup_id != subgroup_id:
                continue
            if only_main and m.subgroup_id is not None:
                continue
            hits.append((g.id, m))
    return hits


def names_reset(
    rt: DecorRuntime,
    group_id: str | None,
    *,
    subgroup_id: str | None,
    only_main: bool,
    member_id: str | None,
    include_archived: bool,
    user_id: str | None,
) -> list[dict[str, str]]:
    hits = names_scope(
        rt,
        group_id,
        subgroup_id=subgroup_id,
        only_main=only_main,
        member_id=member_id,
        include_archived=include_archived,
    )
    for gid in dict.fromkeys(g for g, _ in hits):
        if gid in rt.engine.archived:
            group = rt.engine.archived[gid]
            ids = {m.id for g, m in hits if g == gid}
            rt.engine.archived[gid] = _replace_members(
                group, (replace(m, decor_name="") if m.id in ids else m for m in group.members)
            )
            rt._bump([gid])
        else:
            # Ein Aufruf je Gruppe: Der Editor erwartet je Befehl genau eine neue Revision.
            rt.reset_names(gid, subgroup_id=subgroup_id, only_main=only_main, member_id=member_id)
    rt._persist(now=True)
    rt.commit_config("names_reset", user_id, group_id or "")
    return [{"group_id": g, "member_id": m.id, "entity_id": m.entity_id, "decor_name": m.decor_name} for g, m in hits]


# ------------------------------------------------------------------------------ Saison


def season_candidates(rt: DecorRuntime, occasion: str, *, ending: bool) -> list[dict[str, Any]]:
    """Dialog „Saison beenden/starten“ (4.10): Gruppen des Anlasses, mit Hinweisen."""
    out: list[dict[str, Any]] = []
    for g in rt.engine.groups.values():
        if g.occasion.value != occasion:
            continue
        paused = not g.automation_enabled
        if ending == paused:  # beenden: noch laufende; starten: pausierte
            continue
        out.append(
            {
                "group_id": g.id,
                "name": g.name,
                "has_season": g.season is not None,
                "devices_on": sum(1 for m in g.members if (v := rt.engine.devices.get(m.entity_id)) and v.on),
                "names": sum(1 for m in g.members if m.decor_name),
            }
        )
    return out


def season_end(rt: DecorRuntime, group_ids: list[str], *, turn_off: bool, user_id: str | None) -> None:
    for gid in group_ids:
        if gid not in rt.engine.groups:
            raise DecorError("unknown_group")
    rt.end_season(group_ids, turn_off=turn_off)
    rt.commit_config("season_end", user_id)


def season_start(rt: DecorRuntime, group_ids: list[str], *, user_id: str | None) -> None:
    for gid in group_ids:
        if gid not in rt.engine.groups:
            raise DecorError("unknown_group")
    rt.start_season(group_ids)
    rt.commit_config("season_start", user_id)
