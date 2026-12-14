"""Exercise the actual HA service payload and protection from manual changes."""

from dataclasses import replace
from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant, ServiceCall
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler.model import LightPoint
from tests.ha.conftest import Bench, settle
from tests.ha.test_runtime import at, boot, evening


@pytest.mark.parametrize("supports_transition", [False, True])
async def test_profile_payload_and_manual_override(
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
    supports_transition: bool,
) -> None:
    group = evening(("light.a",))
    group = replace(
        group,
        windows=(
            replace(
                group.windows[0],
                light_profiles={
                    "m0": (LightPoint(20, (255, 0, 0)), LightPoint(80, (0, 0, 255))),
                },
            ),
        ),
    )
    runtime = await boot(hass, freezer, bench, store, entry, group, at(12))
    attrs = {"supported_color_modes": ["rgb"], "supported_features": 32 if supports_transition else 0}
    calls = []

    async def turn_on(call: ServiceCall) -> None:
        calls.append(dict(call.data))
        values = {k: call.data[k] for k in ("brightness", "rgb_color") if k in call.data}
        hass.states.async_set("light.a", "on", {**attrs, **values}, context=call.context)

    hass.services.async_register("light", "turn_on", turn_on)
    hass.states.async_set("light.a", "off", attrs)
    await settle(hass, freezer, at(18))
    assert calls[0]["brightness"] == 51 and calls[0]["rgb_color"] == (255, 0, 0)
    await settle(hass, freezer, at(20, 30))
    assert calls[-1]["brightness"] == 128
    assert calls[-1]["rgb_color"] == ((127, 0, 128) if supports_transition else (128, 0, 128))
    assert calls[-1].get("transition") == (60 if supports_transition else None)
    hass.states.async_set("light.a", "on", {**attrs, "brightness": 200}, context=Context(user_id="manual"))
    await hass.async_block_till_done()
    assert runtime.engine.overrides[("g1", "m0")].user_id == "manual"
    count = len(calls)
    await settle(hass, freezer, at(20, 31))
    assert len(calls) == count


async def test_fixed_profile_not_repeated_and_removed_with_member(
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
) -> None:
    group = evening(("light.a",))
    group = replace(group, windows=(replace(group.windows[0], light_profiles={"m0": (LightPoint(20),)}),))
    rt = await boot(hass, freezer, bench, store, entry, group, at(12))
    await settle(hass, freezer, at(18))
    await settle(hass, freezer, at(18, 1))
    assert bench.sent("light.a") == ["turn_on"]
    rt.remove_member("g1", "m0")
    assert rt.engine.groups["g1"].windows[0].light_profiles == {}


@pytest.mark.parametrize(
    ("points", "expected"),
    [
        (None, {}),
        ((LightPoint(), LightPoint()), {}),
        ((LightPoint(20),), {"brightness": 51}),
        ((LightPoint(rgb=(23, 45, 67)),), {"rgb_color": (23, 45, 67)}),
    ],
)
async def test_optional_channels(
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
    points: tuple[LightPoint, ...] | None,
    expected: dict[str, Any],
) -> None:
    group = evening(("light.a",))
    group = replace(
        group,
        windows=(
            replace(
                group.windows[0],
                light_profiles={"m0": points} if points else {},
            ),
        ),
    )
    await boot(hass, freezer, bench, store, entry, group, at(12))
    calls = []

    async def turn_on(call: ServiceCall) -> None:
        calls.append(dict(call.data))
        hass.states.async_set("light.a", "on", context=call.context)

    hass.services.async_register("light", "turn_on", turn_on)
    await settle(hass, freezer, at(18))
    await settle(hass, freezer, at(18, 1))
    await settle(hass, freezer, at(18, 2))
    assert calls == [{"entity_id": "light.a", **expected}]
    await settle(hass, freezer, at(23))
    assert bench.sent("light.a") == ["turn_off"]


async def test_profile_suspends_while_paused_or_offline(
    hass: HomeAssistant,
    freezer: Any,
    bench: Bench,
    store: Any,
    entry: MockConfigEntry,
) -> None:
    from datetime import timedelta

    group = evening(("light.a",))
    group = replace(
        group,
        windows=(
            replace(
                group.windows[0],
                light_profiles={"m0": (LightPoint(5), LightPoint(95))},
            ),
        ),
    )
    runtime = await boot(hass, freezer, bench, store, entry, group, at(12))
    await settle(hass, freezer, at(18))
    runtime.pause("g1", duration=timedelta(minutes=10))
    await settle(hass, freezer, at(18, 5))
    assert bench.sent("light.a") == ["turn_on"]
    hass.states.async_set("light.a", "unavailable")
    await settle(hass, freezer, at(18, 11))
    assert bench.sent("light.a") == ["turn_on"]
    hass.states.async_set("light.a", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert bench.sent("light.a") == ["turn_on", "turn_on"]
