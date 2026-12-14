"""Contract, persistence and interpolation of window light profiles."""

from dataclasses import replace

import probatio as pb
import pytest

from custom_components.decor_scheduler.configdoc import DOC_GROUP_SCHEMA, doc_to_group, group_to_doc
from custom_components.decor_scheduler.model import Group, LightPoint, with_members
from custom_components.decor_scheduler.planner import interpolate_light, validate_group
from custom_components.decor_scheduler.serialize import GROUP_SCHEMA, GroupMeta, group_from_json, group_to_json
from tests.conftest import ctx_of, ft, members, sun, win


@pytest.fixture
def profiled() -> Group:
    window = replace(
        win("w", ft(18), ft(19)),
        light_profiles={
            "m0": (
                LightPoint(10, (0, 0, 255)),
                LightPoint(90, (255, 0, 0)),
                LightPoint(50, (0, 255, 0)),
            )
        },
    )
    return Group("g1", "Gruppe", windows=(window,), members=members("light.a"))


def test_doc_and_store_roundtrip(profiled: Group) -> None:
    doc = DOC_GROUP_SCHEMA(group_to_doc(profiled))
    assert doc_to_group(doc).windows == profiled.windows
    raw = GROUP_SCHEMA(group_to_json(profiled, GroupMeta(), archived=False))
    assert group_from_json(raw)[0] == profiled


@pytest.mark.parametrize(
    "points",
    [
        [],
        [{}, {"brightness": 20}],
        [{"brightness": True}],
        [{"brightness": 0}],
        [{"brightness": 101}],
        [{"brightness": float("nan")}],
        [{"rgb": [1, 2]}],
        [{"rgb": [256, 0, 0]}],
        [{"brightness": 1}, {"rgb": [1, 2, 3]}],
        [{"brightness": 100}] * 13,
    ],
)
def test_bad_profiles_rejected_by_doc_and_store(profiled: Group, points: list[dict]) -> None:
    for schema, raw in (
        (DOC_GROUP_SCHEMA, group_to_doc(profiled)),
        (GROUP_SCHEMA, group_to_json(profiled, GroupMeta(), archived=False)),
    ):
        raw["windows"][0]["light_profiles"]["m0"] = points
        with pytest.raises(pb.Invalid):
            schema(raw)


def test_reference_and_membership(profiled: Group) -> None:
    ctx = ctx_of(sun)
    nonlight = members("switch.a")
    assert validate_group(replace(profiled, members=nonlight), ctx)[0].code == "light_profile_needs_light"
    assert validate_group(replace(profiled, members=()), ctx)[0].code == "light_profile_unknown_member"
    assert with_members(profiled, nonlight).windows[0].light_profiles == {}
    assert with_members(profiled, ()).windows[0].light_profiles == {}
    assert with_members(profiled, members("light.b")).windows == profiled.windows


def test_evenly_spaced_interpolation(profiled: Group) -> None:
    points = profiled.windows[0].light_profiles["m0"]
    assert interpolate_light(points, 0) == points[0]
    assert interpolate_light(points, 0.25) == LightPoint(50, (127.5, 0, 127.5))
    assert interpolate_light(points, 0.5) == points[1]
    assert interpolate_light(points, 1) == points[2]
    assert interpolate_light(points[:1], 0.75) == points[0]
