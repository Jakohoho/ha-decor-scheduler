"""Fixtures für die HA-Tests (pytest-homeassistant): Testgeräte, Store-Daten, Setup."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant, ServiceCall, State
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY, DOMAIN, EVENTS_STORE_KEY
from custom_components.decor_scheduler.model import Group
from custom_components.decor_scheduler.serialize import GroupMeta, group_to_json
from custom_components.decor_scheduler.store import new_config_data

TZ_NAME = "Europe/Berlin"


@pytest.fixture(autouse=True)
def _custom(enable_custom_integrations: None) -> None:
    """Custom Integration aus dem Repo erlauben."""


@pytest.fixture(autouse=True)
async def _location(hass: HomeAssistant) -> None:
    await hass.config.async_set_time_zone(TZ_NAME)
    await hass.config.async_update(latitude=50.9, longitude=14.7, elevation=300)


@dataclass
class Bench:
    """Testgeräte: ``light.turn_on/off`` verhalten sich wie eine Steckdose (einstellbar)."""

    hass: HomeAssistant
    calls: list[tuple[str, str, Context]] = field(default_factory=list)
    fail: set[str] = field(default_factory=set)
    delay: int = 0
    inflight: int = 0
    max_inflight: int = 0
    ignore: set[str] = field(default_factory=set)
    sleeps: list[float] = field(default_factory=list)

    def add(self, *entity_ids: str, state: str = "off") -> None:
        for e in entity_ids:
            self.hass.states.async_set(e, state)

    async def _handle(self, call: ServiceCall) -> None:
        from homeassistant.exceptions import HomeAssistantError

        for e in call.data["entity_id"] if isinstance(call.data["entity_id"], list) else [call.data["entity_id"]]:
            self.calls.append((e, call.service, call.context))
            self.inflight += 1
            self.max_inflight = max(self.max_inflight, self.inflight)
            try:
                for _ in range(self.delay):  # Schleifen statt Zeit: die Uhr ist eingefroren
                    await asyncio.sleep(0)
                if e in self.fail:
                    raise HomeAssistantError("device failed")
                if e not in self.ignore:
                    self.hass.states.async_set(e, "on" if call.service == "turn_on" else "off", context=call.context)
            finally:
                self.inflight -= 1

    def register(self) -> None:
        for domain in ("light",):  # „switch“ gehört der Komponente (unsere Entitäten)
            for svc in ("turn_on", "turn_off"):
                self.hass.services.async_register(domain, svc, self._handle)

    def state(self, entity_id: str) -> str:
        s: State | None = self.hass.states.get(entity_id)
        return s.state if s else "none"

    def hand(self, entity_id: str, state: str, *, user_id: str | None = "user1") -> None:
        self.hass.states.async_set(entity_id, state, context=Context(user_id=user_id))

    def sent(self, entity_id: str) -> list[str]:
        return [svc for e, svc, _ in self.calls if e == entity_id]


@pytest.fixture
def bench(hass: HomeAssistant) -> Bench:
    b = Bench(hass)
    b.register()
    hass.data["decor_bench"] = b
    return b


@pytest.fixture(autouse=True)
def _no_real_sleep(monkeypatch: pytest.MonkeyPatch) -> None:
    """Funk-Staffel (150–300 ms) nicht real abwarten; die Verzögerungen werden aufgezeichnet."""
    from custom_components.decor_scheduler.runtime import DecorRuntime

    original = DecorRuntime.__init__
    recorded: list[float] = []

    def init(self: DecorRuntime, *args: Any, **kwargs: Any) -> None:
        original(self, *args, **kwargs)

        async def fake_sleep(seconds: float) -> None:
            recorded.append(seconds)
            await asyncio.sleep(0)

        self.sleep = fake_sleep
        self.recorded_sleeps = recorded  # type: ignore[attr-defined]

    monkeypatch.setattr(DecorRuntime, "__init__", init)


def config_data(*groups: Group, **extra: Any) -> dict[str, Any]:
    data = new_config_data()
    data["salt"] = "salz"
    data["groups"] = [group_to_json(g, GroupMeta(), archived=False) for g in groups]
    data.update(extra)
    return data


@pytest.fixture
def store(hass_storage: dict[str, Any]) -> Callable[..., None]:
    def put(*groups: Group, **extra: Any) -> None:
        hass_storage[CONFIG_STORE_KEY] = {
            "version": 1,
            "minor_version": 1,
            "key": CONFIG_STORE_KEY,
            "data": config_data(*groups, **extra),
        }

    return put


@pytest.fixture
def entry() -> MockConfigEntry:
    return MockConfigEntry(domain=DOMAIN, data={"initialized": True}, title="Decor Scheduler", unique_id=None)


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    if bench := hass.data.get("decor_bench"):
        bench.register()  # die switch-Komponente hat beim Setup eigene turn_on/off-Dienste registriert
    return entry.runtime_data


async def settle(hass: HomeAssistant, freezer: Any, now: datetime, *, seconds: float = 0) -> None:
    """Uhr auf ``now`` stellen, Timer auslösen, Hintergrundaufgaben abwarten."""
    freezer.move_to(now)
    async_fire_time_changed(hass, now)
    await hass.async_block_till_done(wait_background_tasks=True)


def entity_id_of(hass: HomeAssistant, platform: str, unique_id: str) -> str:
    found = er.async_get(hass).async_get_entity_id(platform, DOMAIN, unique_id)
    assert found, (platform, unique_id)
    return found


__all__ = ["EVENTS_STORE_KEY", "Awaitable", "Bench", "setup", "settle"]


@pytest.fixture
async def call(rt: Any, hass: HomeAssistant, hass_ws_client: Any) -> Any:
    """WebSocket-Aufruf als Admin (``rt`` zuerst: der Token muss vor dem Einfrieren der Uhr gültig sein)."""
    from custom_components.decor_scheduler.const import DOMAIN

    client = await hass_ws_client(hass)
    counter = 0

    async def send(type_: str, **kwargs: Any) -> dict[str, Any]:
        nonlocal counter
        counter += 1
        await client.send_json({"id": counter, "type": f"{DOMAIN}/{type_}", **kwargs})
        return await client.receive_json()  # type: ignore[no-any-return]

    send.client = client  # type: ignore[attr-defined]
    return send
