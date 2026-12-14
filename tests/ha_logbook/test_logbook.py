"""Logbuch mit echtem Recorder: „ausgelöst durch Decor Scheduler: Gruppe X“ an der Lampe (Spezifikation 5.5)."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import CLIENT_ID, MockConfigEntry

from custom_components.decor_scheduler.const import DOMAIN
from tests.ha.conftest import Bench, settle
from tests.ha.test_runtime import at, boot, evening


async def test_logbook_shows_lamp_triggered_by_group(
    hass: HomeAssistant,
    hass_admin_user: Any,
    hass_ws_client: Any,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
) -> None:
    """An der Lampe steht „ausgelöst durch Decor Scheduler: Gruppe X“ (Context-Zuordnung, 3.12)."""
    from homeassistant.setup import async_setup_component
    from pytest_homeassistant.components.recorder.common import async_wait_recording_done

    await hass.config.async_set_time_zone("Europe/Berlin")
    await hass.config.async_update(latitude=50.9, longitude=14.7, elevation=300)
    assert await async_setup_component(hass, "logbook", {})
    assert await async_setup_component(hass, "websocket_api", {})
    await boot(hass, freezer, bench, store, entry, evening(), at(12))
    await settle(hass, freezer, at(18, 0, 1))
    assert bench.state("light.a") == "on"
    await async_wait_recording_done(hass)
    refresh = await hass.auth.async_create_refresh_token(hass_admin_user, CLIENT_ID)
    client = await hass_ws_client(access_token=hass.auth.async_create_access_token(refresh))  # Token passend zur Uhr
    await client.send_json(
        {"id": 1, "type": "logbook/get_events", "start_time": at(11).isoformat(), "end_time": at(23).isoformat()}
    )
    entries = (await client.receive_json())["result"]
    lamp = [e for e in entries if e.get("state") == "on"]
    assert (
        lamp
        and lamp[0]["context_domain"] == DOMAIN
        and "Stube" in lamp[0]["context_message"]
        and "window abend" in lamp[0]["context_message"]
    )
    await client.close()
