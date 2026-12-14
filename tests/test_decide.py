"""Prüfkette 5.2: jede Stufe, Vorrang, Gründe."""

from __future__ import annotations

from datetime import timedelta

import pytest

from custom_components.decor_scheduler.dates import FixedDate, Season
from custom_components.decor_scheduler.model import (
    Group,
    Member,
    Override,
    Subgroup,
    Temporary,
)
from custom_components.decor_scheduler.planner import Decision, MemberInputs, PlanContext, decide
from tests.conftest import L, ctx_of, dhm, flat_sun, ft, members, sun, win

ABEND = win("abend", sun("sunset", -30), ft(1), next_day=True)  # flat sun: 15:30 → 01:00 Folgetag
FRUEH = win("frueh", ft(5), sun("sunrise", 30))  # 05:00 → 08:30


def stube(**kwargs: object) -> Group:
    kwargs.setdefault("windows", (ABEND,))
    kwargs.setdefault("members", members("switch.a"))
    return Group("g1", "Stube", **kwargs)  # type: ignore[arg-type]


def at(hour: int, minute: int = 0, day: int = 10):  # type: ignore[no-untyped-def]
    return L(2026, 12, day, hour, minute)


def dec(group: Group, now, ctx: PlanContext, member: str = "m0", **inputs: object) -> Decision:  # type: ignore[no-untyped-def]
    return decide(group, member, now, ctx, MemberInputs(**inputs))  # type: ignore[arg-type]


def reason(d: Decision) -> str:
    return dict(d.extra).get("reason", "")


# --- 1 fehlt ------------------------------------------------------------------


def test_stage1_missing_device(flat_ctx: PlanContext) -> None:
    assert dec(stube(), at(20), flat_ctx, exists=False) == Decision(None, 1, "missing")
    assert dec(stube(), at(20), flat_ctx, member="gibtsnicht").code == "missing"


def test_stage1_beats_temporary_and_override(flat_ctx: PlanContext) -> None:
    temp = Temporary(True, at(23))
    assert dec(stube(), at(20), flat_ctx, exists=False, temporary=temp).stage == 1


# --- 2 Vorübergehend ----------------------------------------------------------


def test_stage2_temporary_on_outside_window(flat_ctx: PlanContext) -> None:
    d = dec(stube(), at(12), flat_ctx, temporary=Temporary(True, at(13)))
    assert (d.target, d.stage, d.code, d.until) == (True, 2, "temporary", at(13))


def test_stage2_temporary_off_inside_window(flat_ctx: PlanContext) -> None:
    d = dec(stube(), at(20), flat_ctx, temporary=Temporary(False, at(21)))
    assert (d.target, d.stage) == (False, 2)


def test_stage2_expiry_falls_back_to_plan(flat_ctx: PlanContext) -> None:
    temp = Temporary(False, at(21))
    assert dec(stube(), at(20, 59), flat_ctx, temporary=temp).code == "temporary"
    assert dec(stube(), at(21), flat_ctx, temporary=temp).code == "on_schedule"  # until exklusiv


@pytest.mark.parametrize(
    "group",
    [
        stube(automation_enabled=False),
        stube(paused_until=at(23)),
        stube(season=Season(FixedDate(6, 1), FixedDate(8, 31))),
        stube(
            subgroups=(Subgroup("s1", automation_enabled=False),), members=(Member("m0", "switch.a", subgroup_id="s1"),)
        ),
    ],
    ids=["automation_aus", "pause_mit_ablauf", "ausserhalb_saison", "untergruppe_aus"],
)
def test_stage2_temporary_works_when_not_controlled(group: Group, flat_ctx: PlanContext) -> None:
    d = dec(group, at(20), flat_ctx, temporary=Temporary(True, at(22)))
    assert (d.target, d.stage) == (True, 2)


def test_stage2_temporary_works_with_master_off(flat_ctx: PlanContext) -> None:
    assert dec(stube(), at(20), flat_ctx, master_enabled=False, temporary=Temporary(False, at(22))).stage == 2


def test_stage2_beats_manual(flat_ctx: PlanContext) -> None:
    ov = Override(True, at(19), at(23, 59))
    d = dec(stube(), at(20), flat_ctx, override=ov, temporary=Temporary(False, at(22)))
    assert (d.target, d.stage) == (False, 2)


# --- 3 nicht gesteuert --------------------------------------------------------


def test_stage3_master_off(flat_ctx: PlanContext) -> None:
    d = dec(stube(), at(20), flat_ctx, master_enabled=False)
    assert (d.target, d.stage, reason(d)) == (None, 3, "master_off")


def test_stage3_group_automation_off(flat_ctx: PlanContext) -> None:
    d = dec(stube(automation_enabled=False), at(20), flat_ctx)
    assert (d.target, d.stage, reason(d)) == (None, 3, "paused")


def test_stage3_pause_with_expiry(flat_ctx: PlanContext) -> None:
    group = stube(paused_until=at(23))
    d = dec(group, at(20), flat_ctx)
    assert (d.target, reason(d), d.until) == (None, "paused_until", at(23))
    assert dec(group, at(23), flat_ctx).code == "on_schedule"  # Ablauf: gesteuert, im Fenster → an
    assert dec(group, at(23, 1), flat_ctx).target is True


def test_stage3_subgroup_pause_only_affects_that_subgroup(flat_ctx: PlanContext) -> None:
    group = stube(
        subgroups=(Subgroup("s1", automation_enabled=False),),
        members=(Member("m0", "switch.a"), Member("m1", "switch.b", subgroup_id="s1")),
    )
    assert dec(group, at(20), flat_ctx, member="m0").target is True
    d = dec(group, at(20), flat_ctx, member="m1")
    assert (d.target, reason(d)) == (None, "subgroup_paused")


def test_stage3_group_pause_pauses_all_subgroups_and_and_semantics(flat_ctx: PlanContext) -> None:
    """G6: Gruppe aus → auch Untergruppen pausiert (UND), egal wie der eigene Schalter steht."""
    group = stube(
        automation_enabled=False,
        subgroups=(Subgroup("s1", automation_enabled=True),),
        members=(Member("m1", "switch.b", subgroup_id="s1"),),
    )
    assert dec(group, at(20), flat_ctx, member="m1").target is None


def test_stage3_priority_master_before_group_before_season(flat_ctx: PlanContext) -> None:
    group = stube(automation_enabled=False, season=Season(FixedDate(6, 1), FixedDate(8, 31)))
    assert reason(dec(group, at(20), flat_ctx, master_enabled=False)) == "master_off"
    assert reason(dec(group, at(20), flat_ctx)) == "paused"


def test_stage3_off_season_reports_next_phase_start(flat_ctx: PlanContext) -> None:
    group = stube(season=Season(FixedDate(6, 1), FixedDate(8, 31)))
    d = dec(group, at(20), flat_ctx)
    assert (d.target, d.stage, reason(d)) == (None, 3, "off_season")
    assert dhm(d.until) == "01.06. 15:30"  # Fensterbeginn am ersten Saisontag, nicht Mitternacht


def test_stage3_not_controlled_discards_manual_override(flat_ctx: PlanContext) -> None:
    ov = Override(True, at(19), at(23))
    assert dec(stube(automation_enabled=False), at(20), flat_ctx, override=ov).stage == 3


def test_stage3_never_sends_in_off_season_even_for_overrides_and_presence(flat_ctx: PlanContext) -> None:
    group = stube(season=Season(FixedDate(6, 1), FixedDate(8, 31)))
    ov = Override(True, at(19), at(23))
    assert dec(group, at(20), flat_ctx, override=ov).target is None


# --- Saisonphase --------------------------------------------------------------


def test_season_phase_runs_from_first_window_start_to_last_window_end(flat_ctx: PlanContext) -> None:
    winter = Season(FixedDate(12, 1), FixedDate(2, 28))
    group = stube(season=winter)
    out = lambda day, h, m=0, month=12: dec(group, L(2026 if month == 12 else 2027, month, day, h, m), flat_ctx).stage  # noqa: E731
    assert out(30, 23, month=11) == 3  # 30.11. – vor der Saison
    assert out(1, 10) == 3  # 1.12. vormittags: Fenster beginnt erst 15:30
    assert out(1, 15, 29) == 3
    assert out(1, 15, 30) == 8  # Beginn des ersten Fensters
    # 28.02.2027: letztes Fenster 15:30 → 01.03. 01:00
    assert dec(group, L(2027, 3, 1, 0, 59), flat_ctx).stage == 8
    assert dec(group, L(2027, 3, 1, 1, 0), flat_ctx).stage == 3  # ausgeführtes Ende des letzten Fensters
    assert dec(group, L(2027, 3, 1, 12, 0), flat_ctx).stage == 3


def test_season_phase_covers_window_after_midnight_of_last_day(flat_ctx: PlanContext) -> None:
    group = stube(season=Season(FixedDate(12, 10), FixedDate(12, 10)))
    assert dec(group, at(0, 30, 11), flat_ctx).target is True  # Fenster des 10.12. läuft bis 11.12. 01:00
    assert dec(group, at(1, 0, 11), flat_ctx).stage == 3


# --- 4 Handbetrieb ------------------------------------------------------------


def test_stage4_manual_on_outside_window(flat_ctx: PlanContext) -> None:
    ov = Override(True, at(2, 0, 11), at(8, 30, 11), source="Haus B, in Home Assistant")
    d = dec(stube(), at(3, 0, 11), flat_ctx, override=ov)
    assert (d.target, d.stage, d.code, d.until) == (True, 4, "manual", at(8, 30, 11))
    assert dict(d.extra)["source"] == "Haus B, in Home Assistant"


def test_stage4_manual_off_inside_window_survives_until_end(flat_ctx: PlanContext) -> None:
    """D1: Haus B schaltet um 22:00 aus; bis zum Fensterende bleibt es aus, danach gilt wieder der Plan."""
    ov = Override(False, at(22), at(1, 0, 11))
    assert dec(stube(), at(23), flat_ctx, override=ov).target is False
    after = dec(stube(), at(1, 0, 11), flat_ctx, override=ov)
    assert (after.stage, after.target) == (5, False)  # Override abgelaufen, Fenster zu


def test_stage4_expires_at_until_and_after_48h(flat_ctx: PlanContext) -> None:
    ov = Override(True, at(12), at(12, 30))
    assert dec(stube(), at(12, 29), flat_ctx, override=ov).stage == 4
    assert dec(stube(), at(12, 30), flat_ctx, override=ov).stage == 5
    long = Override(False, at(20), at(20) + timedelta(days=5))
    assert dec(stube(), at(20) + timedelta(hours=47, minutes=59), flat_ctx, override=long).stage == 4
    assert dec(stube(), at(20) + timedelta(hours=48), flat_ctx, override=long).stage != 4


def test_stage4_beats_window_and_presence(flat_ctx: PlanContext) -> None:
    ov = Override(True, at(12), at(23, 59))
    assert dec(stube(), at(12, 30), flat_ctx, override=ov).target is True  # außerhalb des Fensters


# --- 5 Zeitfenster ------------------------------------------------------------


def test_stage5_window_edges_start_inclusive_end_exclusive(flat_ctx: PlanContext) -> None:
    assert dec(stube(), at(15, 29, 10), flat_ctx).target is False
    assert dec(stube(), at(15, 30), flat_ctx).target is True
    assert dec(stube(), at(0, 59, 11), flat_ctx).target is True
    d = dec(stube(), at(1, 0, 11), flat_ctx)
    assert (d.target, d.stage, d.code) == (False, 5, "schedule")


def test_stage5_on_schedule_reports_window_end(flat_ctx: PlanContext) -> None:
    d = dec(stube(), at(20), flat_ctx)
    assert (d.target, d.stage, d.code, d.until) == (True, 8, "on_schedule", at(1, 0, 11))


def test_stage5_window_continues_after_midnight_from_previous_day(flat_ctx: PlanContext) -> None:
    assert dec(stube(), at(0, 30, 10), flat_ctx).target is True  # Fenster des 9.12.


def test_stage5_not_today_weekday_with_reason(flat_ctx: PlanContext) -> None:
    group = stube(windows=(win("w", ft(16), ft(22), weekdays=frozenset({0})),))  # nur Montag; 10.12. = Donnerstag
    d = dec(group, at(20), flat_ctx)
    assert (d.target, d.stage, d.code) == (False, 5, "not_today")
    assert dict(d.extra) == {"w": "weekday"}


def test_stage5_not_today_when_window_is_empty(flat_ctx: PlanContext) -> None:
    group = stube(windows=(win("w", ft(5), sun("sunrise", -240)),))  # Ende 04:00 vor Beginn 05:00
    d = dec(group, at(20), flat_ctx)
    assert (d.code, dict(d.extra)) == ("not_today", {"w": "window_empty"})


def test_stage5_schedule_when_todays_window_is_over(flat_ctx: PlanContext) -> None:
    group = stube(windows=(win("w", ft(16), ft(18)),))
    assert dec(group, at(20), flat_ctx).code == "schedule"
    assert dec(group, at(12), flat_ctx).code == "schedule"


def test_stage5_excluded_window_for_subgroup(flat_ctx: PlanContext) -> None:
    group = stube(
        windows=(ABEND, FRUEH),
        subgroups=(Subgroup("s1", excluded_windows=frozenset({"frueh"})),),
        members=(Member("m0", "switch.a"), Member("m1", "switch.b", subgroup_id="s1")),
    )
    assert dec(group, at(6), flat_ctx, member="m0").target is True
    d = dec(group, at(6), flat_ctx, member="m1")
    assert (d.target, d.stage, d.code) == (False, 5, "window_excluded")
    assert dec(group, at(20), flat_ctx, member="m1").target is True


# --- 6 Untergruppe früher aus -------------------------------------------------


def test_stage6_subgroup_early_end(flat_ctx: PlanContext) -> None:
    group = stube(
        subgroups=(Subgroup("s1", early_end={"abend": ft(23)}),),
        members=(Member("m0", "switch.a"), Member("m1", "switch.b", subgroup_id="s1")),
    )
    assert dec(group, at(22, 59), flat_ctx, member="m1").target is True
    d = dec(group, at(23), flat_ctx, member="m1")
    assert (d.target, d.stage, d.code, d.until) == (False, 6, "early_end", at(1, 0, 11))
    assert dec(group, at(23), flat_ctx, member="m0").target is True  # Hauptteil unberührt bis 01:00
    assert dec(group, at(1, 0, 11), flat_ctx, member="m1").stage == 5  # nach Gruppenende nur noch Zeitplan


def test_stage6_manual_on_after_early_end_is_respected(flat_ctx: PlanContext) -> None:
    group = stube(
        subgroups=(Subgroup("s1", early_end={"abend": ft(23)}),),
        members=(Member("m1", "switch.b", subgroup_id="s1"),),
    )
    ov = Override(True, at(23, 30), at(1, 0, 11))
    assert dec(group, at(23, 45), flat_ctx, member="m1", override=ov).stage == 4


# --- Zusammenspiel Vorrang -----------------------------------------------------


def test_priority_order_full_chain(flat_ctx: PlanContext) -> None:
    group = stube()
    base = at(20)
    ov = Override(False, at(19), at(23))
    temp = Temporary(True, at(21))
    assert dec(group, base, flat_ctx, exists=False, override=ov, temporary=temp).stage == 1
    assert dec(group, base, flat_ctx, override=ov, temporary=temp).stage == 2
    assert dec(group, base, flat_ctx, override=ov).stage == 4
    assert dec(group, base, flat_ctx).stage == 8


def test_decision_is_pure(flat_ctx: PlanContext) -> None:
    group = stube()
    assert dec(group, at(20), flat_ctx) == dec(group, at(20), flat_ctx)


def test_different_sun_changes_start(flat_ctx: PlanContext) -> None:
    late = ctx_of(flat_sun(set_=(18, 0)))
    assert dec(stube(), at(16), late).target is False
    assert dec(stube(), at(17, 30), late).target is True
    assert dec(stube(), at(16), flat_ctx).target is True


def test_sun_missing_gives_no_window_not_an_error() -> None:
    from tests.conftest import no_sun

    ctx = ctx_of(no_sun)
    d = decide(stube(), "m0", at(20), ctx)
    assert (d.target, d.code) == (False, "not_today")
    assert dict(d.extra) == {"abend": "sun_event_missing"}
    fixed = stube(windows=(win("w", ft(16), ft(22)),))
    assert decide(fixed, "m0", at(20), ctx).target is True
