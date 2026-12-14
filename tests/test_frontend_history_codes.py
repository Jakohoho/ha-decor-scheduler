"""Jeder Verlaufs-Code, den das Backend schreibt, hat im Panel einen Klartext (keine Rohcodes im Verlauf).

Liest die Codes aus dem Backend-Quelltext und vergleicht mit den Listen in ``frontend/src/history-text.ts``.
Das Panel prüft seinerseits (``frontend/tests/history-text.test.ts``), dass jede Liste vollständig übersetzt ist.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).parent.parent
SRC = ROOT / "custom_components/decor_scheduler"
TS = (ROOT / "frontend/src/history-text.ts").read_text(encoding="utf-8")


def ts_list(name: str) -> set[str]:
    m = re.search(rf"export const {name} = \[(.*?)\] as const;", TS, re.S)
    assert m, name
    return set(re.findall(r'"([a-z0-9_]+)"', m.group(1)))


def backend(pattern: str) -> set[str]:
    found: set[str] = set()
    for f in SRC.glob("*.py"):
        found |= set(re.findall(pattern, f.read_text(encoding="utf-8")))
    return found


def test_all_history_kinds_known() -> None:
    kinds = backend(r'(?:_log|log_event)\(\s*now,\s*"([a-z_]+)"')
    assert kinds, "Muster findet keine Arten mehr"
    assert kinds <= ts_list("KINDS"), kinds - ts_list("KINDS")


def test_all_command_reasons_known() -> None:
    reasons = backend(r'_(?:reconcile|ensure|issue|reconcile_group)\([^()\n]*?,\s*f?"([a-z_]+)[":]')
    reasons |= {"reconcile"}  # Standardwert von _reconcile_group / _reconcile
    assert {"plan", "added", "direct"} <= reasons
    assert reasons <= ts_list("COMMAND_REASONS"), reasons - ts_list("COMMAND_REASONS")


def test_all_override_end_reasons_known() -> None:
    reasons = backend(r'candidates\.append\(\([^,]+,\s*"([a-z_0-9]+)"\)\)') | backend(
        r'\[\(since \+ MAX_OVERRIDE, "([a-z_0-9]+)"\)\]'
    )
    reasons |= backend(r'_log\(now, "override_ended", key, "([a-z_]+)"\)')
    assert {"switch_point", "dawn", "max_48h"} <= reasons
    assert reasons <= ts_list("OVERRIDE_END"), reasons - ts_list("OVERRIDE_END")


def test_all_config_actions_known() -> None:
    actions = backend(r'commit_config\("([a-z_]+)"') | backend(r'action(?:: str)? = "([a-z_]+)"')
    assert "group_create" in actions
    assert actions <= ts_list("CONFIG_ACTIONS"), actions - ts_list("CONFIG_ACTIONS")


def test_all_skip_codes_known() -> None:
    codes = backend(r'"skipped", [^,]+, "([a-z_]+)"\)') | backend(r'Decision\((?:[^,()]+,\s*){2}"([a-z_]+)"')
    codes |= backend(r'"skipped", \([^()]+\), "([a-z_]+)"\)')
    assert {"schedule", "window_excluded", "send_obsolete"} <= codes
    assert codes <= ts_list("SKIP_CODES"), codes - ts_list("SKIP_CODES")
