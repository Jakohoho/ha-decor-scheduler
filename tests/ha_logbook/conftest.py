"""Logbuch-Test mit Recorder: ``recorder_mock`` muss vor ``hass`` angefordert werden (daher eigenes Verzeichnis)."""

from __future__ import annotations

import pytest

from tests.ha.conftest import _no_real_sleep, bench, entry, store  # noqa: F401


@pytest.fixture(autouse=True)
def _custom(recorder_mock: object, enable_custom_integrations: None) -> None:
    """Reihenfolge: Recorder zuerst, dann HA, dann Custom Integrations."""
