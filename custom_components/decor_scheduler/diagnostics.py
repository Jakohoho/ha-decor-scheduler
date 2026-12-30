"""Diagnose: Store-Auszug, Engine-Status, Pläne heute/morgen, Handbetrieb, Wartende, Verlauf; geschwärzt."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntry
from homeassistant.util import dt as dt_util

from . import DecorConfigEntry
from .const import DOMAIN
from .runtime import DecorRuntime

TO_REDACT = {"salt", "user_id", "user", "person", "source_user"}
_PRIVATE_PREFIXES = ("person.", "device_tracker.")


def _scrub(value: Any, secrets: set[str]) -> Any:
    """Geheimnisse (Salt, Benutzer-IDs, Personen/Tracker) auch innerhalb von Texten schwärzen."""
    if isinstance(value, dict):
        return {k: _scrub(v, secrets) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [_scrub(v, secrets) for v in value]
    if isinstance(value, str):
        for secret in sorted(secrets, key=len, reverse=True):
            value = value.replace(secret, "**REDACTED**")
        return value
    return value


def _secrets(runtime: DecorRuntime) -> set[str]:
    secrets = {runtime.salt}
    secrets.update(o.user_id for o in runtime.engine.overrides.values() if o.user_id)
    secrets.update(t.temp.user_id for t in runtime.engine.temps.values() if t.temp.user_id)
    # Urheber aller Konfigurationsstände (stehen auch im Verlauf als „config:<aktion>:<user_id>“)
    secrets.update(h["user_id"] for h in runtime.config_history if h.get("user_id"))
    secrets.update(e[4].rsplit(":", 1)[-1] for e in runtime.history.entries if e[3] == "config" and ":" in e[4])
    # Handschaltungen: „user:<user_id>“ (external_ignored) und „user:<user_id>:on:…“ (manual_detected). Die Einträge
    # überleben den Handbetrieb, die ID steht dann nur noch hier.
    secrets.update(e[4].split(":")[1] for e in runtime.history.entries if e[4].startswith("user:"))
    for group in [*runtime.engine.groups.values(), *runtime.engine.archived.values()]:
        configs = [group.presence, *(s.presence for s in group.subgroups if s.presence is not None)]
        secrets.update(s.entity_id for c in configs for s in c.sources if s.entity_id.startswith(_PRIVATE_PREFIXES))
    return {s for s in secrets if s}


def _group_info(runtime: DecorRuntime, group_id: str) -> dict[str, Any]:
    now = dt_util.utcnow()
    today = dt_util.now().date()
    group = runtime.engine.groups[group_id]
    return {
        "status": runtime.group_status(group_id).value,
        "decisions": {
            m.id: {
                "target": d.target,
                "stage": d.stage,
                "code": d.code,
                "notes": list(d.notes),
            }
            for m in group.members
            for d in [runtime.engine.decision(group_id, m.id, now)]
        },
        "plan_today": runtime.plan(group_id, today),
        "plan_tomorrow": runtime.plan(group_id, today + timedelta(days=1)),
    }


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: DecorConfigEntry) -> dict[str, Any]:
    runtime = entry.runtime_data
    data = runtime.collect()
    # Konfigurationsstände enthalten Personen/Tracker der Anwesenheitsquellen: nur Metadaten ausgeben
    data["config_history"] = [{k: v for k, v in e.items() if k != "config"} for e in data["config_history"]]
    data["tour_seen"] = {"users": len(data["tour_seen"])}
    data["templates"] = {"count": len(data["templates"])}
    data.pop("last_stop", None)  # Personen/Tracker als Schlüssel
    return async_redact_data(
        _scrub(
            {
                "store": data,
                "groups": {gid: _group_info(runtime, gid) for gid in runtime.engine.groups},
                "pending": {
                    e: {"target": p.cmd.target, "confirmed": p.confirmed, "attempt": p.cmd.attempt}
                    for e, p in runtime.engine.pending.items()
                },
                "failed": sorted(runtime.engine.failed),
                "problems": runtime.problems(),
                "history": runtime.history.entries[-200:],
            },
            _secrets(runtime),
        ),
        TO_REDACT,
    )


async def async_get_device_diagnostics(
    hass: HomeAssistant, entry: DecorConfigEntry, device: DeviceEntry
) -> dict[str, Any]:
    runtime = entry.runtime_data
    group_id = next(
        (i[1].removeprefix("group_") for i in device.identifiers if i[0] == DOMAIN and i[1].startswith("group_")), None
    )
    if group_id is None or group_id not in runtime.engine.groups:
        return {}
    from .serialize import group_to_json

    group = runtime.engine.groups[group_id]
    return async_redact_data(
        _scrub(
            {
                "group": group_to_json(group, runtime.meta[group_id], archived=False),
                **_group_info(runtime, group_id),
            },
            _secrets(runtime),
        ),
        TO_REDACT,
    )
