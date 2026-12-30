"""Neustart von Home Assistant mit echtem Speicher: Stoppen, Laden, verspätete Rückmeldungen."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_HOMEASSISTANT_STOP
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.const import CONFIG_STORE_KEY
from custom_components.decor_scheduler.model import (
    Group,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
)
from tests.conftest import ft, members, win
from tests.ha.conftest import Bench, settle, setup
from tests.ha.wsutil import at

KIND = {"person.alex": SourceKind.TRACKER, "binary_sensor.motion": SourceKind.MOTION}


@pytest.fixture
def expected_lingering_timers() -> bool:
    """HAs Geräteregistrierung räumt nach dem Startereignis verzögert auf."""
    return True


def only_present(source: str) -> PresenceConfig:
    return PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, None, (Source(source, KIND[source]),))


def evening(presence: PresenceConfig | None = None) -> Group:
    return Group(
        "g1",
        "Zimmer",
        windows=(win("abend", ft(16), ft(23)),),
        members=members("light.tasmota", "light.zigbee"),
        presence=presence or PresenceConfig(),
    )


async def stop(hass: HomeAssistant, entry: MockConfigEntry, hass_storage: dict[str, Any]) -> dict[str, Any]:
    """Wie beim Beenden: STOP-Ereignis, danach meldet niemand mehr etwas; Rückgabe: Inhalt der Datei."""
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await hass.async_block_till_done(wait_background_tasks=True)
    data: dict[str, Any] = hass_storage[CONFIG_STORE_KEY]["data"]
    return data


async def start_again(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    """Integration neu laden, während HA noch hochfährt; Geräte sind zunächst nicht erreichbar."""
    hass.set_state(CoreState.starting)
    for e in ("light.tasmota", "light.zigbee"):
        hass.states.async_set(e, "unavailable")
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    return entry.runtime_data


async def test_devices_report_back_in_their_own_way(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    """Der Ablauf vom 30.12.: Tasmota meldet „aus“, 1,2 s später „an“; Zigbee erst „unbekannt“, dann „an“."""
    freezer.move_to(at(12))
    bench.add("light.tasmota", "light.zigbee")
    store(evening())
    await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    await settle(hass, freezer, at(16, 0, 1))
    assert (bench.state("light.tasmota"), bench.state("light.zigbee")) == ("on", "on")

    freezer.move_to(at(17, 28))
    await stop(hass, entry, hass_storage)
    freezer.move_to(at(17, 29, 5))
    rt = await start_again(hass, entry)
    sent = len(bench.calls)
    freezer.move_to(at(17, 29, 15))
    hass.states.async_set("light.zigbee", "unknown")
    freezer.move_to(at(17, 29, 17))
    hass.states.async_set("light.tasmota", "off")
    freezer.move_to(at(17, 29, 18))
    hass.states.async_set("light.tasmota", "on")
    freezer.move_to(at(17, 29, 48))
    hass.states.async_set("light.zigbee", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(17, 30, 10))
    assert rt.engine.overrides == {} and len(bench.calls) == sent
    assert [e[3] for e in rt.history.entries if e[3] == "manual_detected"] == []


@pytest.mark.parametrize("way", ["restart", "reload"])
@pytest.mark.parametrize(("source", "away"), [("person.alex", "not_home"), ("binary_sensor.motion", "off")])
async def test_nobody_home_stays_dark(
    source: str,
    away: str,
    way: str,
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    freezer.move_to(at(12))
    bench.add("light.tasmota", "light.zigbee")
    hass.states.async_set(source, away)
    store(evening(only_present(source)))
    await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    if source.startswith("person."):  # Zonenwechsel: Für HA ist das eine neue Änderung, nicht für die Abwesenheit
        await settle(hass, freezer, at(17, 58))
        away = "Arbeit"
        hass.states.async_set(source, away)
    await settle(hass, freezer, at(18))
    assert bench.state("light.tasmota") == "off"
    assert "last_stop" not in hass_storage[CONFIG_STORE_KEY]["data"]

    if way == "restart":
        data = await stop(hass, entry, hass_storage)
        saved = data["last_stop"]["sources"][source]
        assert saved["state"] == away and datetime.fromisoformat(saved["since"]) == at(12)
        hass.states.async_remove(source)
        freezer.move_to(at(18, 1, 10))
        await start_again(hass, entry)
        # Sofort verbraucht: Nach einem Absturz kurz nach dem Start gilt der alte Stand nicht noch einmal
        assert "last_stop" not in hass_storage[CONFIG_STORE_KEY]["data"]
        hass.states.async_set(source, "unknown")
        freezer.move_to(at(18, 1, 20))
        for e in ("light.tasmota", "light.zigbee"):
            hass.states.async_set(e, "off")
        hass.states.async_set(source, away)
    else:
        assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    sent = len(bench.calls)
    await settle(hass, freezer, at(18, 3))
    assert len(bench.calls) == sent and bench.state("light.tasmota") == "off"

    hass.states.async_set(source, away, {"battery": 50})  # nur ein neues Attribut
    await settle(hass, freezer, at(18, 40))
    assert len(bench.calls) == sent and bench.state("light.tasmota") == "off"

    # Die nächste normale Sicherung enthält den Stand vom Beenden nicht mehr
    entry.runtime_data.deko_switch("g1", True)
    await settle(hass, freezer, at(18, 41, 5))
    await settle(hass, freezer, at(18, 41, 8))
    assert "last_stop" not in hass_storage[CONFIG_STORE_KEY]["data"]


async def test_temporary_command_ends_after_a_restart(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry, hass_storage: dict[str, Any]
) -> None:
    freezer.move_to(at(12))
    bench.add("light.tasmota", "light.zigbee")
    store(evening())
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    rt.switch_temporarily("g1", True, duration=timedelta(minutes=30))
    await settle(hass, freezer, at(12, 5))
    await stop(hass, entry, hass_storage)
    freezer.move_to(at(12, 6))
    rt = await start_again(hass, entry)
    hass.states.async_set("light.zigbee", "on")
    hass.states.async_set("light.tasmota", "off")
    freezer.move_to(at(12, 6, 1))
    hass.states.async_set("light.tasmota", "on")
    await settle(hass, freezer, at(12, 7, 5))
    assert len(rt.engine.temps) == 2 and rt.engine.overrides == {}
    await settle(hass, freezer, at(12, 31, 2))
    assert (bench.state("light.tasmota"), bench.state("light.zigbee")) == ("off", "off")


@pytest.mark.parametrize(
    "trigger", [{"platform": "homeassistant", "event": "start"}, {"platform": "time", "at": "18:00:02"}]
)
async def test_automation_right_after_the_start_is_no_report(
    trigger: dict[str, str],
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
) -> None:
    """Start- und Zeitauslöser hinterlassen weder Benutzer noch Automation im Context, wohl aber einen Dienstaufruf."""
    freezer.move_to(at(18))
    bench.add("light.tasmota", "light.zigbee", state="on")
    store(evening())
    hass.set_state(CoreState.starting)
    action = {"action": "light.turn_off", "target": {"entity_id": "light.tasmota"}}
    automation = {"alias": "Start", "triggers": trigger, "actions": action}
    assert await async_setup_component(hass, "automation", {"automation": automation})  # hört vor uns auf den Start
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    bench.register()
    bench.delay = 30  # das Gerät antwortet erst, wenn auch die Integration läuft
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(18, 0, 2))
    await settle(hass, freezer, at(18, 1, 5))
    assert bench.state("light.tasmota") == "off" and bench.state("light.zigbee") == "on"
    assert [o.source for o in entry.runtime_data.engine.overrides.values()] == ["device"]


async def test_coming_home_while_unloaded_counts(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Integration 18:15–18:30 entladen, 18:20 heimgekehrt, 18:29 wieder gegangen: Die Wartezeit zählt ab 18:29."""
    freezer.move_to(at(12))
    bench.add("light.tasmota", "light.zigbee")
    hass.states.async_set("person.alex", "not_home")
    store(evening(only_present("person.alex")))
    await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    await settle(hass, freezer, at(18, 15))
    assert await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(at(18, 20))
    hass.states.async_set("person.alex", "home")
    freezer.move_to(at(18, 29))
    hass.states.async_set("person.alex", "not_home")
    freezer.move_to(at(18, 30))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    await settle(hass, freezer, at(18, 31, 5))
    assert bench.state("light.zigbee") == "on"
    await settle(hass, freezer, at(18, 39, 5))
    assert bench.state("light.zigbee") == "off"


async def test_reload_is_no_restart(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """HA lief weiter: Bewegung während der Entladung zählt, und Tasten gelten sofort."""
    motion = "binary_sensor.motion"
    freezer.move_to(at(16, 50))
    bench.add("light.tasmota", "light.zigbee")
    hass.states.async_set(motion, "on")
    store(evening(only_present(motion)))
    await setup(hass, entry)
    await settle(hass, freezer, at(17, 5))
    hass.states.async_set(motion, "off")
    await settle(hass, freezer, at(18, 25))
    assert await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(at(18, 28))
    hass.states.async_set(motion, "on")
    freezer.move_to(at(18, 29))
    hass.states.async_set(motion, "off")
    freezer.move_to(at(18, 30))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    freezer.move_to(at(18, 30, 2))
    bench.hand("light.tasmota", "off", user_id=None)
    await settle(hass, freezer, at(18, 31, 5))
    await settle(hass, freezer, at(19, 58))
    assert (bench.state("light.tasmota"), bench.state("light.zigbee")) == ("off", "on")
    await settle(hass, freezer, at(19, 59, 5))  # 90 min nach der Bewegung um 18:29
    assert bench.state("light.zigbee") == "off"
