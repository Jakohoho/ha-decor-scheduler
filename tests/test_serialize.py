"""Store-Format: Roundtrip, Validierung (probatio), Laufzeitzustand – rein, ohne Home Assistant."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, MovableDate, Season
from custom_components.decor_scheduler.engine import RuntimeState, Settings
from custom_components.decor_scheduler.model import (
    BeforeEnd,
    EdgeSpec,
    FixedTime,
    Group,
    Interval,
    Member,
    Occasion,
    Order,
    Override,
    Pattern,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    StepPattern,
    Subgroup,
    SunTime,
    Temporary,
    Window,
)
from custom_components.decor_scheduler.serialize import (
    GROUP_SCHEMA,
    GroupMeta,
    StoreDataError,
    check_group,
    group_from_json,
    group_to_json,
    runtime_from_json,
    runtime_to_json,
    settings_from_json,
    settings_to_json,
    validate,
)
from tests.conftest import ctx_of, flat_sun, ft, members, sun, w_abends, w_frueh, win


def rich_group() -> Group:
    return Group(
        "g1",
        "Weihnachten Stube",
        Occasion.CHRISTMAS,
        windows=(
            w_abends(),
            Window(
                "frueh",
                ft(5),
                EdgeSpec(SunTime("sunrise", 30), not_before=time(7, 0), not_after=time(9, 0)),
                weekdays=frozenset({0, 1, 2}),
                label="Früh",
            ),
        ),
        season=Season(MovableDate("advent_1", 0), FixedDate(1, 6)),
        pattern=Pattern(
            on=StepPattern(Order.RANDOM, Interval.between(20, 90), 10),
            off=StepPattern(Order.SEQUENTIAL, Interval.fixed(5), 2),
            reverse_off=True,
        ),
        presence=PresenceConfig(
            PresenceMode.EARLY_OFF_WHEN_PRESENT,
            ft(22, 30),
            (
                Source("person.alex", SourceKind.TRACKER, 15),
                Source("input_boolean.da", SourceKind.HELPER, None, False),
            ),
        ),
        subgroups=(
            Subgroup(
                "s1",
                "Zimmer",
                automation_enabled=False,
                excluded_windows=frozenset({"frueh"}),
                early_end={"abend": BeforeEnd(60), "frueh": sun("sunrise", 0)},
                presence_mode="own",
                presence=PresenceConfig(
                    PresenceMode.ONLY_WHEN_PRESENT, None, (Source("binary_sensor.m", SourceKind.MOTION, 120),)
                ),
            ),
        ),
        members=(Member("m0", "switch.a", "Stern", None, 0), Member("m1", "light.b", "Kranz", "s1", 1)),
        automation_enabled=False,
        paused_until=datetime(2026, 12, 20, 8, 0, tzinfo=UTC),
    )


def test_roundtrip_is_lossless() -> None:
    group = rich_group()
    meta = GroupMeta(3, None, True, {"m0": "reg-1", "m1": None})
    parsed, meta2, archived = group_from_json(group_to_json(group, meta, archived=False))
    assert parsed == group and not archived and meta2.revision == 3 and meta2.registry_ids == meta.registry_ids


def test_default_group_roundtrip_and_pattern_like_on() -> None:
    group = Group("g", "x", windows=(w_abends(),), members=members("switch.a"))
    parsed, _, _ = group_from_json(group_to_json(group, GroupMeta(), archived=False))
    assert parsed == group and parsed.pattern.off is None


def test_archive_metadata_roundtrip() -> None:
    meta = GroupMeta(2, datetime(2026, 1, 1, tzinfo=UTC), False, {}, ["g_automation"])
    _, parsed, archived = group_from_json(group_to_json(rich_group(), meta, archived=True))
    assert archived and parsed.archive_at == meta.archive_at and parsed.archive_with_devices is False
    assert parsed.enabled_entities == ["g_automation"]


@pytest.mark.parametrize(
    "mutate",
    [
        lambda d: d["windows"][0]["start"].update(time="25:99"),
        lambda d: d["windows"][0]["start"].pop("event"),
        lambda d: d["windows"][0]["start"].update(type="sun", event="noon"),
        lambda d: d.update(occasion="unbekannt"),
        lambda d: d["automation"].update(paused_until="gestern"),
        lambda d: d["season"]["start"].update(month=13),
        lambda d: d["members"][0].update(entity_id=""),
        lambda d: d["pattern"]["on"].update(mode="chaos"),
        lambda d: d["windows"][0].update(weekdays=[9]),
        lambda d: d.pop("members"),
        lambda d: d["windows"][0]["start"].update(not_before=7),
    ],
)
def test_invalid_group_is_rejected_with_path(mutate: object) -> None:
    data = group_to_json(rich_group(), GroupMeta(), archived=False)
    mutate(data)  # type: ignore[operator]
    with pytest.raises(StoreDataError):
        group_from_json(data)


def test_validate_reports_what_was_validated() -> None:
    with pytest.raises(StoreDataError, match="group"):
        validate(GROUP_SCHEMA, {"id": 1}, "group")


def test_runtime_state_roundtrip() -> None:
    t0 = datetime(2026, 12, 11, 17, 0, tzinfo=UTC)
    state = RuntimeState(
        False,
        {("g1", "m0"): Override(True, t0, t0 + timedelta(hours=5), "user:abc", "abc")},
        {("g1", "m0"): "dawn"},
        {("g1", "m1"): (Temporary(False, t0 + timedelta(hours=1), "abc"), True)},
    )
    parsed = runtime_from_json(runtime_to_json(state), False)
    assert parsed == state


def test_settings_roundtrip() -> None:
    settings = Settings(dawn_rule=False, echo_s=30, settle_s=20)
    assert settings_from_json({**settings_to_json(settings, 7)}) == (settings, 7)


def test_check_group_lists_planner_errors() -> None:
    bad = Group("g", "x", windows=(w_abends(),), members=(Member("m", "switch.a", subgroup_id="nope"),))
    assert any("unknown_subgroup" in p for p in check_group(bad, ctx_of(flat_sun())))
    assert (
        check_group(
            Group("g", "x", windows=(w_frueh(5, 0), win("n", sun("sunset"), ft(23))), members=members("switch.a")),
            ctx_of(flat_sun()),
        )
        == []
    )
    assert FixedTime and ft(1)
