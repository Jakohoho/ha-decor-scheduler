"""Übersetzungen, Icons, Services und Manifest bleiben konsistent (ersetzt hassfest für diese Bereiche)."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest
import yaml

from custom_components.decor_scheduler.planner import GroupStatus

BASE = Path(__file__).parent.parent / "custom_components" / "decor_scheduler"


def load(name: str) -> dict[str, Any]:
    return json.loads((BASE / name).read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def keys(tree: Any, prefix: str = "") -> set[str]:
    if isinstance(tree, dict):
        return {k for key, value in tree.items() for k in keys(value, f"{prefix}{key}.")}
    return {prefix.rstrip(".")}


def placeholders(tree: Any) -> dict[str, set[str]]:
    flat: dict[str, set[str]] = {}

    def walk(node: Any, path: str) -> None:
        if isinstance(node, dict):
            for key, value in node.items():
                walk(value, f"{path}.{key}" if path else key)
        else:
            flat[path] = set(re.findall(r"\{(\w+)\}", str(node)))

    walk(tree, "")
    return flat


def test_en_and_de_have_identical_keys_and_placeholders() -> None:
    en, de = load("translations/en.json"), load("translations/de.json")
    assert keys(en) == keys(de)
    assert placeholders(en) == placeholders(de)


def test_every_status_and_translation_key_is_translated() -> None:
    en = load("translations/en.json")
    assert set(en["entity"]["sensor"]["status"]["state"]) == {s.value for s in GroupStatus}
    source = "\n".join(p.read_text(encoding="utf-8") for p in BASE.glob("*.py"))
    used_exceptions = set(re.findall(r'DecorError\(\s*"(\w+)"', source)) | set(
        re.findall(r'translation_key="(\w+)"', source)
    )
    used_exceptions |= {m for m in re.findall(r'super\(\).__init__\("(\w+)"', source)}
    missing = {
        k
        for k in used_exceptions
        if k not in en["exceptions"] and k not in {"central", "entity_missing", "member_conflict"}
    }
    assert not missing
    entity_keys = set(re.findall(r'super\(\).__init__\(runtime, "(\w+)"', source))
    translated = {k for platform in en["entity"].values() for k in platform}
    assert entity_keys <= translated
    assert "entity_missing" in en["issues"]
    assert "central" in en["device"]


def test_icons_cover_all_entities_and_services() -> None:
    icons, en = load("icons.json"), load("translations/en.json")
    for platform, entities in en["entity"].items():
        assert set(entities) <= set(icons["entity"][platform]), platform
    assert set(en["services"]) == set(icons["services"])


def test_services_yaml_matches_translations() -> None:
    services = yaml.safe_load((BASE / "services.yaml").read_text(encoding="utf-8"))
    en = load("translations/en.json")
    assert set(services) == set(en["services"])
    for name, spec in services.items():
        assert set(spec.get("fields", {})) == set(en["services"][name].get("fields", {})), name


def test_manifest_follows_hassfest_ordering_and_spec() -> None:
    manifest = load("manifest.json")
    ordered = ["domain", "name", *sorted(k for k in manifest if k not in ("domain", "name"))]
    assert list(manifest) == ordered
    assert manifest["domain"] == "decor_scheduler" and manifest["single_config_entry"] is True
    assert manifest["integration_type"] == "service" and manifest["iot_class"] == "calculated"
    assert manifest["after_dependencies"] == ["logbook"] and "version" in manifest and "issue_tracker" in manifest


def test_no_forbidden_constructs_in_integration() -> None:
    """Spezifikation 13: keine ha-*-Elemente, keine privaten HA-Helfer (Unterstrich-Importe)."""
    source = "\n".join(p.read_text(encoding="utf-8") for p in BASE.glob("*.py"))
    assert "<ha-" not in source
    assert not re.findall(r"from homeassistant[\w.]* import _\w+", source)
    assert "ZoneInfo(" not in source  # liest unter Umständen im Event-Loop von der Platte; HA hält die Zeitzone bereit
    assert "DOMAIN" in source and "decor_scheduler" in source


@pytest.mark.parametrize("name", ["en", "de"])
def test_translations_are_fully_written_out(name: str) -> None:
    assert "[%key:" not in (BASE / f"translations/{name}.json").read_text(encoding="utf-8")


LANGS = sorted(p.stem for p in (BASE / "translations").glob("*.json") if p.stem != "en")


@pytest.mark.parametrize("lang", LANGS)
def test_every_language_has_keys_and_placeholders_of_en(lang: str) -> None:
    """Spezifikation 9: ausgeschrieben (keine [%key%]-Referenzen), Schlüssel und Platzhalter wie en, nichts leer."""
    en, tr = load("translations/en.json"), load(f"translations/{lang}.json")
    assert keys(tr) == keys(en)
    assert placeholders(tr) == placeholders(en)
    flat: dict[str, str] = {}

    def walk(node: Any, path: str) -> None:
        if isinstance(node, dict):
            for key, value in node.items():
                walk(value, f"{path}.{key}" if path else key)
        else:
            flat[path] = str(node)

    walk(tr, "")
    assert all(v.strip() and "[%key:" not in v for v in flat.values())
