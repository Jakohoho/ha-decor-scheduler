"""Seitenleisten-Panel „Deko“ (nur Administratoren): statische Dateien, Registrierung, Cache-Busting."""

from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN, VERSION

PANEL_URL_PATH = "decor-scheduler"
PANEL_ELEMENT = "decor-scheduler-panel"
PANEL_ICON = "mdi:string-lights"
URL_BASE = f"/{DOMAIN}_static"
BUNDLE = "decor-scheduler-panel.js"
FRONTEND_DIR = Path(__file__).parent / "frontend"
DATA_BUNDLE_HASH = f"{DOMAIN}_bundle_hash"

# Seitenleisten-Titel in der Sprache der Installation (ein String, kein Übersetzungsschlüssel).
SIDEBAR_TITLES = {
    "de": "Deko",
    "en": "Decor",
    "fr": "Déco",
    "nl": "Deco",
    "es": "Decoración",
    "zh-Hans": "装饰",
    "it": "Decorazioni",
    "pl": "Dekoracje",
    "pt-BR": "Decoração",
    "pt": "Decoração",
    "sv": "Dekor",
}


def sidebar_title(language: str) -> str:
    """Titel zur Sprache (``de-AT`` → ``de``), sonst Englisch."""
    return SIDEBAR_TITLES.get(language) or SIDEBAR_TITLES.get(language.split("-")[0], SIDEBAR_TITLES["en"])


def _bundle_hash() -> str:
    """Kurze Prüfsumme des eingecheckten Bundles (im Executor lesen)."""
    path = FRONTEND_DIR / BUNDLE
    return hashlib.sha256(path.read_bytes()).hexdigest()[:8] if path.is_file() else "missing"


async def async_setup_panel_files(hass: HomeAssistant) -> None:
    """Einmalig in ``async_setup``: statischen Pfad anmelden und Prüfsumme berechnen."""
    hass.data[DATA_BUNDLE_HASH] = await hass.async_add_executor_job(_bundle_hash)
    await hass.http.async_register_static_paths([StaticPathConfig(URL_BASE, str(FRONTEND_DIR), cache_headers=True)])


async def async_register_panel(hass: HomeAssistant) -> None:
    """In ``async_setup_entry``: Panel nur für Administratoren, Theme-Variablen kommen direkt an (kein iframe)."""
    if PANEL_URL_PATH in hass.data.get(frontend.DATA_PANELS, {}):
        return
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=sidebar_title(hass.config.language),
        sidebar_icon=PANEL_ICON,
        module_url=f"{URL_BASE}/{BUNDLE}?v={VERSION}-{hass.data.get(DATA_BUNDLE_HASH, 'dev')}",
        embed_iframe=False,
        require_admin=True,
        config={"version": VERSION},
    )


def async_remove_panel(hass: HomeAssistant) -> None:
    """Beim Entladen: Panel wieder entfernen (ohne Warnung, falls schon weg)."""
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
