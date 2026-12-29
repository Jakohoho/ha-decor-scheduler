"""WebSocket-API (Spezifikation 6, 7): Panel **und** KI nutzen dieselben dokumentierten Befehle.

* Jeder Befehl trägt serverseitig ``require_admin`` (auch Lesen und Abos); Panel-Sichtbarkeit ist keine
  Berechtigung.
* Schema und fachliche Invarianten werden im Backend geprüft (probatio bzw. ``admin``/``runtime``).
* Pflichtablauf für KIs: ``config/get`` → ändern → ``config/validate`` → Diff dem Menschen zeigen → ``config/apply``.
* Vollständige Beschreibung: ``docs/automation-api.md``.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

import probatio as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util

from . import admin
from .configdoc import NAME_MAX
from .const import DOMAIN, ISSUE_ENTITY_MISSING, SIGNAL_GROUPS_CHANGED, SIGNAL_UPDATE
from .model import Occasion
from .planner import plan_day_windows, validate_group
from .runtime import DecorError, DecorRuntime

Handler = Callable[[HomeAssistant, DecorRuntime, websocket_api.ActiveConnection, dict[str, Any]], Any]

COMMANDS: list[Callable[..., Any]] = []
"""Alle registrierten Befehlsfunktionen (für ``async_setup`` und die Tests)."""

COMMAND_TYPES: list[str] = []


@dataclass(slots=True)
class After:
    """Ergebnis plus Aktion, die **nach** dem Ergebnis läuft (Abos: erst ``result``, dann ``event``)."""

    result: Any
    action: Callable[[], None]


def _runtime(hass: HomeAssistant) -> DecorRuntime:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="not_loaded")
    runtime: DecorRuntime = entries[0].runtime_data
    return runtime


def command(name: str, schema: dict[Any, Any] | None = None) -> Callable[[Handler], Callable[..., Any]]:
    """Befehl ``decor_scheduler/<name>`` registrieren: Schema, ``require_admin`` und Fehlerabbildung."""
    full: dict[Any, Any] = {vol.Required("type"): f"{DOMAIN}/{name}", **(schema or {})}

    def decorator(func: Handler) -> Callable[..., Any]:
        @websocket_api.websocket_command(full)
        @websocket_api.require_admin
        def handler(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
            try:
                result = func(hass, _runtime(hass), connection, msg)
            except admin.InvalidConfigError as err:
                connection.send_error(msg["id"], "invalid_config", str(err))
                return
            except DecorError as err:
                connection.send_error(
                    msg["id"],
                    err.translation_key or "error",
                    str(err),
                    translation_key=err.translation_key,
                    translation_domain=DOMAIN,
                    translation_placeholders=err.translation_placeholders,
                )
                return
            except HomeAssistantError as err:
                connection.send_error(msg["id"], getattr(err, "translation_key", None) or "error", str(err))
                return
            if isinstance(result, After):
                connection.send_result(msg["id"], result.result)
                result.action()
            else:
                connection.send_result(msg["id"], result)

        COMMANDS.append(handler)
        COMMAND_TYPES.append(f"{DOMAIN}/{name}")
        return handler

    return decorator


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """Einmalig in ``async_setup`` (WS-Befehle lassen sich nicht wieder abmelden)."""
    for handler in COMMANDS:
        websocket_api.async_register_command(hass, handler)


# ------------------------------------------------------------------------- Schemas

_NAME = vol.All(str, vol.Length(min=1, max=NAME_MAX))
_DECOR_NAME = vol.All(str, vol.Length(max=NAME_MAX))
_ID = vol.All(str, vol.Length(min=1))
_OCCASION = vol.In([o.value for o in Occasion])


def _when(value: str) -> datetime:
    parsed = dt_util.parse_datetime(value)
    if parsed is None:
        raise vol.Invalid("expected ISO 8601 date and time")
    return parsed


def _day(value: str) -> date:
    parsed = dt_util.parse_date(value)
    if parsed is None:
        raise vol.Invalid("expected ISO 8601 date")
    return parsed


def _user(connection: websocket_api.ActiveConnection) -> str | None:
    return connection.user.id if connection.user else None


# ---------------------------------------------------------------------------- Lesen


@command("state")
def ws_state(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Gesamtstand einmalig."""
    return admin.state_snapshot(rt)


@command("subscribe")
def ws_subscribe(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Abo: erst ``result``, dann ``event`` ``snapshot`` (voller Stand), danach ``delta`` bei jeder Änderung."""
    msg_id = msg["id"]
    last: dict[str, Any] = {}

    @callback
    def push(*_args: Any) -> None:
        nonlocal last
        loaded = hass.config_entries.async_loaded_entries(DOMAIN)
        if not loaded or loaded[0].runtime_data is not rt:  # entladen oder neu geladen: Abo beenden
            unsubscribe()
            connection.subscriptions.pop(msg_id, None)
            connection.send_message(websocket_api.event_message(msg_id, {"type": "closed"}))
            return
        current = admin.state_snapshot(rt)
        delta = admin.state_delta(last, current)
        if delta is None:
            return
        last = current
        connection.send_message(websocket_api.event_message(msg_id, {"type": "delta", **delta}))

    unsubs = [
        async_dispatcher_connect(hass, SIGNAL_UPDATE, push),
        async_dispatcher_connect(hass, SIGNAL_GROUPS_CHANGED, push),
    ]

    @callback
    def unsubscribe() -> None:
        for unsub in unsubs:
            unsub()

    connection.subscriptions[msg_id] = unsubscribe

    @callback
    def first() -> None:
        nonlocal last
        last = admin.state_snapshot(rt)
        connection.send_message(websocket_api.event_message(msg_id, {"type": "snapshot", "state": last}))

    return After(None, first)


@command(
    "device/search",
    {
        vol.Optional("query", default=""): str,
        vol.Optional("limit", default=50): vol.All(int, vol.Range(min=1, max=200)),
    },
)
def ws_device_search(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"results": admin.search_devices(rt, msg["query"], msg["limit"])}


@command("device/explain", {vol.Required("entity_id"): _ID, vol.Optional("group_id"): _ID})
def ws_device_explain(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return admin.explain(rt, msg["entity_id"], msg.get("group_id"))


@command(
    "device/history",
    {
        vol.Required("entity_id"): _ID,
        vol.Optional("days"): vol.All(int, vol.Range(min=1, max=90)),
        vol.Optional("limit", default=300): vol.All(int, vol.Range(min=1, max=1000)),
    },
)
def ws_device_history(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {
        "entries": admin.history_list(rt, days=msg.get("days"), entity_id=msg["entity_id"], limit=msg["limit"]),
        "gaps": rt.history.gaps(dt_util.utcnow(), msg.get("days")),
    }


@command(
    "history/list",
    {
        vol.Optional("days"): vol.All(int, vol.Range(min=1, max=90)),
        vol.Optional("group_id"): _ID,
        vol.Optional("only_deviations", default=False): bool,
        vol.Optional("config_only", default=False): bool,
        vol.Optional("limit", default=500): vol.All(int, vol.Range(min=1, max=2000)),
    },
)
def ws_history_list(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {
        "gaps": [] if msg["config_only"] else rt.history.gaps(dt_util.utcnow(), msg.get("days")),
        "entries": admin.history_list(
            rt,
            days=msg.get("days"),
            group_id=msg.get("group_id"),
            only_deviations=msg["only_deviations"],
            config_only=msg["config_only"],
            limit=msg["limit"],
        ),
    }


@command(
    "preview",
    {
        vol.Optional("group_id"): _ID,
        vol.Optional("config"): dict,
        vol.Optional("date"): vol.All(str, _day),
        vol.Optional("days", default=1): vol.All(int, vol.Range(min=1, max=7)),
    },
)
def ws_preview(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Tagesplan für ein Datum, für eine gespeicherte Gruppe oder einen Entwurf – ohne zu speichern."""
    if ("group_id" in msg) == ("config" in msg):
        raise DecorError("group_or_config")
    if "config" in msg:
        group = admin._canon_group(rt, msg["config"])
        problems = validate_group(group, rt.engine.ctx)
    else:
        found = rt.engine.groups.get(msg["group_id"]) or rt.engine.archived.get(msg["group_id"])
        if found is None:
            raise DecorError("unknown_group")
        group, problems = found, []
    start = msg.get("date") or dt_util.utcnow().astimezone(rt.engine.ctx.tz).date()
    days = []
    for i in range(0 if any(p.severity == "error" for p in problems) else msg["days"]):
        day = start + timedelta(days=i)
        days.append(
            {
                "date": day.isoformat(),
                "windows": [
                    {
                        "window_id": w.window_id,
                        "start": w.start.astimezone(rt.engine.ctx.tz).isoformat() if w.start else None,
                        "end": w.end.astimezone(rt.engine.ctx.tz).isoformat() if w.end else None,
                        "skipped": w.skipped,
                    }
                    for w in plan_day_windows(group, day, rt.engine.ctx)
                ],
                "commands": rt.plan_for(group, day),
            }
        )
    return {
        "days": days,
        "issues": [{"path": i.path, "code": i.code, "severity": i.severity} for i in problems],
    }


# -------------------------------------------------------------------------- Gruppen


@command(
    "group/create",
    {
        vol.Required("name"): _NAME,
        vol.Required("occasion"): _OCCASION,
        vol.Optional("template"): _ID,
        vol.Optional("config"): dict,
        vol.Optional("members"): [
            {
                vol.Required("entity_id"): _ID,
                vol.Optional("decor_name", default=""): _DECOR_NAME,
                vol.Optional("subgroup_id", default=None): vol.Any(None, str),
                vol.Optional("order", default=0): int,
            }
        ],
    },
)
def ws_group_create(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    gid = admin.create_group(
        rt,
        name=msg["name"],
        occasion=msg["occasion"],
        template=msg.get("template"),
        config=msg.get("config"),
        members=msg.get("members"),
        user_id=_user(connection),
    )
    return {"group_id": gid, "revision": rt.revision}


@command("group/update", {vol.Required("group"): dict, vol.Required("revision"): int})
def ws_group_update(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    revision = admin.update_group(rt, msg["group"], revision=msg["revision"], user_id=_user(connection))
    return {"group_revision": revision, "revision": rt.revision}


@command("group/delete", {vol.Required("group_id"): _ID, vol.Optional("turn_off", default=False): bool})
def ws_group_delete(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    results = rt.delete_group(msg["group_id"], turn_off=msg["turn_off"])
    rt.commit_config("group_delete", _user(connection), msg["group_id"])
    return {"results": [{"entity_id": r.entity_id, "result": r.result} for r in results], "revision": rt.revision}


@command("group/duplicate", {vol.Required("group_id"): _ID, vol.Optional("name"): _NAME})
def ws_group_duplicate(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"group_id": admin.duplicate_group(rt, msg["group_id"], msg.get("name"), _user(connection))}


@command(
    "group/archive",
    {
        vol.Required("group_id"): _ID,
        vol.Optional("with_devices", default=True): bool,
        vol.Optional("turn_off", default=False): bool,
    },
)
def ws_group_archive(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    results = rt.archive_group(msg["group_id"], with_devices=msg["with_devices"], turn_off=msg["turn_off"])
    rt.commit_config("group_archive", _user(connection), msg["group_id"])
    return {"results": [{"entity_id": r.entity_id, "result": r.result} for r in results], "revision": rt.revision}


@command(
    "group/restore",
    {
        vol.Required("group_id"): _ID,
        vol.Optional("dry_run", default=False): bool,
        vol.Optional("automation_on", default=True): bool,
        vol.Optional("move", default=[]): [_ID],
        vol.Optional("drop", default=[]): [_ID],
    },
)
def ws_group_restore(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Wiederherstellen (4.11). ``dry_run``: nur die Vorprüfung (Konflikte, fehlende Geräte, Vorschau)."""
    report = admin.restore_check(rt, msg["group_id"])
    if msg["dry_run"]:
        return report
    rt.restore_group(msg["group_id"], automation_on=msg["automation_on"], move=msg["move"], drop=msg["drop"])
    rt.commit_config("group_restore", _user(connection), msg["group_id"])
    return {**report, "restored": True, "revision": rt.revision}


@command("group/text", {vol.Required("group_id"): _ID})
def ws_group_text(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"text": admin.group_text(rt, msg["group_id"])}


@command(
    "group/save_template",
    {vol.Required("group_id"): _ID, vol.Required("name"): _NAME},
)
def ws_group_save_template(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"template_id": admin.save_template(rt, msg["group_id"], msg["name"], _user(connection))}


@command("template/list")
def ws_template_list(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"templates": admin.all_templates(rt)}


@command("template/delete", {vol.Required("template_id"): _ID})
def ws_template_delete(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    admin.delete_template(rt, msg["template_id"])
    return None


# -------------------------------------------------------------------------- Geräte


@command(
    "member/add",
    {
        vol.Required("group_id"): _ID,
        vol.Required("entity_id"): _ID,
        vol.Optional("subgroup_id"): vol.Any(None, str),
        vol.Optional("decor_name", default=""): _DECOR_NAME,
        vol.Optional("move", default=False): bool,
    },
)
def ws_member_add(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Gerät hinzufügen; steckt es in einer anderen aktiven Gruppe: ``move: true`` = „hierher verschieben“."""
    member_id = admin.member_add(
        rt,
        msg["group_id"],
        msg["entity_id"],
        subgroup_id=msg.get("subgroup_id"),
        decor_name=msg["decor_name"],
        move=msg["move"],
        user_id=_user(connection),
    )
    return {"member_id": member_id, "revision": rt.revision}


@command(
    "member/remove",
    {vol.Required("group_id"): _ID, vol.Required("member_id"): _ID, vol.Optional("turn_off", default=False): bool},
)
def ws_member_remove(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    results = rt.remove_member(msg["group_id"], msg["member_id"], turn_off=msg["turn_off"])
    rt.commit_config("member_remove", _user(connection), msg["group_id"])
    return {"results": [{"entity_id": r.entity_id, "result": r.result} for r in results], "revision": rt.revision}


@command(
    "member/move",
    {
        vol.Required("group_id"): _ID,
        vol.Required("member_id"): _ID,
        vol.Required("target_group_id"): _ID,
        vol.Optional("subgroup_id"): vol.Any(None, str),
    },
)
def ws_member_move(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    new_id = admin.member_move(
        rt, msg["group_id"], msg["member_id"], msg["target_group_id"], msg.get("subgroup_id"), _user(connection)
    )
    return {"member_id": new_id, "revision": rt.revision}


@command(
    "member/replace",
    {vol.Required("group_id"): _ID, vol.Required("member_id"): _ID, vol.Required("entity_id"): _ID},
)
def ws_member_replace(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    rt.replace_member(msg["group_id"], msg["member_id"], msg["entity_id"])
    rt.commit_config("member_replace", _user(connection), msg["group_id"])
    return {"revision": rt.revision}


@command(
    "member/set",
    {
        vol.Required("group_id"): _ID,
        vol.Required("member_id"): _ID,
        vol.Optional("decor_name"): _DECOR_NAME,
        vol.Optional("subgroup_id"): vol.Any(None, str),
        vol.Optional("order"): int,
    },
)
def ws_member_set(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Deko-Name, Untergruppe (``null`` = Hauptteil) oder Position eines Geräts ändern."""
    admin.member_set(
        rt,
        msg["group_id"],
        msg["member_id"],
        decor_name=msg.get("decor_name"),
        subgroup_id=msg.get("subgroup_id", False),
        order=msg.get("order"),
        user_id=_user(connection),
    )
    return {"revision": rt.revision}


@command("member/reorder", {vol.Required("group_id"): _ID, vol.Required("member_ids"): [str]})
def ws_member_reorder(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    admin.member_reorder(rt, msg["group_id"], msg["member_ids"], _user(connection))
    return {"revision": rt.revision}


@command(
    "names/reset",
    {
        vol.Optional("group_id"): _ID,
        vol.Optional("subgroup_id"): _ID,
        vol.Optional("only_main", default=False): bool,
        vol.Optional("member_id"): _ID,
        vol.Optional("include_archived", default=False): bool,
        vol.Optional("dry_run", default=False): bool,
    },
)
def ws_names_reset(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Deko-Namen löschen (4.12): ganze Gruppe, Hauptteil, Untergruppe, Gerät oder alle (ohne ``group_id``)."""
    kwargs = {
        "subgroup_id": msg.get("subgroup_id"),
        "only_main": msg["only_main"],
        "member_id": msg.get("member_id"),
        "include_archived": msg["include_archived"],
    }
    if msg["dry_run"]:
        hits = admin.names_scope(rt, msg.get("group_id"), **kwargs)
        return {
            "names": [
                {"group_id": g, "member_id": m.id, "entity_id": m.entity_id, "decor_name": m.decor_name}
                for g, m in hits
            ]
        }
    return {
        "names": admin.names_reset(rt, msg.get("group_id"), user_id=_user(connection), **kwargs),
        "revision": rt.revision,
    }


# ---------------------------------------------------------------------------- Saison


def _season_ids(rt: DecorRuntime, msg: dict[str, Any], *, ending: bool) -> list[str]:
    candidates = admin.season_candidates(rt, msg["occasion"], ending=ending)
    allowed = {c["group_id"] for c in candidates}
    if "group_ids" not in msg:
        return sorted(allowed)
    unknown = [g for g in msg["group_ids"] if g not in allowed]
    if unknown:
        raise DecorError("unknown_group")
    return list(msg["group_ids"])


_SEASON = {
    vol.Required("occasion"): _OCCASION,
    vol.Optional("group_ids"): [str],
    vol.Optional("dry_run", default=False): bool,
}


@command("season/end", {**_SEASON, vol.Optional("turn_off", default=False): bool})
def ws_season_end(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Saison beenden (4.10): Automatik dauerhaft aus, Deko-Namen löschen. ``dry_run`` listet die Kandidaten."""
    if msg["dry_run"]:
        return {"groups": admin.season_candidates(rt, msg["occasion"], ending=True)}
    ids = _season_ids(rt, msg, ending=True)
    admin.season_end(rt, ids, turn_off=msg["turn_off"], user_id=_user(connection))
    return {"group_ids": ids, "revision": rt.revision}


@command("season/start", _SEASON)
def ws_season_start(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    if msg["dry_run"]:
        return {"groups": admin.season_candidates(rt, msg["occasion"], ending=False)}
    ids = _season_ids(rt, msg, ending=False)
    admin.season_start(rt, ids, user_id=_user(connection))
    return {"group_ids": ids, "revision": rt.revision}


# -------------------------------------------------------------------------- Befehle

_SCOPE = {
    vol.Required("group_id"): _ID,
    vol.Optional("subgroup_id"): _ID,
    vol.Optional("member_ids"): [str],
}


@command("command/switch", {**_SCOPE, vol.Required("state"): bool})
def ws_command_switch(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Schalten (4.7): wirkt immer; bei gesteuerter Gruppe als Handbetrieb des Benutzers."""
    rt.command_switch(
        msg["group_id"],
        msg["state"],
        members=msg.get("member_ids"),
        subgroup_id=msg.get("subgroup_id"),
        user_id=_user(connection),
    )
    return None


@command(
    "command/temporary",
    {
        **_SCOPE,
        vol.Required("state"): bool,
        vol.Optional("duration_s"): vol.All(int, vol.Range(min=1, max=60 * 60 * 24 * 14)),
        vol.Optional("until"): vol.All(str, _when),
    },
)
def ws_command_temporary(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Vorübergehend an/aus: ``duration_s`` **oder** ``until`` (absolute Zeit)."""
    duration = timedelta(seconds=msg["duration_s"]) if "duration_s" in msg else None
    rt.command_temporarily(
        msg["group_id"],
        msg["state"],
        duration=duration,
        until=msg.get("until"),
        members=msg.get("member_ids"),
        subgroup_id=msg.get("subgroup_id"),
        user_id=_user(connection),
    )
    return None


@command(
    "command/pause",
    {
        vol.Required("group_id"): _ID,
        vol.Optional("duration_s"): vol.All(int, vol.Range(min=1, max=60 * 60 * 24 * 366)),
        vol.Optional("until"): vol.All(str, _when),
        vol.Optional("until_dawn", default=False): bool,
    },
)
def ws_command_pause(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Pause mit Ablauf (4.9): ``duration_s``, ``until`` oder ``until_dawn``. Dauerhaft: ``command/automation``."""
    if msg["group_id"] not in rt.engine.groups:
        raise DecorError("unknown_group")
    given = sum(k in msg for k in ("duration_s", "until")) + int(msg["until_dawn"])
    if given != 1:
        raise DecorError("duration_or_until")
    end: datetime | None
    if msg["until_dawn"]:
        end = rt.pause_until_dawn(msg["group_id"])
    else:
        rt.pause(
            msg["group_id"],
            duration=timedelta(seconds=msg["duration_s"]) if "duration_s" in msg else None,
            until=msg.get("until"),
        )
        end = rt.engine.groups[msg["group_id"]].paused_until
    return {"paused_until": end.isoformat() if end else None}


@command("command/clear_override", _SCOPE)
def ws_command_clear_override(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Handbetrieb und vorübergehende Befehle beenden („zurück zur Automatik“)."""
    rt.command_clear_override(msg["group_id"], members=msg.get("member_ids"), subgroup_id=msg.get("subgroup_id"))
    return None


@command(
    "command/automation",
    {vol.Required("group_id"): _ID, vol.Required("enabled"): bool, vol.Optional("subgroup_id"): _ID},
)
def ws_command_automation(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Automatik der Gruppe/Untergruppe an (Abgleich) oder aus (dauerhaft pausiert)."""
    group = rt.engine.groups.get(msg["group_id"])
    if group is None:
        raise DecorError("unknown_group")
    if msg.get("subgroup_id") is not None and group.subgroup(msg["subgroup_id"]) is None:
        raise DecorError("unknown_subgroup")
    rt.automation_switch(msg["group_id"], msg["enabled"], msg.get("subgroup_id"))
    return None


@command("command/master", {vol.Required("enabled"): bool})
def ws_command_master(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    rt.master_switch(msg["enabled"])
    return None


# ------------------------------------------------------------------------ Einstellungen

_SETTINGS = {
    vol.Optional("dawn_rule"): bool,
    vol.Optional("history_days"): vol.All(int, vol.Range(min=1, max=90)),
    vol.Optional("echo_s"): vol.All(int, vol.Range(min=5, max=300)),
    vol.Optional("settle_s"): vol.All(int, vol.Range(min=0, max=600)),
}


@command("settings/get")
def ws_settings_get(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    return {"settings": admin.config_settings(rt), "revision": rt.revision}


@command("settings/set", _SETTINGS)
def ws_settings_set(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    values = {k: v for k, v in msg.items() if k in _SETTINGS_KEYS}
    rt.apply_settings(values)
    rt.commit_config("settings", _user(connection))
    return {"settings": admin.config_settings(rt), "revision": rt.revision}


_SETTINGS_KEYS = frozenset(str(k) for k in _SETTINGS)


@command("settings/tour", {vol.Optional("seen"): bool})
def ws_settings_tour(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Rundgang-Status des **aufrufenden** Benutzers (nicht Teil der Konfiguration)."""
    user = _user(connection) or ""
    if "seen" in msg:
        if msg["seen"]:
            rt.tour_seen[user] = dt_util.utcnow().isoformat()
        else:
            rt.tour_seen.pop(user, None)
        rt._persist(now=True)
    return {"seen": user in rt.tour_seen}


@command("repairs/list")
def ws_repairs_list(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Reparaturhinweise der Integration (fehlende Geräte) mit den Angaben für ``repairs/resolve``."""
    registry = ir.async_get(hass)
    items = []
    for (domain, issue_id), issue in registry.issues.items():
        if domain != DOMAIN:
            continue
        data = issue.data or {}
        items.append(
            {
                "issue_id": issue_id,
                "kind": issue.translation_key,
                "severity": str(getattr(issue.severity, "value", issue.severity)),
                "fixable": issue.is_fixable,
                "group_id": data.get("group_id"),
                "member_id": data.get("member_id"),
                "placeholders": issue.translation_placeholders or {},
            }
        )
    return {"issues": sorted(items, key=lambda i: i["issue_id"])}


@command(
    "repairs/resolve",
    {
        vol.Required("group_id"): _ID,
        vol.Required("member_id"): _ID,
        vol.Required("action"): vol.In(["remove", "replace"]),
        vol.Optional("entity_id"): _ID,
    },
)
def ws_repairs_resolve(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Fehlendes Gerät: aus der Gruppe entfernen oder durch ein anderes ersetzen (wie der Reparatur-Dialog)."""
    group = rt.engine.groups.get(msg["group_id"])
    if group is None or group.member(msg["member_id"]) is None:
        raise DecorError("unknown_member")
    if msg["action"] == "replace":
        if "entity_id" not in msg:
            raise DecorError("entity_required")
        rt.replace_member(msg["group_id"], msg["member_id"], msg["entity_id"])
    else:
        rt.remove_member(msg["group_id"], msg["member_id"])
    rt.commit_config(f"member_{msg['action']}", _user(connection), msg["group_id"])
    ir.async_delete_issue(hass, DOMAIN, f"{ISSUE_ENTITY_MISSING}_{msg['group_id']}_{msg['member_id']}")
    return {"revision": rt.revision}


# ------------------------------------------------------------------------ Konfiguration


@command("config/get")
def ws_config_get(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Konfigurationsdokument (Einstellungen + aktive Gruppen; ``archived`` nur lesen) mit Revision."""
    return rt.config_document()


@command(
    "config/validate",
    {
        vol.Required("config"): dict,
        vol.Optional("revision"): int,
        vol.Optional("delete_missing", default=False): bool,
    },
)
def ws_config_validate(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Trockenlauf: Fehler mit Pfad, Diff, Schaltzeiten heute/morgen, sofort betroffene Geräte. Ändert nichts."""
    report, _, _ = admin.validate_config(
        rt, msg["config"], revision=msg.get("revision"), delete_missing=msg["delete_missing"]
    )
    return report


@command(
    "config/apply",
    {
        vol.Required("config"): dict,
        vol.Required("revision"): int,
        vol.Optional("delete_missing", default=False): bool,
        vol.Optional("turn_off", default=False): bool,
    },
)
def ws_config_apply(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Atomar übernehmen – nur mit passender Revision; die Historie hält den vorherigen Stand."""
    return admin.apply_config(
        rt,
        msg["config"],
        revision=msg["revision"],
        user_id=_user(connection),
        delete_missing=msg["delete_missing"],
        turn_off=msg["turn_off"],
    )


@command("config/history", {vol.Optional("include_config", default=False): bool})
def ws_config_history(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """Letzte 20 Konfigurationsstände (neueste zuerst) mit Urheber; Laufzeitzustand ist nie enthalten."""
    return {"revision": rt.revision, "entries": admin.history_overview(rt, include_config=msg["include_config"])}


@command(
    "config/restore",
    {
        vol.Required("history_id"): int,
        vol.Optional("revision"): int,
        vol.Optional("dry_run", default=False): bool,
        vol.Optional("turn_off", default=False): bool,
    },
)
def ws_config_restore(hass: HomeAssistant, rt: DecorRuntime, connection: Any, msg: dict[str, Any]) -> Any:
    """„Änderungen rückgängig“: Stand aus der Historie als neue Übernahme (gleiche Prüfung, Sperre, Vorschau)."""
    if not msg["dry_run"] and "revision" not in msg:
        raise DecorError("revision_required")
    return admin.restore_config(
        rt,
        msg["history_id"],
        revision=msg.get("revision"),
        user_id=_user(connection),
        dry_run=msg["dry_run"],
        turn_off=msg["turn_off"],
    )


__all__ = ["COMMANDS", "COMMAND_TYPES", "async_register_commands"]
