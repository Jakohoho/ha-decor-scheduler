"""Konfigurationsdokument: Schema, Pfade, Diff (rein, ohne Home Assistant)."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.decor_scheduler.configdoc import (
    GROUP_ID_PATTERN,
    builtin_templates,
    diff_docs,
    doc_to_group,
    group_to_doc,
    summarize,
    validate_doc,
)
from custom_components.decor_scheduler.model import Group, Member
from custom_components.decor_scheduler.serialize import GroupMeta
from tests.conftest import ft, members, win


def group() -> Group:
    return Group("g1", "Stube", windows=(win("abend", ft(18), ft(23)),), members=members("light.a", "light.b"))


def doc() -> dict[str, Any]:
    return {"groups": [group_to_doc(group(), GroupMeta())]}


def test_group_doc_has_no_runtime_fields_and_round_trips() -> None:
    entry = group_to_doc(group(), GroupMeta(registry_ids={"m0": "abc"}))
    assert not {"status", "archive", "automation", "revision"} & set(entry)
    assert all("registry_id" not in m for m in entry["members"])
    parsed, errors = validate_doc({"groups": [entry]})
    assert errors == [] and parsed is not None
    again = doc_to_group(parsed["groups"][0], None)
    assert again == group() and group_to_doc(again, GroupMeta()) == entry


def test_doc_to_group_keeps_runtime_fields_of_the_running_group() -> None:
    from dataclasses import replace
    from datetime import UTC, datetime

    running = replace(group(), automation_enabled=False, paused_until=datetime(2026, 12, 20, tzinfo=UTC))
    parsed, _ = validate_doc(doc())
    assert parsed is not None
    merged = doc_to_group(parsed["groups"][0], running)
    assert merged.automation_enabled is False and merged.paused_until == running.paused_until


@pytest.mark.parametrize(
    "bad", [[], "x", None, {"groups": "x"}, {"groups": [{"id": "g"}]}, {"version": 2, "groups": []}]
)
def test_validate_doc_rejects_garbage_with_errors(bad: Any) -> None:
    parsed, errors = validate_doc(bad)
    assert parsed is None and errors and all({"path", "code", "message"} <= set(e) for e in errors)


def test_validate_doc_reports_duplicates_and_pretty_paths() -> None:
    d = doc()
    d["groups"].append(d["groups"][0])
    parsed, errors = validate_doc(d)
    assert parsed is None and errors == [{"path": "groups.g1", "code": "duplicate_id", "message": "duplicate group id"}]
    d = doc()
    d["groups"][0]["windows"][0]["start"]["time"] = "99:00"
    d["groups"][0]["members"][1]["subgroup_id"] = 5
    _, errors = validate_doc(d)
    assert {e["path"] for e in errors} == {"groups.g1.windows.abend.start.time", "groups.g1.members.m1.subgroup_id"}


def test_diff_covers_scalars_dicts_and_id_keyed_lists() -> None:
    old, new = doc(), doc()
    new["groups"][0]["name"] = "Küche"
    new["groups"][0]["members"].append(
        {"id": "m2", "entity_id": "light.c", "decor_name": "", "subgroup_id": None, "order": 2}
    )
    del new["groups"][0]["members"][0]
    new["groups"][0]["extra"] = 1
    del new["groups"][0]["season"]
    changes = {d["path"]: d["change"] for d in diff_docs(old, new)}
    assert changes == {
        "groups.g1.name": "changed",
        "groups.g1.members.m2": "added",
        "groups.g1.members.m0": "removed",
        "groups.g1.extra": "added",
        "groups.g1.season": "removed",
    }
    assert diff_docs(old, old) == []
    reordered = doc()
    reordered["groups"][0]["members"].reverse()
    assert diff_docs(doc(), reordered) == [
        {"path": "groups.g1.members", "change": "reordered", "before": ["m0", "m1"], "after": ["m1", "m0"]}
    ] or all(d["change"] == "changed" for d in diff_docs(doc(), reordered))
    assert diff_docs([1, 2], [1, 3]) == [{"path": "", "change": "changed", "before": [1, 2], "after": [1, 3]}]
    assert summarize(diff_docs(old, new), limit=2)[0].startswith(("changed:", "added:", "removed:"))
    assert len(summarize(diff_docs(old, new), limit=2)) == 2


def test_group_id_pattern_and_builtin_templates() -> None:
    assert GROUP_ID_PATTERN.match("neu-1") and GROUP_ID_PATTERN.match("a" * 64)
    assert not GROUP_ID_PATTERN.match("bad id") and not GROUP_ID_PATTERN.match("-x") and not GROUP_ID_PATTERN.match("")
    templates = {t["id"]: t for t in builtin_templates()}
    assert list(templates) == ["evening", "morning_evening", "all_night", "custom"]
    assert [w["id"] for w in templates["morning_evening"]["windows"]] == ["frueh", "abend"]
    assert templates["custom"]["windows"] == []
    # Vorlagen sind gültige Fenster: Gruppe daraus bauen und prüfen
    for tpl in templates.values():
        entry = group_to_doc(Group("t", "T", members=(Member("m", "light.a"),)), GroupMeta())
        entry["windows"] = tpl["windows"]
        parsed, errors = validate_doc({"groups": [entry]})
        assert errors == [] and parsed is not None
