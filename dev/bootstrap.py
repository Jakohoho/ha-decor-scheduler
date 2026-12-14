"""ha-dev einrichten: Onboarding, Decor Scheduler, Gruppen beider Häuser (wie heute in Haus A und bei Haus B).

Aufruf: ~/.venvs/ha-dev/bin/python -I dev/bootstrap.py
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from typing import Any

import aiohttp

sys.path.insert(0, str(Path(__file__).parent))
from devlib import Ws, WsError, ensure_entry, onboard  # noqa: E402


def t(hhmm: str) -> dict[str, Any]:
    return {"type": "time", "time": hhmm, "not_before": None, "not_after": None}


def sun(event: str, offset: int) -> dict[str, Any]:
    return {"type": "sun", "event": event, "offset_min": offset, "not_before": None, "not_after": None}


def win(wid: str, start: dict[str, Any], end: dict[str, Any], next_day: bool) -> dict[str, Any]:
    return {"id": wid, "label": "", "start": start, "end": end, "end_next_day": next_day, "weekdays": None}


ABENDS = win("abend", sun("sunset", -30), t("01:00"), True)
NACHT = win("nacht", sun("sunset", -30), sun("sunrise", 30), True)


def frueh(hhmm: str) -> dict[str, Any]:
    return win("frueh", t(hhmm), sun("sunrise", 30), False)


def helper_presence(entity: str) -> dict[str, Any]:
    return {
        "mode": "only_when_present",
        "early_off_at": None,
        "sources": [{"kind": "helper", "entity_id": entity, "present_when_on": True, "absent_after_min": None}],
    }


def m(entity: str, name: str = "") -> dict[str, Any]:
    return {"entity_id": entity, "decor_name": name}


HOUSES: list[dict[str, Any]] = [
    {
        "name": "Haus A außen",
        "occasion": "weihnachten",
        "config": {"windows": [frueh("04:45"), ABENDS]},
        "members": [
            m("switch.a_stern_haustuer"),
            m("switch.a_lichterkette_balkon"),
            m("switch.a_baum_garten"),
            m("switch.a_fenster_kueche"),
        ],
    },
    {
        "name": "Haus A Stube",
        "occasion": "weihnachten",
        "config": {"windows": [ABENDS], "presence": helper_presence("input_boolean.jemand_da_walt")},
        "members": [m("light.a_pyramide"), m("light.a_schwibbogen")],
    },
    {
        "name": "Haus B Fenster",
        "occasion": "weihnachten",
        "config": {"windows": [frueh("05:00"), ABENDS]},
        "members": [
            m("switch.haus_b_kette_tuer"),
            m("switch.haus_b_fenster_1"),
            m("switch.haus_b_fenster_2"),
            m("light.haus_b_baum"),
        ],
    },
    {
        "name": "Haus B Stern",
        "occasion": "weihnachten",
        # Personen ohne Tracker liefern keine Daten → reiner Zeitplan (4.6)
        "config": {
            "windows": [NACHT],
            "presence": {
                "mode": "only_when_present",
                "early_off_at": None,
                "sources": [
                    {"kind": "tracker", "entity_id": "person.test", "present_when_on": True, "absent_after_min": None}
                ],
            },
        },
        "members": [m("switch.haus_b_stern", "Adventsstern")],
    },
]


async def wait_runtime(ws: Ws) -> dict[str, Any]:
    for _ in range(60):
        try:
            return await ws.ds("state")  # type: ignore[no-any-return]
        except WsError:
            await asyncio.sleep(2)
    raise RuntimeError("decor_scheduler antwortet nicht")


async def main() -> None:
    async with aiohttp.ClientSession() as session:
        cred = await onboard(session)
        await ensure_entry(session, cred["token"])
        ws = await Ws.connect(session, cred["token"])
        state = await wait_runtime(ws)
        have = {g["name"] for g in state["groups"].values()}
        for spec in HOUSES:
            if spec["name"] in have:
                continue
            res = await ws.ds("group/create", **spec)
            print("angelegt:", spec["name"], res["group_id"])
        state = await ws.ds("state")
        for gid in state["group_order"]:
            g = state["groups"][gid]
            print(f"{g['name']}: {g['status']} · nächste Schaltung {g['next_switch']}")
        await ws.close()


if __name__ == "__main__":
    asyncio.run(main())
