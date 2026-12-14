"""Hilfen für die WebSocket-Tests: Aufruf, Erfolg/Fehler prüfen, lokale Zeitpunkte."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Berlin")

type Call = Callable[..., Awaitable[dict[str, Any]]]


def at(h: int, m: int = 0, s: int = 0, day: int = 11) -> datetime:
    return datetime(2026, 12, day, h, m, s, tzinfo=TZ)


async def ok(call: Call, type_: str, **kwargs: Any) -> Any:
    msg = await call(type_, **kwargs)
    assert msg["success"], msg
    return msg["result"]


async def fail(call: Call, type_: str, **kwargs: Any) -> str:
    msg = await call(type_, **kwargs)
    assert not msg["success"], msg
    return str(msg["error"]["code"])
