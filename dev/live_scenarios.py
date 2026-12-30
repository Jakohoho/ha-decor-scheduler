"""Live-Szenarien gegen ha-dev (Spezifikation Schritt 5): echte HA, echte Zeit, Testgeräte.

Aufruf: ~/.venvs/ha-dev/bin/python -I dev/live_scenarios.py [--skip-restart]
Bericht: dev/out/live-report.json + Konsolenausgabe. Exit 1 bei einem Fehlschlag.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import subprocess
import sys
import time
from collections.abc import Awaitable, Callable
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import aiohttp

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from devlib import Ws, load_cred  # noqa: E402

TZ = ZoneInfo("Europe/Berlin")
results: list[dict[str, Any]] = []


def log(msg: str) -> None:
    print(f"{datetime.now(TZ):%H:%M:%S} {msg}", flush=True)


def check(name: str, ok: bool, detail: Any = "") -> bool:
    results.append({"name": name, "ok": bool(ok), "detail": detail if not ok else ""})
    log(("  ✔ " if ok else "  ✘ ") + name + ("" if ok else f" – {detail}"))
    return bool(ok)


async def wait_for(pred: Callable[[], Awaitable[bool]], timeout: float, step: float = 1.0) -> bool:
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if await pred():
            return True
        await asyncio.sleep(step)
    return await pred()


def hhmm(dt: datetime) -> str:
    return dt.astimezone(TZ).strftime("%H:%M")


def t(dt: datetime) -> dict[str, Any]:
    return {"type": "time", "time": hhmm(dt), "not_before": None, "not_after": None}


def window(wid: str, start: datetime, end: datetime) -> dict[str, Any]:
    return {
        "id": wid,
        "label": "",
        "start": t(start),
        "end": t(end),
        "end_next_day": end.astimezone(TZ).date() > start.astimezone(TZ).date(),
        "weekdays": None,
    }


def next_minute(offset_min: int) -> datetime:
    now = datetime.now(TZ).replace(second=0, microsecond=0)
    return now + timedelta(minutes=offset_min + 1)


class Ctx:
    def __init__(self, ws: Ws) -> None:
        self.ws = ws
        self.group_ids: dict[str, str] = {}

    async def state_of(self, entity: str) -> str:
        return (await self.ws.states()).get(entity, {}).get("state", "missing")

    async def group(self, name: str) -> dict[str, Any]:
        st = await self.ws.ds("state")
        gid = self.group_ids.get(name) or next(g for g, v in st["groups"].items() if v["name"] == name)
        return st["groups"][gid]  # type: ignore[no-any-return]

    async def member(self, group: str, entity: str) -> dict[str, Any]:
        g = await self.group(group)
        return next(m for m in g["members"] if m["entity_id"] == entity)

    async def hist(self, entity: str, since: float) -> list[dict[str, Any]]:
        res = await self.ws.ds("device/history", entity_id=entity, limit=200)
        out = []
        for e in res["entries"]:
            ts = datetime.fromisoformat(e["time"]).timestamp() if isinstance(e["time"], str) else float(e["time"])
            if ts >= since - 1:
                out.append(e)
        return out

    async def kinds(self, entity: str, since: float) -> list[str]:
        return [e["kind"] for e in await self.hist(entity, since)]

    async def behave(self, entity: str, **kw: Any) -> None:
        await self.ws.service("decor_testdevices", "set_behavior", entity_id=entity, **kw)

    async def reset(self) -> None:
        await self.ws.service("decor_testdevices", "reset")

    async def ensure_group(self, name: str, windows: list[dict[str, Any]], members: list[str], **cfg: Any) -> str:
        st = await self.ws.ds("state")
        for gid, g in st["groups"].items():
            mine = {m["entity_id"] for m in g["members"]}
            if g["name"] == name or (g["name"].startswith("Labor") and mine & set(members)):
                await self.ws.ds("group/delete", group_id=gid, turn_off=False)
        res = await self.ws.ds(
            "group/create",
            name=name,
            occasion="weihnachten",
            config={"windows": windows, **cfg},
            members=[{"entity_id": e, "decor_name": ""} for e in members],
        )
        self.group_ids[name] = res["group_id"]
        return res["group_id"]  # type: ignore[no-any-return]


# ------------------------------------------------------------------ Szenarien


async def s_houses(c: Ctx) -> None:
    """Sollzeiten beider Häuser gegen astral (wie die Planer-Tests), Vorschau aus der laufenden HA."""
    log("Häuser: Sollzeiten heute")
    from astral import Observer
    from astral.sun import sunrise, sunset

    cfg = await c.ws.call("get_config")
    # HA rechnet mit Ortshöhe (wie seine eigenen Sonnen-Trigger); die Planer-Tests nutzen Höhe 0
    obs = Observer(cfg["latitude"], cfg["longitude"], cfg["elevation"])
    today = date.today()
    set30 = hhmm(sunset(obs, date=today, tzinfo=TZ) - timedelta(minutes=30))
    rise30 = hhmm(sunrise(obs, date=today, tzinfo=TZ) + timedelta(minutes=30))
    expect = {
        "Haus A außen": {("frueh", "04:45", rise30), ("abend", set30, "01:00")},
        "Haus B Fenster": {("frueh", "05:00", rise30), ("abend", set30, "01:00")},
        "Haus A Stube": {("abend", set30, "01:00")},
    }
    for name, want in expect.items():
        g = await c.group(name)
        pv = await c.ws.ds("preview", group_id=g["id"], date=today.isoformat(), days=1)
        day = pv["days"][0]
        got = {
            (w["window_id"], hhmm(datetime.fromisoformat(w["start"])), hhmm(datetime.fromisoformat(w["end"])))
            for w in day["windows"]
            if w.get("start")
        }
        check(f"{name}: Fenster heute = Planer-Soll", got == want, {"got": sorted(got), "want": sorted(want)})
    stern = await c.group("Haus B Stern")
    if stern["in_window"]:
        ok = await wait_for(lambda: _is(c, "switch.haus_b_stern", "on"), 90)
        check(
            "Person ohne Tracker (keine Daten) = reiner Zeitplan: Stern an", ok, await c.state_of("switch.haus_b_stern")
        )


async def _is(c: Ctx, entity: str, state: str) -> bool:
    return await c.state_of(entity) == state


async def s_presence(c: Ctx) -> None:
    g = await c.group("Haus A Stube")
    if not g["in_window"]:
        log("Anwesenheit: Stube nicht im Fenster – übersprungen")
        return
    log("Anwesenheit: Helfer an/aus in der Stube")
    await c.ws.service("input_boolean", "turn_on", entity_id="input_boolean.jemand_da_walt")
    ok = await wait_for(lambda: _is(c, "light.a_pyramide", "on"), 90)
    check("Jemand da → Stube an", ok, await c.state_of("light.a_pyramide"))
    await c.ws.service("input_boolean", "turn_off", entity_id="input_boolean.jemand_da_walt")
    ok = await wait_for(lambda: _is(c, "light.a_pyramide", "off"), 90)
    check("Niemand da → Stube aus", ok, await c.state_of("light.a_pyramide"))
    g = await c.group("Haus A Stube")
    check("Status „niemand da“", g["status"] == "away", g["status"])
    await c.ws.service("input_boolean", "turn_on", entity_id="input_boolean.jemand_da_walt")
    ok = await wait_for(lambda: _is(c, "light.a_schwibbogen", "on"), 90)
    check("Rückkehr → Stube wieder an", ok, await c.state_of("light.a_schwibbogen"))


async def s_events(c: Ctx) -> None:
    """Echo, Handbetrieb (Gerät/Benutzer), Zwischenzustand, offline, Fehler – an Labor C."""
    log("Ereignisse: Labor C")
    E = "light.lab_c"
    G = "Labor Ereignisse"
    now = datetime.now(TZ)
    await c.ensure_group(G, [window("w", now - timedelta(minutes=60), now + timedelta(minutes=120))], [E])
    ok = await wait_for(lambda: _is(c, E, "on"), 120)
    check("Neue Gruppe im Fenster → Abgleich schaltet an", ok, await c.state_of(E))

    # Gerät gedrückt → Handbetrieb (Quelle Gerät)
    since = time.time()
    await c.ws.service("decor_testdevices", "press", entity_id=E, state="off")
    await asyncio.sleep(5)
    mem = await c.member(G, E)
    check(
        "Druck am Gerät → Handbetrieb aus",
        (mem["override"] or {}).get("state") is False or (mem["override"] or {}).get("state") == "off",
        mem["override"],
    )
    check("Quelle = Gerät", (mem["override"] or {}).get("source") == "device", mem["override"])
    check("Kein Zurückschalten (nie dauerhaft erzwingen)", await c.state_of(E) == "off", await c.state_of(E))

    # Zurück zur Automatik mit 8 s Echo und verworfenem Context → muss als eigenes Echo gelten
    await c.behave(E, echo_delay_s=8, drop_context=True)
    since = time.time()
    await c.ws.ds("command/clear_override", group_id=(await c.group(G))["id"])
    ok = await wait_for(lambda: _is(c, E, "on"), 30)
    await asyncio.sleep(4)
    mem = await c.member(G, E)
    kinds = await c.kinds(E, since)
    check("8-s-Echo ohne Context → an", ok, await c.state_of(E))
    check(
        "8-s-Echo ohne Context wird nicht als Handbetrieb erkannt",
        mem["override"] is None and "manual_detected" not in kinds,
        {"override": mem["override"], "kinds": kinds},
    )
    await c.reset()

    # Benutzer schaltet in HA → Handbetrieb mit Quelle Benutzer
    since = time.time()
    await c.ws.service("light", "turn_off", entity_id=E)
    await asyncio.sleep(5)
    mem = await c.member(G, E)
    check(
        "Benutzer schaltet in HA → Handbetrieb, Quelle Benutzer",
        (mem["override"] or {}).get("source", "").startswith("user"),
        mem["override"],
    )

    # Zwischenzustand beim Zurückschalten → kein Handbetrieb
    await c.behave(E, intermediate=True, echo_delay_s=1)
    since = time.time()
    await c.ws.ds("command/clear_override", group_id=(await c.group(G))["id"])
    ok = await wait_for(lambda: _is(c, E, "on"), 30)
    await asyncio.sleep(5)
    mem = await c.member(G, E)
    kinds = await c.kinds(E, since)
    check("Zwischenzustand → Endzustand an", ok, await c.state_of(E))
    check(
        "Zwischenzustand löst keinen Handbetrieb aus",
        mem["override"] is None and "manual_detected" not in kinds,
        {"override": mem["override"], "kinds": kinds},
    )
    await c.reset()

    # Offline: Gerät aus (Hand), dann nicht erreichbar, zurück zur Automatik → offline; wieder da → an
    await c.ws.service("decor_testdevices", "press", entity_id=E, state="off")
    await asyncio.sleep(3)
    await c.behave(E, available=False)
    since = time.time()
    await c.ws.ds("command/clear_override", group_id=(await c.group(G))["id"])
    await asyncio.sleep(4)
    kinds = await c.kinds(E, since)
    check(
        "Nicht erreichbar → Verlauf meldet offline/unavailable",
        any(k in kinds for k in ("offline", "unavailable")),
        kinds,
    )
    since = time.time()
    await c.behave(E, available=True)
    ok = await wait_for(lambda: _is(c, E, "on"), 60)
    kinds = await c.kinds(E, since)
    check("Wieder erreichbar → Abgleich schaltet an", ok, await c.state_of(E))
    check("Verlauf: back_online", "back_online" in kinds, kinds)
    await asyncio.sleep(6)  # direkt nach der Rückkehr gilt ein Wechsel ohne Urheber als Berichtigung (report_s = 5)

    # Fehler beim Schalten → 2 Wiederholungen (10 s, 60 s), dann „fehlgeschlagen“
    await c.ws.service("decor_testdevices", "press", entity_id=E, state="off")
    await asyncio.sleep(4)
    mem = await c.member(G, E)
    check("Druck kurz nach der Rückkehr (6 s) → Handbetrieb", mem["override"] is not None, mem["override"])
    await c.behave(E, fail=True)
    since = time.time()
    await c.ws.ds("command/clear_override", group_id=(await c.group(G))["id"])

    async def failed() -> bool:
        return "failed" in await c.kinds(E, since)

    # Versuch 0, +10 s, +70 s; „fehlgeschlagen“ nach weiteren 60 s ohne Rückmeldung (≈ 130 s)
    ok = await wait_for(failed, 180, step=3)
    check("Fehler → nach Wiederholungen „fehlgeschlagen“ im Verlauf", ok, await c.kinds(E, since))
    mem = await c.member(G, E)
    check("Gerät zeigt Ausführung „fehlgeschlagen“", mem["execution"] == "failed", mem["execution"])
    await c.reset()


async def s_plan_edges(c: Ctx) -> None:
    """Zeitplan-Kanten in Echtzeit: an zur Startminute, aus zur Endminute."""
    log("Zeitplan: Kanten an Labor A/B")
    start = next_minute(1)
    end = start + timedelta(minutes=2)
    await c.ensure_group("Labor Zeitplan", [window("w", start, end)], ["switch.lab_a", "switch.lab_b"])
    await c.ws.service("switch", "turn_off", entity_id=["switch.lab_a", "switch.lab_b"])
    log(f"  warte bis {hhmm(start)} …")
    await asyncio.sleep(max(0.0, (start - datetime.now(TZ)).total_seconds()))
    ok = await wait_for(lambda: _both(c, "on"), 20)
    check(
        f"Start {hhmm(start)}: beide an (≤ 20 s)",
        ok,
        [await c.state_of("switch.lab_a"), await c.state_of("switch.lab_b")],
    )
    log(f"  warte bis {hhmm(end)} …")
    await asyncio.sleep(max(0.0, (end - datetime.now(TZ)).total_seconds()))
    ok = await wait_for(lambda: _both(c, "off"), 20)
    check(
        f"Ende {hhmm(end)}: beide aus (≤ 20 s)",
        ok,
        [await c.state_of("switch.lab_a"), await c.state_of("switch.lab_b")],
    )


async def _both(c: Ctx, state: str) -> bool:
    st = await c.ws.states()
    return all(st.get(e, {}).get("state") == state for e in ("switch.lab_a", "switch.lab_b"))


def docker(*args: str) -> None:
    subprocess.run(["docker", *args], check=True, capture_output=True)


async def wait_ha(session: aiohttp.ClientSession, timeout: float = 240) -> None:
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        try:
            async with session.get("http://127.0.0.1:8123/manifest.json") as r:
                if r.status == 200:
                    return
        except aiohttp.ClientError:
            pass
        await asyncio.sleep(2)
    raise RuntimeError("ha-dev kommt nicht hoch")


async def raw_history(ws: Ws, entity: str, since: float) -> list[str]:
    """Zustandsfolge laut Recorder."""
    start = datetime.fromtimestamp(since, TZ).isoformat()
    res = await ws.call("history/history_during_period", start_time=start, entity_ids=[entity], minimal_response=True)
    return [s["s"] for s in res.get(entity, [])]


async def s_restart(session: aiohttp.ClientSession, token: str) -> Ws:
    """Abschalten über eine Planende hinweg: Nachholen nach dem Start, Handbetrieb überlebt, Ausfall im Verlauf."""
    log("Neustart: Nachholen und Handzustand")
    ws = await Ws.connect(session, token)
    c = Ctx(ws)
    start = datetime.now(TZ) - timedelta(minutes=30)
    end = next_minute(6)  # liegt im Ausfall; bis dahin alles vorbereiten
    await c.ensure_group("Labor Neustart", [window("w", start, end)], ["switch.lab_a"])
    ok = await wait_for(lambda: _is(c, "switch.lab_a", "on"), 90)
    check("Vor dem Ausfall: Labor A an", ok, await c.state_of("switch.lab_a"))
    # Handbetrieb an Labor C (Gruppe „Labor Ereignisse“) muss den Neustart überleben.
    # Erst sicher an (Automatik), sonst ändert der Druck nichts und HA meldet kein Ereignis.
    await c.reset()
    await ws.ds("command/clear_override", group_id=(await c.group("Labor Ereignisse"))["id"])
    await wait_for(lambda: _is(c, "light.lab_c", "on"), 30)
    await asyncio.sleep(2)
    await ws.service("decor_testdevices", "press", entity_id="light.lab_c", state="off")
    await asyncio.sleep(5)
    mem = await c.member("Labor Ereignisse", "light.lab_c")
    check(
        "Vor dem Ausfall: Labor C im Handbetrieb aus",
        (mem["override"] or {}).get("source") == "device",
        mem["override"],
    )
    # Geräte mit Platzhalter „aus“ nach dem Start (wie Tasmota): nach Plan an (D), vorübergehend an (E)
    now = datetime.now(TZ)
    later = now + timedelta(hours=3)
    await c.ensure_group("Labor Platzhalter", [window("w", now - timedelta(minutes=30), later)], ["light.lab_d"])
    temp_group = await c.ensure_group(
        "Labor Vorübergehend", [window("w", later, later + timedelta(minutes=30))], ["light.lab_e"]
    )
    temp_end = end + timedelta(minutes=4)
    await ws.ds("command/temporary", group_id=temp_group, state=True, until=temp_end.isoformat())
    # Niemand da (Bewegungsmelder): bleibt nach dem Neustart dunkel, statt die Wartezeit neu zu zählen
    motion = {
        "kind": "motion",
        "entity_id": "binary_sensor.lab_bewegung",
        "present_when_on": True,
        "absent_after_min": 3,
    }
    await c.ensure_group(
        "Labor Bewegung",
        [window("w", now - timedelta(minutes=30), later)],
        ["light.lab_f"],
        presence={"mode": "only_when_present", "early_off_at": None, "sources": [motion]},
    )
    ok = await wait_for(lambda: _is(c, "light.lab_d", "on"), 30) and await wait_for(
        lambda: _is(c, "light.lab_e", "on"), 30
    )
    check("Vor dem Ausfall: Labor D (Plan) und Labor E (vorübergehend) an", ok)
    ok = await wait_for(lambda: _is(c, "light.lab_f", "off"), 200)
    check("Vor dem Ausfall: niemand da, Labor F aus", ok)
    before = (await c.member("Labor Ereignisse", "light.lab_c"))["override"]
    await ws.close()
    if (left := (end - datetime.now(TZ)).total_seconds()) < 3:
        check("Szenario rechtzeitig vorbereitet (Planende noch nicht vorbei)", False, left)
    log(f"  docker stop ha-dev; Planende {hhmm(end)} fällt in den Ausfall")
    docker("stop", "ha-dev")
    await asyncio.sleep(max(0.0, (end - datetime.now(TZ)).total_seconds() + 20))
    boot = time.time()
    docker("start", "ha-dev")
    await wait_ha(session)
    ws = await Ws.connect(session, token)
    c = Ctx(ws)
    for _ in range(60):
        try:
            await ws.ds("state")
            break
        except Exception:  # noqa: BLE001
            await asyncio.sleep(2)
    ok = await wait_for(lambda: _is(c, "switch.lab_a", "off"), 150, step=2)
    check(
        "Nach dem Start: verpasstes Planende nachgeholt (Labor A aus, nach Beruhigungszeit)",
        ok,
        await c.state_of("switch.lab_a"),
    )
    mem = await c.member("Labor Ereignisse", "light.lab_c")
    check("Handbetrieb überlebt den Neustart unverändert", mem["override"] == before, [before, mem["override"]])
    check("Gerät bleibt im Handzustand aus", await c.state_of("light.lab_c") == "off", await c.state_of("light.lab_c"))
    hist = await ws.ds("history/list", days=1, limit=50)
    gaps = hist.get("gaps", [])
    check("Verlauf zeigt die Auszeit (gaps, Art offline)", any(gp["kind"] == "offline" for gp in gaps), gaps)
    for entity, group in (("light.lab_d", "Labor Platzhalter"), ("light.lab_e", "Labor Vorübergehend")):
        raw = await raw_history(ws, entity, boot)
        check(f"{entity}: HA zeigt nach dem Start erst „aus“, dann „an“", raw[-2:] == ["off", "on"], raw)
        kinds = await c.kinds(entity, boot)
        mem = await c.member(group, entity)
        check(
            f"{entity}: Platzhalter ist kein Handbetrieb",
            mem["override"] is None and "manual_detected" not in kinds,
            [mem["override"], kinds],
        )
    await asyncio.sleep(max(0.0, boot + 200 - time.time()))
    raw = await raw_history(ws, "light.lab_f", boot)
    check("Labor F bleibt nach dem Neustart durchgehend aus", set(raw) == {"off"}, raw)
    ok = await wait_for(lambda: _is(c, "light.lab_e", "off"), (temp_end - datetime.now(TZ)).total_seconds() + 10)
    check("„Vorübergehend“ endet trotz Neustart pünktlich", ok and datetime.now(TZ) >= temp_end - timedelta(seconds=2))
    return ws


async def wait_settled() -> None:
    """Nach HA-Start bzw. frischem Bootstrap erst die Beruhigungszeit (60 s) abwarten – sonst testen wir sie mit."""
    out = subprocess.run(["docker", "inspect", "-f", "{{.State.StartedAt}}", "ha-dev"], capture_output=True, text=True)
    started = datetime.fromisoformat(out.stdout.strip().replace("Z", "+00:00")[:26] + "+00:00").timestamp()
    from devlib import CRED

    ready = max(started, CRED.stat().st_mtime) + 70
    if (wait := ready - time.time()) > 0:
        log(f"warte {wait:.0f} s auf das Ende der Beruhigungszeit")
        await asyncio.sleep(wait)


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-restart", action="store_true")
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    cred = load_cred()
    await wait_settled()
    async with aiohttp.ClientSession() as session:
        ws = await Ws.connect(session, cred["token"])
        c = Ctx(ws)
        await c.reset()
        steps: list[tuple[str, Callable[[], Awaitable[None]]]] = [
            ("houses", lambda: s_houses(c)),
            ("presence", lambda: s_presence(c)),
            ("events", lambda: s_events(c)),
            ("plan", lambda: s_plan_edges(c)),
        ]
        for name, fn in steps:
            if args.only and name not in args.only.split(","):
                continue
            try:
                await fn()
            except Exception as err:  # noqa: BLE001
                check(f"{name}: Ausnahme", False, repr(err))
        await ws.close()
        if not args.skip_restart and (not args.only or "restart" in args.only):
            try:
                ws = await s_restart(session, cred["token"])
                await ws.close()
            except Exception as err:  # noqa: BLE001
                check("restart: Ausnahme", False, repr(err))
    out = HERE / "out"
    out.mkdir(exist_ok=True)
    (out / "live-report.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
    bad = [r for r in results if not r["ok"]]
    log(f"Live-Szenarien: {len(results) - len(bad)} bestanden, {len(bad)} fehlgeschlagen")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
