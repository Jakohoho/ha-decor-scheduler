"""Anwesenheit (4.6): Quellen, Modi, Z24, Untergruppen."""

from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from custom_components.decor_scheduler.model import (
    EdgeSpec,
    Group,
    Member,
    PresenceConfig,
    PresenceMode,
    Source,
    SourceKind,
    Subgroup,
    SunTime,
)
from custom_components.decor_scheduler.planner import (
    Decision,
    MemberInputs,
    PlanContext,
    decide,
    early_off_time,
    part_spans,
)
from custom_components.decor_scheduler.presence import (
    PresenceStatus,
    aggregate_presence,
    source_status,
)
from tests.conftest import L, dhm, ft, members, sun, win

P, A, U = PresenceStatus.PRESENT, PresenceStatus.ABSENT, PresenceStatus.UNKNOWN
NOW = L(2026, 12, 10, 21, 0)
PERSON = Source("person.alex", SourceKind.TRACKER)
MELDER = Source("binary_sensor.stube", SourceKind.MOTION)
HELFER = Source("input_boolean.urlaub", SourceKind.HELPER, present_when_on=False)


def ago(minutes: float) -> datetime:
    return NOW - timedelta(minutes=minutes)


# --- Quellen ------------------------------------------------------------------


def test_tracker_home_is_present_and_away_needs_10_min() -> None:
    assert source_status(PERSON, state="home", last_changed=ago(1), now=NOW) is P
    assert source_status(PERSON, state="not_home", last_changed=ago(9.9), now=NOW) is U
    assert source_status(PERSON, state="not_home", last_changed=ago(10), now=NOW) is A
    assert source_status(PERSON, state="Arbeit", last_changed=ago(60), now=NOW) is A  # Zone ≠ zu Hause
    assert source_status(PERSON, state="not_home", last_changed=None, now=NOW) is U


@pytest.mark.parametrize("state", [None, "unknown", "unavailable"])
def test_unavailable_sources_are_unknown_never_absent(state: str | None) -> None:
    for source in (PERSON, MELDER, HELFER):
        assert source_status(source, state=state, last_changed=ago(600), now=NOW) is U


def test_motion_present_while_detecting_and_absent_after_n_minutes() -> None:
    assert source_status(MELDER, state="on", last_changed=ago(500), now=NOW) is P  # dauerhaft „erkannt“
    assert source_status(MELDER, state="off", last_changed=ago(89), now=NOW) is U
    assert source_status(MELDER, state="off", last_changed=ago(90), now=NOW) is A
    short = Source("binary_sensor.x", SourceKind.MOTION, absent_after_min=45)
    assert source_status(short, state="off", last_changed=ago(44), now=NOW) is U
    assert source_status(short, state="off", last_changed=ago(45), now=NOW) is A


def test_motion_after_ha_start_needs_full_interval_without_detection() -> None:
    started = ago(30)
    assert source_status(MELDER, state="off", last_changed=ago(300), now=NOW, ha_started=started) is U
    assert source_status(MELDER, state="off", last_changed=ago(300), now=NOW, ha_started=ago(91)) is A
    assert source_status(MELDER, state="on", last_changed=ago(300), now=NOW, ha_started=started) is P


def test_helper_present_state_is_selectable() -> None:
    assert source_status(HELFER, state="on", last_changed=None, now=NOW) is A  # Urlaub an = niemand da
    assert source_status(HELFER, state="off", last_changed=None, now=NOW) is P
    normal = Source("input_boolean.da", SourceKind.HELPER)
    assert source_status(normal, state="on", last_changed=None, now=NOW) is P
    assert source_status(normal, state="off", last_changed=None, now=NOW) is A
    assert source_status(normal, state="weird", last_changed=None, now=NOW) is U


def test_aggregate_one_present_is_enough_all_absent_needed() -> None:
    assert aggregate_presence([A, P]) is P
    assert aggregate_presence([U, P]) is P
    assert aggregate_presence([A, A]) is A
    assert aggregate_presence([A, U]) is U  # unklar, nicht „niemand da“
    assert aggregate_presence([U]) is U
    assert aggregate_presence([]) is U


# --- Modus „Nur wenn jemand da ist“ --------------------------------------------


def only_present(**kwargs: object) -> Group:
    return Group(
        "g1",
        windows=(win("abend", sun("sunset", -30), ft(1), next_day=True),),
        members=members("switch.a"),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(PERSON,)),
        **kwargs,  # type: ignore[arg-type]
    )


def dec(group: Group, now: datetime, ctx: PlanContext, status: PresenceStatus, member: str = "m0") -> Decision:
    return decide(group, member, now, ctx, MemberInputs(presence=status))


def test_only_when_present_matrix(flat_ctx: PlanContext) -> None:
    group = only_present()
    assert dec(group, NOW, flat_ctx, P).target is True
    d = dec(group, NOW, flat_ctx, A)
    assert (d.target, d.stage, d.code, d.until) == (False, 7, "away", L(2026, 12, 11, 1))
    d = dec(group, NOW, flat_ctx, U)
    assert (d.target, d.notes) == (True, ("presence_unclear",))  # Plan gilt, mit Hinweis
    # außerhalb des Fensters ändert Anwesenheit nichts
    assert dec(group, L(2026, 12, 10, 12), flat_ctx, P).target is False
    assert dec(group, L(2026, 12, 10, 12), flat_ctx, A).stage == 5


def test_only_when_present_returns_when_someone_comes_back(flat_ctx: PlanContext) -> None:
    group = only_present()
    assert dec(group, NOW, flat_ctx, A).target is False
    assert dec(group, NOW + timedelta(minutes=5), flat_ctx, P).target is True


# --- Modus „Früher aus, wenn jemand da ist“ (Stern Z24) ------------------------


def z24() -> Group:
    return Group(
        "z24",
        "Stern Z24",
        windows=(win("nacht", sun("sunset", -30), sun("sunrise", 30), next_day=True),),
        members=(Member("m0", "switch.z24"),),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(22, 30), (PERSON,)),
    )


def test_z24_present_whole_evening_on_until_e(flat_ctx: PlanContext) -> None:
    g = z24()
    assert dec(g, L(2026, 12, 10, 15, 29), flat_ctx, P).target is False  # vor dem Fenster
    assert dec(g, L(2026, 12, 10, 15, 30), flat_ctx, P).target is True
    assert dec(g, L(2026, 12, 10, 22, 29), flat_ctx, P).target is True
    d = dec(g, L(2026, 12, 10, 22, 30), flat_ctx, P)
    assert (d.target, d.stage, d.code) == (False, 7, "early_off_present")
    assert d.until == L(2026, 12, 11, 8, 30)
    assert dec(g, L(2026, 12, 11, 3), flat_ctx, P).target is False  # auch nach Mitternacht


def test_z24_absent_burns_through_the_night(flat_ctx: PlanContext) -> None:
    g = z24()
    for now in (L(2026, 12, 10, 22, 30), L(2026, 12, 11, 0, 30), L(2026, 12, 11, 8, 29)):
        assert dec(g, now, flat_ctx, A).target is True
    assert dec(g, L(2026, 12, 11, 8, 30), flat_ctx, A).target is False  # Aufgang +30


def test_z24_coming_home_after_e_turns_off_leaving_turns_on(flat_ctx: PlanContext) -> None:
    g = z24()
    assert dec(g, L(2026, 12, 10, 23, 39), flat_ctx, A).target is True
    assert dec(g, L(2026, 12, 10, 23, 40), flat_ctx, P).target is False  # Heimkehr 23:40 → aus
    assert dec(g, L(2026, 12, 10, 23, 10), flat_ctx, A).target is True  # Weggehen 23:10 → an
    assert dec(g, L(2026, 12, 10, 23, 5), flat_ctx, P).target is False


def test_z24_before_e_presence_does_not_matter(flat_ctx: PlanContext) -> None:
    g = z24()
    for status in (P, A, U):
        assert dec(g, L(2026, 12, 10, 20), flat_ctx, status).target is True


def test_z24_unknown_presence_keeps_plan_in_both_modes(flat_ctx: PlanContext) -> None:
    g = z24()
    d = dec(g, L(2026, 12, 10, 23), flat_ctx, U)
    assert (d.target, d.notes) == (True, ("presence_unclear",))
    only = dec(only_present(), NOW, flat_ctx, U)
    assert only.target is True and only.notes == (
        "presence_unclear",
    )  # kein „zählt als anwesend“ im Modus Früher-aus-Sinn


def test_z24_manual_on_after_e_with_presence_stays_until_override_ends(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.model import Override

    g = z24()
    ov = Override(True, L(2026, 12, 10, 23), L(2026, 12, 11, 8, 30))
    d = decide(g, "m0", L(2026, 12, 11, 2), flat_ctx, MemberInputs(presence=P, override=ov))
    assert (d.target, d.stage) == (True, 4)  # Handbetrieb bis zum Fensterende, Rückkehr/Anwesenheit ändern nichts


def test_z24_hand_off_stays_off_when_someone_comes_back(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.model import Override

    g = z24()
    ov = Override(False, L(2026, 12, 10, 23), L(2026, 12, 11, 8, 30))
    d = decide(g, "m0", L(2026, 12, 11, 0, 30), flat_ctx, MemberInputs(presence=A, override=ov))
    assert (d.target, d.stage) == (False, 4)


def test_e_outside_all_windows_has_no_effect(flat_ctx: PlanContext) -> None:
    g = Group(
        "g",
        windows=(win("abend", ft(17), ft(21)),),
        members=(Member("m0", "switch.a"),),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(22, 30), (PERSON,)),
    )
    d = dec(g, L(2026, 12, 10, 20), flat_ctx, P)
    assert (d.target, d.notes) == (True, ("early_off_never_effective",))


def test_e_applies_only_in_windows_that_contain_it(flat_ctx: PlanContext) -> None:
    g = Group(
        "g",
        windows=(win("frueh", ft(5), ft(8)), win("abend", ft(17), ft(1), next_day=True)),
        members=(Member("m0", "switch.a"),),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(22, 30), (PERSON,)),
    )
    assert dec(g, L(2026, 12, 10, 6), flat_ctx, P).target is True  # Morgenfenster ohne E unberührt
    assert dec(g, L(2026, 12, 10, 23), flat_ctx, P).target is False
    assert dec(g, L(2026, 12, 10, 18), flat_ctx, P).target is True


def test_e_after_midnight_belongs_to_window_start_day(flat_ctx: PlanContext) -> None:
    g = Group(
        "g",
        windows=(win("abend", ft(17), ft(3), next_day=True),),
        members=(Member("m0", "switch.a"),),
        presence=PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(0, 30), (PERSON,)),
    )
    assert dec(g, L(2026, 12, 10, 23, 59), flat_ctx, P).target is True
    assert dec(g, L(2026, 12, 11, 0, 29), flat_ctx, P).target is True
    assert dec(g, L(2026, 12, 11, 0, 30), flat_ctx, P).target is False
    # die Morgenstunden des 10.12. (Fenster des 9.12.) zählen zum Fenster des Vortags
    assert dec(g, L(2026, 12, 10, 0, 30), flat_ctx, P).target is False
    assert dec(g, L(2026, 12, 10, 0, 29), flat_ctx, P).target is True


def test_e_by_sun_and_editor_info(flat_ctx: PlanContext) -> None:
    config = PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, EdgeSpec(SunTime("sunset", 360)), (PERSON,))
    g = Group(
        "g",
        windows=(win("nacht", sun("sunset", -30), sun("sunrise", 30), next_day=True),),
        members=(Member("m0", "s"),),
        presence=config,
    )
    span = next(
        sp
        for sp in part_spans(g, None, L(2026, 12, 10, 20), L(2026, 12, 10, 20), flat_ctx)
        if sp.start <= L(2026, 12, 10, 20) < sp.end
    )
    assert dhm(early_off_time(config, span, flat_ctx)) == "10.12. 22:00"
    none_cfg = PresenceConfig(PresenceMode.EARLY_OFF_WHEN_PRESENT, ft(12), (PERSON,))
    assert early_off_time(none_cfg, span, flat_ctx) is None
    assert early_off_time(PresenceConfig(), span, flat_ctx) is None


# --- Untergruppen mit eigener Anwesenheit -------------------------------------


def stube_group() -> Group:
    """Beispiel 4.5: Stube bis 01:00; Helene mit eigenem Melder, Alex mit eigenem Melder und früher aus 23:00."""
    helene = Subgroup(
        "helene",
        presence_mode="own",
        presence=PresenceConfig(
            PresenceMode.ONLY_WHEN_PRESENT, sources=(Source("binary_sensor.helene", SourceKind.MOTION),)
        ),
    )
    alex = Subgroup(
        "alex",
        presence_mode="own",
        presence=PresenceConfig(
            PresenceMode.ONLY_WHEN_PRESENT, sources=(Source("binary_sensor.alex", SourceKind.MOTION),)
        ),
        early_end={"abend": ft(23)},
    )
    keine = Subgroup("aussen", presence_mode="none")
    erbt = Subgroup("erbt")
    return Group(
        "stube",
        windows=(win("abend", ft(17), ft(1), next_day=True),),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(PERSON,)),
        subgroups=(helene, alex, keine, erbt),
        members=(
            Member("haupt", "switch.haupt"),
            Member("h", "light.helene", subgroup_id="helene"),
            Member("j", "light.alex", subgroup_id="alex"),
            Member("x", "switch.aussen", subgroup_id="aussen"),
            Member("e", "switch.erbt", subgroup_id="erbt"),
        ),
    )


def test_subgroup_presence_inherit_own_none(flat_ctx: PlanContext) -> None:
    g = stube_group()
    away = {m: dec(g, NOW, flat_ctx, A, m) for m in ("haupt", "e", "x")}
    assert away["haupt"].target is False and away["e"].target is False  # erbt die Gruppenregel
    assert away["x"].target is True  # „keine“: Zeitplan, unabhängig von der Gruppe (E8)
    # eigene Regel: der Status kommt für diese Untergruppe aus ihren eigenen Quellen
    assert dec(g, NOW, flat_ctx, P, "h").target is True
    assert dec(g, NOW, flat_ctx, A, "h").target is False


def test_subgroup_presence_does_not_extend_beyond_group_end(flat_ctx: PlanContext) -> None:
    g = stube_group()
    assert dec(g, L(2026, 12, 11, 1, 0), flat_ctx, P, "h").target is False  # Anwesenheit verlängert nie
    assert dec(g, L(2026, 12, 10, 16, 59), flat_ctx, P, "h").target is False


def test_subgroup_early_end_and_own_presence_combine(flat_ctx: PlanContext) -> None:
    g = stube_group()
    assert dec(g, L(2026, 12, 10, 22, 59), flat_ctx, P, "j").target is True
    d = dec(g, L(2026, 12, 10, 23), flat_ctx, P, "j")
    assert (d.target, d.stage) == (False, 6)  # früher aus erreicht – Anwesenheit hilft nicht
    assert dec(g, L(2026, 12, 10, 20), flat_ctx, A, "j").stage == 7


def test_own_mode_without_config_acts_like_none(flat_ctx: PlanContext) -> None:
    g = Group(
        "g",
        windows=(win("abend", ft(17), ft(22)),),
        presence=PresenceConfig(PresenceMode.ONLY_WHEN_PRESENT, sources=(PERSON,)),
        subgroups=(Subgroup("s", presence_mode="own", presence=None),),
        members=(Member("m", "switch.m", subgroup_id="s"),),
    )
    assert dec(g, NOW, flat_ctx, A, "m").target is True


def test_group_mode_none_ignores_presence(flat_ctx: PlanContext) -> None:
    g = Group("g", windows=(win("abend", ft(17), ft(22)),), members=(Member("m", "switch.m"),))
    for status in (P, A, U):
        assert dec(g, NOW, flat_ctx, status, "m").target is True
