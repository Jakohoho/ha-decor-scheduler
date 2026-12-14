"""Fenster, Vereinigung, Untergruppen-Grenzen (Spezifikation 4.3, 4.5, 5.6)."""

from __future__ import annotations

from datetime import date, time, timedelta

from custom_components.decor_scheduler.model import (
    BeforeEnd,
    EdgeSpec,
    FixedTime,
    Group,
    Interval,
    Order,
    Pattern,
    StepPattern,
    Subgroup,
    SunTime,
)
from custom_components.decor_scheduler.planner import (
    PlanContext,
    part_spans,
    plan_day_windows,
    resolve_window,
)
from tests.conftest import (
    TZ,
    L,
    ctx_of,
    dhm,
    flat_sun,
    from_hm_sun,
    ft,
    hm,
    members,
    no_sun,
    simple_group,
    sun,
    win,
)

D = date(2026, 12, 10)


def one(group: Group, ctx: PlanContext, day: date = D, index: int = 0):  # type: ignore[no-untyped-def]
    return resolve_window(group, group.windows[index], day, ctx)


def test_fixed_window_same_day(flat_ctx: PlanContext) -> None:
    rw = one(simple_group((win("w", ft(17), ft(22)),)), flat_ctx)
    assert (rw.skipped, hm(rw.start), hm(rw.end)) == (None, "17:00", "22:00")


def test_window_over_midnight_needs_flag(flat_ctx: PlanContext) -> None:
    flagged = one(simple_group((win("w", ft(17), ft(1), next_day=True),)), flat_ctx)
    assert (dhm(flagged.start), dhm(flagged.end)) == ("10.12. 17:00", "11.12. 01:00")
    unflagged = one(simple_group((win("w", ft(17), ft(1)),)), flat_ctx)
    assert unflagged.skipped == "window_empty"  # nie still als Folgetag umdeuten
    assert unflagged.start is None


def test_end_equal_start_is_empty_and_has_no_minimum_duration(flat_ctx: PlanContext) -> None:
    assert one(simple_group((win("w", ft(17), ft(17)),)), flat_ctx).skipped == "window_empty"
    short = one(simple_group((win("w", ft(17, 0), ft(17, 1)),)), flat_ctx)
    assert short.skipped is None
    assert short.end - short.start == timedelta(minutes=1)  # type: ignore[operator]


def test_next_day_with_end_before_start_is_invalid_when_longer_than_24h(flat_ctx: PlanContext) -> None:
    # 17:00 → 18:00 Folgetag = 25 h
    rw = one(simple_group((win("w", ft(17), ft(18), next_day=True),)), flat_ctx)
    assert rw.skipped == "window_too_long"
    exactly = one(simple_group((win("w", ft(17), ft(17), next_day=True),)), flat_ctx)
    assert exactly.skipped is None
    assert exactly.end - exactly.start == timedelta(hours=24)  # type: ignore[operator]


def test_morning_window_dropped_when_sunrise_before_start() -> None:
    """05:00 → Sonnenaufgang +30 entfällt, wenn der Aufgang davor liegt (Gegenbeispiel zur Heuristik)."""
    ctx = ctx_of(flat_sun(rise=(4, 0)))
    rw = one(simple_group((win("w", ft(5), sun("sunrise", 30)),)), ctx)
    assert rw.skipped == "window_empty"


def test_evening_window_not_turned_into_24h_window_in_june() -> None:
    """Sonnenuntergang −30 → 21:00 im Juni (Untergang 21:18): entfällt, wird nicht 24 h lang."""
    ctx = ctx_of(flat_sun(set_=(21, 48)))
    rw = one(simple_group((win("w", sun("sunset", -30), ft(21)),)), ctx)
    assert rw.skipped == "window_empty"


def test_sun_window_uses_next_day_for_end(flat_ctx: PlanContext) -> None:
    rw = one(simple_group((win("w", sun("sunset", -30), sun("sunrise", 30), next_day=True),)), flat_ctx)
    assert (dhm(rw.start), dhm(rw.end)) == ("10.12. 15:30", "11.12. 08:30")


def test_missing_sun_event_drops_window_with_reason() -> None:
    ctx = ctx_of(no_sun)
    assert one(simple_group((win("w", sun("sunset"), ft(23)),)), ctx).skipped == "sun_event_missing"
    assert one(simple_group((win("w", ft(1), sun("sunrise")),)), ctx).skipped == "sun_event_missing"
    assert one(simple_group((win("w", ft(1), ft(2)),)), ctx).skipped is None


def test_sun_missing_on_next_day_only() -> None:
    only_today = from_hm_sun({date(2026, 6, 21): ((4, 0), (21, 0))})
    ctx = ctx_of(only_today)
    group = simple_group((win("w", sun("sunset"), sun("sunrise"), next_day=True),))
    assert one(group, ctx, date(2026, 6, 21)).skipped == "sun_event_missing"


def test_clamps_not_before_not_after(flat_ctx: PlanContext) -> None:
    start = EdgeSpec(SunTime("sunset", -30), not_before=time(16, 0))  # 15:30 → 16:00
    end = EdgeSpec(FixedTime(time(23, 0)), not_after=time(22, 30))
    rw = one(simple_group((win("w", start, end),)), flat_ctx)
    assert (hm(rw.start), hm(rw.end)) == ("16:00", "22:30")


def test_weekdays_belong_to_start_date(flat_ctx: PlanContext) -> None:
    """C1: Freitag 16:00 → Samstag 01:00 gehört zum Freitag (Mo–Fr)."""
    group = simple_group((win("w", ft(16), ft(1), next_day=True, weekdays=frozenset(range(5))),))
    friday, saturday = date(2026, 12, 11), date(2026, 12, 12)
    assert friday.weekday() == 4
    rw_fri = one(group, flat_ctx, friday)
    assert (dhm(rw_fri.start), dhm(rw_fri.end)) == ("11.12. 16:00", "12.12. 01:00")
    assert one(group, flat_ctx, saturday).skipped == "weekday"


def test_season_checked_per_window_start_date(flat_ctx: PlanContext) -> None:
    from custom_components.decor_scheduler.dates import FixedDate, Season

    group = simple_group((win("w", ft(16), ft(1), next_day=True),), season=Season(FixedDate(12, 1), FixedDate(12, 10)))
    last_day = one(group, flat_ctx, date(2026, 12, 10))
    assert dhm(last_day.end) == "11.12. 01:00"  # läuft in den nächsten Tag, gehört aber zum 10.12.
    assert one(group, flat_ctx, date(2026, 12, 11)).skipped == "out_of_season"
    assert one(group, flat_ctx, date(2026, 11, 30)).skipped == "out_of_season"


def test_dst_spring_night_window_is_one_hour_shorter() -> None:
    ctx = ctx_of(flat_sun())
    group = simple_group((win("w", ft(22), ft(6), next_day=True),))
    normal = one(group, ctx, date(2026, 3, 27))
    spring = one(group, ctx, date(2026, 3, 28))
    autumn = one(group, ctx, date(2026, 10, 24))
    assert normal.end - normal.start == timedelta(hours=8)  # type: ignore[operator]
    assert spring.end - spring.start == timedelta(hours=7)  # type: ignore[operator]
    assert autumn.end - autumn.start == timedelta(hours=9)  # type: ignore[operator]


def test_fixed_time_in_dst_gap_switches_at_first_valid_instant() -> None:
    ctx = ctx_of(flat_sun())
    rw = one(simple_group((win("w", ft(2, 30), ft(5)),)), ctx, date(2026, 3, 29))
    assert hm(rw.start) == "03:00"
    rw = one(simple_group((win("w", ft(2, 30), ft(5)),)), ctx, date(2026, 10, 25))
    assert rw.start == L(2026, 10, 25, 2, 30)  # erstes Vorkommen
    assert rw.start.astimezone(TZ).utcoffset() == timedelta(hours=2)  # type: ignore[union-attr]


# --- Jitter -------------------------------------------------------------------


def test_jitter_is_reproducible_bounded_and_daily() -> None:
    ctx = ctx_of(flat_sun())
    pattern = Pattern(on=StepPattern(jitter_min=10), off=StepPattern(jitter_min=10))
    group = simple_group((win("w", ft(17), ft(22)),), pattern=pattern)
    starts = set()
    for day in (D + timedelta(days=i) for i in range(30)):
        rw = one(group, ctx, day)
        assert rw.start is not None and rw.end is not None
        assert abs((rw.start - L(day.year, day.month, day.day, 17)).total_seconds()) <= 600
        assert abs((rw.end - L(day.year, day.month, day.day, 22)).total_seconds()) <= 600
        assert rw == one(group, ctx, day)  # reproduzierbar
        starts.add(rw.start - L(day.year, day.month, day.day, 17))
    assert len(starts) > 5  # täglich neu
    other_salt = PlanContext(TZ, flat_sun(), "anderes-haus")
    assert any(
        one(group, ctx, D + timedelta(days=i)).start != one(group, other_salt, D + timedelta(days=i)).start
        for i in range(10)
    )


def test_jitter_stays_inside_not_before_not_after() -> None:
    ctx = ctx_of(flat_sun())
    start = EdgeSpec(FixedTime(time(17, 0)), not_before=time(17, 0), not_after=time(17, 5))
    group = simple_group((win("w", start, ft(22)),), pattern=Pattern(on=StepPattern(jitter_min=30)))
    for i in range(60):
        rw = one(group, ctx, D + timedelta(days=i))
        assert rw.start is not None
        local_start = rw.start.astimezone(TZ)
        assert time(17, 0) <= local_start.time() <= time(17, 5)


def test_off_jitter_like_on_when_off_not_set() -> None:
    ctx = ctx_of(flat_sun())
    group = simple_group((win("w", ft(17), ft(22)),), pattern=Pattern(on=StepPattern(jitter_min=10)))
    ends = {one(group, ctx, D + timedelta(days=i)).end for i in range(20)}
    assert len(ends) > 3


# --- Vereinigung --------------------------------------------------------------


def spans_of(group: Group, ctx: PlanContext, part: str | None = None, day: date = D):  # type: ignore[no-untyped-def]
    moment = L(day.year, day.month, day.day, 12)
    return part_spans(group, part, moment, moment, ctx)


def test_overlapping_windows_are_united(flat_ctx: PlanContext) -> None:
    """C5: „abends bis 01:00“ plus „gesamte Nacht“ wirkt wie ein Fenster, um 01:00 geht nichts aus."""
    group = simple_group(
        (
            win("abend", sun("sunset", -30), ft(1), next_day=True),
            win("nacht", sun("sunset", -30), sun("sunrise", 30), next_day=True),
        )
    )
    spans = [s for s in spans_of(group, flat_ctx) if s.day == D]
    assert len(spans) == 1
    assert (dhm(spans[0].start), dhm(spans[0].end)) == ("10.12. 15:30", "11.12. 08:30")
    assert spans[0].window_ids == ("abend", "nacht")
    assert spans[0].last_id == "nacht"


def test_touching_windows_are_united_no_off_on(flat_ctx: PlanContext) -> None:
    """C6: Ende 05:00, nächster Beginn 05:00 → durchgehend an."""
    group = simple_group((win("a", ft(1), ft(5)), win("b", ft(5), ft(8))))
    spans = [s for s in spans_of(group, flat_ctx) if s.day == D]
    assert [(hm(s.start), hm(s.end)) for s in spans] == [("01:00", "08:00")]


def test_gap_between_windows_stays_a_gap(flat_ctx: PlanContext) -> None:
    group = simple_group((win("a", ft(1), ft(5)), win("b", ft(5, 1), ft(8))))
    spans = [s for s in spans_of(group, flat_ctx) if s.day == D]
    assert len(spans) == 2


def test_windows_across_days_unite_when_adjacent(flat_ctx: PlanContext) -> None:
    """Ende 00:00 Folgetag stößt an den Beginn 00:00 des nächsten Tages: ein durchgehendes Intervall."""
    group = simple_group((win("a", ft(22), ft(0), next_day=True), win("b", ft(0), ft(6))))
    spans = [s for s in spans_of(group, flat_ctx) if s.start <= L(2026, 12, 10, 23) < s.end]
    assert len(spans) == 1
    assert (dhm(spans[0].start), dhm(spans[0].end)) == ("10.12. 22:00", "11.12. 06:00")
    assert spans[0].window_ids == ("a", "b")


def test_skipped_windows_do_not_break_the_others() -> None:
    ctx = ctx_of(flat_sun(rise=(4, 0)))
    group = simple_group((win("kaputt", ft(5), sun("sunrise", 30)), win("abend", ft(17), ft(22))))
    days_windows = plan_day_windows(group, D, ctx)
    assert [(w.window_id, w.skipped) for w in days_windows] == [("kaputt", "window_empty"), ("abend", None)]


# --- Untergruppen -------------------------------------------------------------


def group_with_sub(sub: Subgroup, windows: tuple | None = None) -> Group:  # type: ignore[type-arg]
    return Group(
        "g1",
        windows=windows or (win("abend", ft(17), ft(1), next_day=True), win("frueh", ft(5), ft(8))),
        subgroups=(sub,),
        members=members("switch.haupt") + members("switch.helene", subgroup="s1", start=1),
    )


def evening(group: Group, ctx: PlanContext, part: str | None = None, start: str = "17:00"):  # type: ignore[no-untyped-def]
    """Das vereinigte Intervall des 10.12., das um ``start`` beginnt (None, wenn es keines gibt)."""
    return next((s for s in spans_of(group, ctx, part) if s.day == D and hm(s.start) == start), None)


def test_subgroup_can_deselect_windows(flat_ctx: PlanContext) -> None:
    """G4: Innen-Deko ohne Morgenfenster – die Untergruppe wählt „früh“ ab."""
    group = group_with_sub(Subgroup("s1", excluded_windows=frozenset({"frueh"})))
    main = [(hm(s.start), hm(s.end)) for s in spans_of(group, flat_ctx) if s.day == D]
    sub = [(hm(s.start), hm(s.end)) for s in spans_of(group, flat_ctx, "s1") if s.day == D]
    assert main == [("05:00", "08:00"), ("17:00", "01:00")]
    assert sub == [("17:00", "01:00")]


def test_subgroup_early_end_by_time_never_later(flat_ctx: PlanContext) -> None:
    group = group_with_sub(Subgroup("s1", early_end={"abend": ft(23)}))
    span = evening(group, flat_ctx, "s1")
    assert span is not None
    assert (hm(span.start), dhm(span.end), span.early_end) == ("17:00", "10.12. 23:00", True)
    # später als das Gruppenende: nie länger, das Gruppenende gilt
    later = group_with_sub(Subgroup("s1", early_end={"abend": ft(3)}))
    span = evening(later, flat_ctx, "s1")
    assert span is not None
    assert (dhm(span.end), span.early_end) == ("11.12. 01:00", False)


def test_subgroup_early_end_after_midnight_resolves_on_next_day(flat_ctx: PlanContext) -> None:
    group = group_with_sub(Subgroup("s1", early_end={"abend": ft(0, 30)}))
    span = evening(group, flat_ctx, "s1")
    assert span is not None
    assert dhm(span.end) == "11.12. 00:30"


def test_subgroup_early_end_by_sun_and_before_end(flat_ctx: PlanContext) -> None:
    group = group_with_sub(Subgroup("s1", early_end={"abend": EdgeSpec(SunTime("sunrise", -60))}))
    span = evening(group, flat_ctx, "s1")
    assert span is not None
    assert dhm(span.end) == "11.12. 01:00"  # Aufgang−60 = 07:00 Folgetag ist später als das Gruppenende
    group = group_with_sub(Subgroup("s1", early_end={"abend": BeforeEnd(90)}))
    span = evening(group, flat_ctx, "s1")
    assert span is not None
    assert dhm(span.end) == "10.12. 23:30"
    group = group_with_sub(
        Subgroup("s1", early_end={"abend": EdgeSpec(SunTime("sunset", 120))})
    )  # 18:00 Sonnenuntergang+120
    span = evening(group, flat_ctx, "s1")
    assert span is not None
    assert dhm(span.end) == "10.12. 18:00"


def test_subgroup_window_ending_before_group_start_is_dropped(flat_ctx: PlanContext) -> None:
    """C9: Ende der Untergruppe 15:00, Start der Gruppe 17:00 → Fenster der Untergruppe entfällt."""
    group = group_with_sub(Subgroup("s1", early_end={"abend": ft(15)}), windows=(win("abend", ft(17), ft(22)),))
    assert evening(group, flat_ctx, "s1") is None
    assert evening(group, flat_ctx) is not None  # Hauptteil unberührt


def test_subgroup_early_end_equal_start_is_dropped(flat_ctx: PlanContext) -> None:
    group = group_with_sub(Subgroup("s1", early_end={"abend": ft(17)}), windows=(win("abend", ft(17), ft(22)),))
    assert evening(group, flat_ctx, "s1") is None


def test_subgroup_union_is_applied_after_early_end(flat_ctx: PlanContext) -> None:
    """Vereinigung je Teil erst nach Abwahl und frühem Ende."""
    windows = (win("abend", ft(17), ft(5), next_day=True), win("frueh", ft(5), ft(8)))
    group = group_with_sub(Subgroup("s1"), windows=windows)
    united = evening(group, flat_ctx)
    assert united is not None
    assert (dhm(united.end), united.window_ids) == ("11.12. 08:00", ("abend", "frueh"))  # berühren sich → vereinigt
    early = group_with_sub(Subgroup("s1", early_end={"abend": ft(23)}), windows=windows)
    sub = evening(early, flat_ctx, "s1")
    assert sub is not None
    assert (dhm(sub.end), sub.window_ids) == ("10.12. 23:00", ("abend",))
    # das Morgenfenster des Folgetags bleibt davon getrennt
    assert evening(early, flat_ctx, "s1", "05:00") is not None


def test_main_part_ignores_subgroup_settings(flat_ctx: PlanContext) -> None:
    group = group_with_sub(Subgroup("s1", excluded_windows=frozenset({"abend", "frueh"})))
    assert [s for s in spans_of(group, flat_ctx, "s1")] == []
    assert len([s for s in spans_of(group, flat_ctx) if s.day == D]) >= 1


def test_pattern_dataclasses_defaults() -> None:
    pattern = Pattern()
    assert pattern.on.mode is Order.SIMULTANEOUS
    assert pattern.effective_off is pattern.on
    assert Interval.fixed(5) == Interval(5, 5)
