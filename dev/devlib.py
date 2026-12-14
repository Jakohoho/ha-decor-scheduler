"""Hilfen für die Wegwerf-HA: Onboarding, Token, WebSocket-Client. Nur für ha-dev auf diesem Host."""

from __future__ import annotations

import asyncio
import json
import os
import secrets
import stat
from pathlib import Path
from typing import Any

import aiohttp

BASE = os.environ.get("HA_DEV_URL", "http://127.0.0.1:8123")
CLIENT_ID = f"{BASE}/"
# Zugangsdaten der Wegwerf-Instanz liegen außerhalb von Repo und Workspace (Workspace-Regel)
CRED = Path.home() / ".openclaw/credentials/ha-dev.json"


class WsError(RuntimeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.code = code


def load_cred() -> dict[str, Any]:
    return json.loads(CRED.read_text())


def save_cred(data: dict[str, Any]) -> None:
    CRED.parent.mkdir(parents=True, exist_ok=True)
    CRED.write_text(json.dumps(data, indent=2))
    CRED.chmod(stat.S_IRUSR | stat.S_IWUSR)


async def onboard(session: aiohttp.ClientSession) -> dict[str, Any]:
    """Frische Instanz einrichten (Benutzer, Ort, Analytics aus). Gibt Zugangsdaten zurück."""
    async with session.get(f"{BASE}/api/onboarding") as r:
        steps = {s["step"]: s["done"] for s in await r.json()}
    if steps.get("user"):
        return load_cred()
    password = secrets.token_urlsafe(18)
    async with session.post(
        f"{BASE}/api/onboarding/users",
        json={"client_id": CLIENT_ID, "name": "Test", "username": "test", "password": password, "language": "de"},
    ) as r:
        r.raise_for_status()
        code = (await r.json())["auth_code"]
    async with session.post(
        f"{BASE}/auth/token", data={"grant_type": "authorization_code", "code": code, "client_id": CLIENT_ID}
    ) as r:
        r.raise_for_status()
        tok = await r.json()
    hdr = {"Authorization": f"Bearer {tok['access_token']}"}
    for step, body in (
        ("core_config", {}),
        ("analytics", {}),
        ("integration", {"client_id": CLIENT_ID, "redirect_uri": f"{BASE}/?auth_callback=1"}),
    ):
        async with session.post(f"{BASE}/api/onboarding/{step}", json=body, headers=hdr) as r:
            if r.status not in (200, 403):  # 403 = Schritt schon erledigt
                raise RuntimeError(f"onboarding {step}: {r.status} {await r.text()}")
    ws = await Ws.connect(session, tok["access_token"])
    llat = await ws.call("auth/long_lived_access_token", client_name="fritz-dev", lifespan=365)
    await ws.close()
    cred = {"url": BASE, "username": "test", "password": password, "token": llat}
    save_cred(cred)
    return cred


class Ws:
    """Minimaler HA-WebSocket-Client mit Ereignis-Warteschlangen."""

    def __init__(self, ws: aiohttp.ClientWebSocketResponse) -> None:
        self.ws = ws
        self._id = 0
        self._pending: dict[int, asyncio.Future[Any]] = {}
        self.events: dict[int, asyncio.Queue[Any]] = {}
        self._reader = asyncio.create_task(self._read())

    @classmethod
    async def connect(cls, session: aiohttp.ClientSession, token: str) -> Ws:
        ws = await session.ws_connect(f"{BASE.replace('http', 'ws', 1)}/api/websocket", max_msg_size=0)
        assert (await ws.receive_json())["type"] == "auth_required"
        await ws.send_json({"type": "auth", "access_token": token})
        msg = await ws.receive_json()
        if msg["type"] != "auth_ok":
            raise RuntimeError(f"auth failed: {msg}")
        return cls(ws)

    async def _read(self) -> None:
        async for raw in self.ws:
            if raw.type != aiohttp.WSMsgType.TEXT:
                continue
            data = json.loads(raw.data)
            for msg in data if isinstance(data, list) else [data]:
                if msg.get("type") == "result" and msg["id"] in self._pending:
                    self._pending.pop(msg["id"]).set_result(msg)
                elif msg.get("type") == "event" and msg["id"] in self.events:
                    self.events[msg["id"]].put_nowait(msg["event"])

    async def call(self, type_: str, /, **payload: Any) -> Any:
        self._id += 1
        mid = self._id
        fut: asyncio.Future[Any] = asyncio.get_running_loop().create_future()
        self._pending[mid] = fut
        await self.ws.send_json({"id": mid, "type": type_, **payload})
        msg = await asyncio.wait_for(fut, 30)
        if not msg["success"]:
            raise WsError(msg["error"]["code"], msg["error"].get("message", ""))
        return msg["result"]

    async def ds(self, cmd: str, /, **payload: Any) -> Any:
        return await self.call(f"decor_scheduler/{cmd}", **payload)

    async def subscribe(self, type_: str, /, **payload: Any) -> asyncio.Queue[Any]:
        self._id += 1
        mid = self._id
        q: asyncio.Queue[Any] = asyncio.Queue()
        self.events[mid] = q
        fut: asyncio.Future[Any] = asyncio.get_running_loop().create_future()
        self._pending[mid] = fut
        await self.ws.send_json({"id": mid, "type": type_, **payload})
        msg = await asyncio.wait_for(fut, 30)
        if not msg["success"]:
            raise WsError(msg["error"]["code"], msg["error"].get("message", ""))
        return q

    async def service(self, domain: str, service: str, /, **data: Any) -> Any:
        return await self.call("call_service", domain=domain, service=service, service_data=data)

    async def states(self) -> dict[str, dict[str, Any]]:
        return {s["entity_id"]: s for s in await self.call("get_states")}

    async def close(self) -> None:
        await self.ws.close()
        self._reader.cancel()


async def ensure_entry(session: aiohttp.ClientSession, token: str) -> None:
    """Decor Scheduler per Config Flow einrichten (einmalig)."""
    hdr = {"Authorization": f"Bearer {token}"}
    async with session.get(f"{BASE}/api/config/config_entries/entry", headers=hdr) as r:
        if any(e["domain"] == "decor_scheduler" for e in await r.json()):
            return
    async with session.post(
        f"{BASE}/api/config/config_entries/flow", json={"handler": "decor_scheduler"}, headers=hdr
    ) as r:
        flow = await r.json()
    if flow.get("type") == "form":
        async with session.post(f"{BASE}/api/config/config_entries/flow/{flow['flow_id']}", json={}, headers=hdr) as r:
            flow = await r.json()
    if flow.get("type") != "create_entry":
        raise RuntimeError(f"config flow: {flow}")
