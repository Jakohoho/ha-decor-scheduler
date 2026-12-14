"""Konstanten der Integration Decor Scheduler."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "decor_scheduler"
NAME: Final = "Decor Scheduler"
VERSION: Final = "1.0.0"

CONFIG_STORE_KEY: Final = "decor_scheduler.config"
EVENTS_STORE_KEY: Final = "decor_scheduler.events"
STORE_VERSION: Final = 1
STORE_MINOR_VERSION: Final = 1

CONFIG_SAVE_DELAY: Final = 1  # s, Laufzeitzustand (Spezifikation 5)
EVENTS_SAVE_DELAY: Final = 300  # s, Verlauf (5.5)
SAFETY_TICK_SECONDS: Final = 300  # nur gegen verpasste Punkte (4.14)
COMMAND_TIMEOUT: Final = 10  # s
MAX_PARALLEL_COMMANDS: Final = 4

HISTORY_DAYS: Final = 14
HISTORY_PER_DEVICE: Final = 300
HISTORY_TOTAL: Final = 20000

SIGNAL_UPDATE: Final = f"{DOMAIN}_update"
SIGNAL_GROUPS_CHANGED: Final = f"{DOMAIN}_groups_changed"

EVENT_SWITCH: Final = "decor_scheduler_switch"
EVENT_OVERRIDE: Final = "decor_scheduler_override"
EVENT_CATCHUP: Final = "decor_scheduler_catchup"

CENTRAL_DEVICE: Final = "central"
ATTR_GROUP_ID: Final = "group_id"

SERVICE_SWITCH_TEMPORARILY: Final = "switch_temporarily"
SERVICE_PAUSE: Final = "pause"
SERVICE_CLEAR_OVERRIDE: Final = "clear_override"
SERVICE_GET_PLAN: Final = "get_plan"

ISSUE_ENTITY_MISSING: Final = "entity_missing"
ISSUE_MEMBER_CONFLICT: Final = "member_conflict"
ISSUE_ENTITY_REPLACED: Final = "entity_replaced"
