"""Panel (Schritt 4): Registrierung nur für Admins, statische Auslieferung, Cache-Busting, Entladen, Titel je Sprache,
Bundle-Hygiene (keine ha-*-Elemente) und der Vertrag zwischen Backend und Frontend (Fixture aus dem echten Backend)."""

from __future__ import annotations

import hashlib
import json
import os
import re
from pathlib import Path
from typing import Any

import pytest
from homeassistant.components import frontend
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry

from custom_components.decor_scheduler import admin
from custom_components.decor_scheduler.const import VERSION
from custom_components.decor_scheduler.model import (
    BeforeEnd,
    Group,
    Occasion,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    Subgroup,
)
from custom_components.decor_scheduler.panel import (
    BUNDLE,
    FRONTEND_DIR,
    PANEL_URL_PATH,
    SIDEBAR_TITLES,
    URL_BASE,
    sidebar_title,
)
from tests.conftest import ft, members, sun, win
from tests.ha.conftest import Bench, settle, setup
from tests.ha.wsutil import at

ROOT = Path(__file__).parent.parent.parent
FIXTURE = ROOT / "frontend" / "e2e" / "fixtures" / "backend.json"


async def test_panel_registered_for_admins_only_without_iframe(
    hass: HomeAssistant, entry: MockConfigEntry, store: Any
) -> None:
    store()
    await setup(hass, entry)
    panel = hass.data[frontend.DATA_PANELS][PANEL_URL_PATH]
    assert panel.require_admin is True  # Sichtbarkeit; die Rechte prüft jeder WS-Befehl zusätzlich
    custom = panel.config["_panel_custom"]
    assert custom["name"] == "decor-scheduler-panel" and custom["embed_iframe"] is False
    assert custom["trust_external"] is False and custom["handle_safe_area"] is False
    assert re.fullmatch(rf"{URL_BASE}/{BUNDLE}\?v={re.escape(VERSION)}-[0-9a-f]{{8}}", custom["module_url"])
    assert panel.sidebar_icon == "mdi:string-lights" and panel.sidebar_title == "Decor"  # Testinstanz: Englisch


async def test_bundle_is_served_cached_and_matches_the_cache_buster(
    hass: HomeAssistant, entry: MockConfigEntry, store: Any, hass_client: Any
) -> None:
    store()
    await setup(hass, entry)
    custom = hass.data[frontend.DATA_PANELS][PANEL_URL_PATH].config["_panel_custom"]
    client = await hass_client()
    resp = await client.get(f"{URL_BASE}/{BUNDLE}")
    assert resp.status == 200 and "javascript" in resp.headers["Content-Type"]
    assert "max-age" in resp.headers["Cache-Control"]
    body = await resp.read()
    assert custom["module_url"].endswith("-" + hashlib.sha256(body).hexdigest()[:8])
    assert (await client.get(f"{URL_BASE}/%2e%2e%2fmanifest.json")).status in (
        400,
        403,
        404,
    )  # kein Ausbruch aus dem Ordner


async def test_unload_removes_panel_and_reload_registers_again(
    hass: HomeAssistant, entry: MockConfigEntry, store: Any
) -> None:
    store()
    await setup(hass, entry)
    assert PANEL_URL_PATH in hass.data[frontend.DATA_PANELS]
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_URL_PATH not in hass.data[frontend.DATA_PANELS]
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED and PANEL_URL_PATH in hass.data[frontend.DATA_PANELS]
    assert await hass.config_entries.async_unload(entry.entry_id)  # und noch einmal sauber
    assert PANEL_URL_PATH not in hass.data[frontend.DATA_PANELS]


async def test_second_registration_does_not_raise(hass: HomeAssistant, entry: MockConfigEntry, store: Any) -> None:
    from custom_components.decor_scheduler.panel import async_register_panel

    store()
    await setup(hass, entry)
    await async_register_panel(hass)  # ValueError „Overwriting panel“ würde hier fliegen
    assert PANEL_URL_PATH in hass.data[frontend.DATA_PANELS]


def test_sidebar_title_per_language() -> None:
    assert {k: sidebar_title(k) for k in SIDEBAR_TITLES} == SIDEBAR_TITLES
    assert sidebar_title("de-AT") == "Deko" and sidebar_title("xx") == "Decor" and sidebar_title("pt-PT") == "Decoração"
    assert len(SIDEBAR_TITLES) == 11


def test_manifest_dependencies_for_the_panel() -> None:
    manifest = json.loads((ROOT / "custom_components/decor_scheduler/manifest.json").read_text())
    assert {"frontend", "http", "panel_custom"} <= set(manifest["dependencies"])


# --- Bundle-Hygiene ---------------------------------------------------------------------------------------------------


def test_bundle_is_built_and_current() -> None:
    bundle = FRONTEND_DIR / BUNDLE
    assert bundle.is_file(), "Bundle fehlt: cd frontend && npm run build"
    recorded = (FRONTEND_DIR / f"{BUNDLE}.hash").read_text().strip()
    assert recorded == hashlib.sha256(bundle.read_bytes()).hexdigest()[:8], "Bundle und Prüfsumme passen nicht zusammen"


def test_bundle_uses_no_ha_elements_and_registers_one_panel_element() -> None:
    text = (FRONTEND_DIR / BUNDLE).read_text()
    assert not re.search(r"<ha-[a-z]", text), "Das Panel darf keine ha-*-Elemente benutzen"
    assert not re.search(r"""customElements\.get\(["']ha-""", text)
    assert text.count('"decor-scheduler-panel"') >= 1
    assert "hass-toggle-menu" in text  # die eine gekapselte undokumentierte Stelle (Seitenleiste)
    assert not text.rstrip().endswith("//# sourceMappingURL=decor-scheduler-panel.js.map")  # keine Source Maps im Paket


def test_frontend_only_calls_documented_commands() -> None:
    """Jede Panel-Aktion ist ein dokumentierter WS-Befehl (Spezifikation 7); Quelle gegen docs/automation-api.md."""
    docs = (ROOT / "docs/automation-api.md").read_text()
    documented = set(re.findall(r"`decor_scheduler/([a-z_/]+)`", docs))
    src = "\n".join(p.read_text() for p in (ROOT / "frontend/src").rglob("*.ts"))
    used = set(re.findall(r'call(?:<[^>]*>)?\("([a-z_/]+)"', src)) | set(
        re.findall(r"`decor_scheduler/([a-z_/]+)`", src)
    )
    used |= {"subscribe"}  # eigener Aufruf über subscribeMessage
    used |= {f"season/{k}" for k in ("end", "start")} if "season/${kind}" in src else set()
    assert used, "keine Aufrufe gefunden"
    assert used <= documented, sorted(used - documented)


# --- Vertrag Backend ⇄ Frontend ---------------------------------------------------------------------------------------


def _scenario_groups() -> tuple[Group, Group]:
    stube = Group(
        "stube",
        "Weihnachten Stube",
        Occasion.CHRISTMAS,
        windows=(
            win("frueh", ft(5), sun("sunrise", 30)),
            win("abend", sun("sunset", -30), ft(1), next_day=True),
        ),
        members=(
            *members("light.fenster", "light.baum", "light.kette"),
            *members("light.balkon", subgroup="balkon", start=3),
        ),
        subgroups=(Subgroup("balkon", "Balkon", early_end={"abend": BeforeEnd(120)}),),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(Source("person.alex", SourceKind.TRACKER),)),
    )
    flur = Group(
        "flur",
        "Winter Flur",
        Occasion.WINTER,
        windows=(win("nacht", sun("sunset", -30), sun("sunrise", 30), next_day=True),),
        members=members("light.flur"),
        automation_enabled=False,
    )
    return stube, flur


def _named(group: Group, names: dict[str, str]) -> Group:
    from dataclasses import replace

    return replace(group, members=tuple(replace(m, decor_name=names.get(m.entity_id, "")) for m in group.members))


async def _backend_document(hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry) -> Any:
    freezer.move_to(at(12))
    bench.add("light.fenster", "light.baum", "light.kette", "light.balkon", "light.flur", "light.frei", "light.altlast")
    hass.states.async_set("person.alex", "home")
    stube, flur = _scenario_groups()
    stube = _named(
        stube, {"light.fenster": "Fenstersterne", "light.baum": "Baum Stube", "light.kette": "Lichterkette Tür"}
    )
    archived = Group(
        "alt",
        "Weihnachten 2025",
        Occasion.CHRISTMAS,
        windows=(win("a", ft(18), ft(23)),),
        members=members("light.altlast"),
    )
    store(stube, flur, archived)
    rt = await setup(hass, entry)
    await settle(hass, freezer, at(12, 1, 1))
    rt.archive_group("alt", with_devices=True)
    await settle(hass, freezer, at(16, 30))
    bench.hand("light.baum", "off")  # Handbetrieb erkennen
    bench.hass.states.async_set("light.kette", "unavailable")
    await settle(hass, freezer, at(16, 31))
    group_doc = rt.config_document()
    return {
        "state": admin.state_snapshot(rt),
        "search": {q: admin.search_devices(rt, q, 60) for q in ("", "stern", "frei")},
        "explain": admin.explain(rt, "light.fenster"),
        "explain_manual": admin.explain(rt, "light.baum"),
        "history": admin.history_list(rt, days=8, limit=1000),
        "config": group_doc,
        "validate": admin.validate_config(rt, {"version": 1, "groups": group_doc["groups"]})[0],
        "restore_check": admin.restore_check(rt, "alt"),
    }


async def test_backend_fixture_for_the_frontend_is_current(
    hass: HomeAssistant, freezer: Any, bench: Bench, store: Any, entry: MockConfigEntry
) -> None:
    """Das Frontend-E2E läuft gegen echte Backend-Antworten. Veraltet die Datei, schlägt dieser Test fehl.
    Neu erzeugen: ``UPDATE_FIXTURES=1 pytest tests/ha/test_panel.py``."""
    doc = await _backend_document(hass, freezer, bench, store, entry)
    text = json.dumps(doc, sort_keys=True, indent=1, ensure_ascii=False, default=str) + "\n"
    if os.environ.get("UPDATE_FIXTURES"):
        FIXTURE.parent.mkdir(parents=True, exist_ok=True)
        FIXTURE.write_text(text)
    assert FIXTURE.is_file(), "UPDATE_FIXTURES=1 pytest tests/ha/test_panel.py"
    assert json.loads(FIXTURE.read_text()) == json.loads(text), (
        "Fixture veraltet: UPDATE_FIXTURES=1 pytest tests/ha/test_panel.py"
    )
    # Inhaltliche Prüfung: das Szenario zeigt die Fälle, die die Oberfläche darstellen muss
    state = doc["state"]
    stube = state["groups"]["stube"]
    by_entity = {m["entity_id"]: m for m in stube["members"]}
    assert by_entity["light.baum"]["override"] is not None and by_entity["light.baum"]["decision"]["code"] == "manual"
    assert by_entity["light.kette"]["state"] == "unavailable"
    assert state["groups"]["flur"]["status"] == "paused" and list(state["archived"]) == ["alt"]
    assert doc["search"]["frei"] and doc["history"]


@pytest.mark.parametrize("path", ["state", "search", "explain", "history"])
def test_fixture_has_the_shapes_the_panel_types_describe(path: str) -> None:
    """Die TypeScript-Typen (`frontend/src/types.ts`) beschreiben genau die Schlüssel der echten Antworten."""
    if not FIXTURE.is_file():
        pytest.skip("Fixture fehlt")
    doc = json.loads(FIXTURE.read_text())
    types = (ROOT / "frontend/src/types.ts").read_text()

    def interface(name: str) -> set[str]:
        body = re.search(rf"export interface {name} \{{(.*?)\n\}}", types, re.S)
        assert body, name
        return set(re.findall(r"^\s{2}([a-z_]+)\??:", body.group(1), re.M))

    state = doc["state"]
    assert set(state) <= interface("DecorState") | {"now"}
    group = next(iter(state["groups"].values()))
    assert set(group) <= interface("GroupView")
    assert set(group["members"][0]) <= interface("MemberView")
    assert set(group["members"][0]["decision"]) <= interface("Decision")
    assert set(next(iter(state["archived"].values()))) <= interface("ArchivedView")
    if path == "search":
        assert set(doc["search"][""][0]) <= interface("SearchResult")
    if path == "explain":
        assert set(doc["explain"]) <= interface("Explain")
        assert set(doc["explain"]["chains"][0]) <= interface("ExplainChain")
    if path == "history":
        assert set(doc["history"][0]) <= interface("HistoryEntry")
