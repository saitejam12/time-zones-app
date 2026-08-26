"""Tests for app.services.timezone_service.

Covers AC-055 (offsets and DST resolved from tzdata, no hard-coded rules),
AC-056 (a DST transition moves a city between offset rows), AC-057 (an
offset that exists only part of the year appears exactly when it applies)
and the full canonical offset table used by GET /api/time (US-006).
"""

import re
from datetime import UTC, datetime

from app.services.timezone_service import (
    CANONICAL_OFFSET_MINUTES,
    CITY_ZONES,
    PROMINENT_TIME_ZONES,
    build_full_time_table,
    build_offset_table,
    format_instant_ms,
    resolve_city,
    tzdata_version,
)


def _find_group(groups, offset_seconds: int):
    return next((g for g in groups if g.utc_offset_seconds == offset_seconds), None)


def _cities_in(group) -> set[str]:
    return {c.name for c in group.cities} if group else set()


def test_build_offset_table_groups_every_tracked_city() -> None:
    _, groups = build_offset_table(datetime(2024, 6, 1, tzinfo=UTC))
    total_cities = sum(len(g.cities) for g in groups)
    assert total_cities == len(CITY_ZONES)
    # Groups are sorted ascending by offset, and each row's cities alphabetically.
    offsets = [g.utc_offset_seconds for g in groups]
    assert offsets == sorted(offsets)
    for group in groups:
        names = [c.name for c in group.cities]
        assert names == sorted(names)


def test_offset_label_matches_seconds() -> None:
    _, groups = build_offset_table(datetime(2024, 6, 1, tzinfo=UTC))
    for group in groups:
        sign = "+" if group.utc_offset_seconds >= 0 else "-"
        minutes_total = abs(group.utc_offset_seconds) // 60
        hours, minutes = divmod(minutes_total, 60)
        assert group.utc_offset_label == f"{sign}{hours:02d}:{minutes:02d}"


def test_dst_transition_moves_new_york_between_offset_rows() -> None:
    # America/New_York springs forward at 07:00 UTC on 2024-03-10 (02:00
    # local standard time). This transition comes from tzdata, not from any
    # date encoded in the codebase.
    before = datetime(2024, 3, 10, 6, 59, tzinfo=UTC)
    after = datetime(2024, 3, 10, 7, 1, tzinfo=UTC)

    _, groups_before = build_offset_table(before)
    _, groups_after = build_offset_table(after)

    est_group = _find_group(groups_before, -5 * 3600)
    edt_group_before = _find_group(groups_before, -4 * 3600)
    assert "New York" in _cities_in(est_group)
    assert "New York" not in _cities_in(edt_group_before)

    est_group_after = _find_group(groups_after, -5 * 3600)
    edt_group_after = _find_group(groups_after, -4 * 3600)
    assert "New York" in _cities_in(edt_group_after)
    assert "New York" not in _cities_in(est_group_after)

    new_york_before = resolve_city("New York", "America/New_York", before)
    new_york_after = resolve_city("New York", "America/New_York", after)
    assert new_york_before.is_dst is False
    assert new_york_after.is_dst is True


def test_seasonal_offset_present_only_when_it_applies() -> None:
    # Lord Howe Island observes +10:30 standard time and a +11:00 DST offset;
    # no other tracked zone sits at +10:30 during the southern-hemisphere
    # winter, so that row should appear only then.
    winter = datetime(2024, 7, 15, 0, 0, tzinfo=UTC)
    summer = datetime(2024, 1, 15, 0, 0, tzinfo=UTC)

    _, winter_groups = build_offset_table(winter)
    _, summer_groups = build_offset_table(summer)

    winter_half_hour = _find_group(winter_groups, 10 * 3600 + 30 * 60)
    assert winter_half_hour is not None
    assert "Lord Howe Island" in _cities_in(winter_half_hour)

    summer_half_hour = _find_group(summer_groups, 10 * 3600 + 30 * 60)
    assert "Lord Howe Island" not in _cities_in(summer_half_hour)

    summer_eleven = _find_group(summer_groups, 11 * 3600)
    assert "Lord Howe Island" in _cities_in(summer_eleven)


def test_build_offset_table_defaults_to_now() -> None:
    before = datetime.now(tz=UTC)
    instant, _ = build_offset_table()
    after = datetime.now(tz=UTC)
    assert before <= instant <= after


def test_build_offset_table_accepts_naive_datetime_as_utc() -> None:
    naive = datetime(2024, 6, 1, 12, 0)
    instant, _ = build_offset_table(naive)
    assert instant.tzinfo is not None
    assert instant.utcoffset().total_seconds() == 0


def test_tzdata_version_returns_a_string() -> None:
    version = tzdata_version()
    assert isinstance(version, str)
    assert version


def test_dst_rule_is_read_from_tzdata_for_the_year_requested_not_hardcoded() -> None:
    """AC-055: no hard-coded DST dates -- the historical US rule change proves it.

    Through 2006, US DST ended on the last Sunday of October; from 2007
    onward (the Energy Policy Act of 2005) it ends on the first Sunday of
    November instead. 2024-era rules were in effect when this was written, so
    a table that silently applied "today's" rule to every year -- rather than
    asking tzdata for the rule that actually applied at the requested instant
    -- would get 2006 wrong: it would keep New York on DST past the last
    Sunday of October 2006 (Oct 29), all the way to the modern first-Sunday-
    of-November cutover (Nov 5, 2006). Correct, tzdata-driven resolution
    already has New York back on standard time by then.
    """
    just_after_2006_transition = datetime(2006, 10, 30, 12, 0, tzinfo=UTC)

    new_york = resolve_city("New York", "America/New_York", just_after_2006_transition)

    assert new_york.is_dst is False
    assert new_york.utc_offset_seconds == -5 * 3600

    _, groups = build_offset_table(just_after_2006_transition)
    est_group = _find_group(groups, -5 * 3600)
    edt_group = _find_group(groups, -4 * 3600)
    assert "New York" in _cities_in(est_group)
    assert "New York" not in _cities_in(edt_group)


# --- build_full_time_table / format_instant_ms (US-006) --------------------


def test_build_full_time_table_has_one_row_per_canonical_offset_in_order() -> None:
    _, rows = build_full_time_table(datetime(2024, 6, 1, tzinfo=UTC))
    assert [r.offset_minutes for r in rows] == CANONICAL_OFFSET_MINUTES


def test_build_full_time_table_row_label_matches_minutes() -> None:
    _, rows = build_full_time_table(datetime(2024, 6, 1, tzinfo=UTC))
    for row in rows:
        sign = "+" if row.offset_minutes >= 0 else "-"
        hours, minutes = divmod(abs(row.offset_minutes), 60)
        assert row.offset_label == f"UTC{sign}{hours:02d}:{minutes:02d}"


def test_build_full_time_table_uninhabited_offset_is_empty() -> None:
    _, rows = build_full_time_table(datetime(2024, 6, 1, tzinfo=UTC))
    row = next(r for r in rows if r.offset_minutes == -720)
    assert row.cities == []


def test_build_full_time_table_every_prominent_city_appears_exactly_once() -> None:
    _, rows = build_full_time_table(datetime(2024, 6, 1, tzinfo=UTC))
    all_cities = [city for row in rows for city in row.cities]
    assert sorted(all_cities) == sorted(PROMINENT_TIME_ZONES.keys())
    for row in rows:
        assert row.cities == sorted(row.cities)


def test_build_full_time_table_dst_moves_new_york_between_rows() -> None:
    before = datetime(2024, 3, 10, 6, 59, tzinfo=UTC)
    after = datetime(2024, 3, 10, 7, 1, tzinfo=UTC)

    _, rows_before = build_full_time_table(before)
    _, rows_after = build_full_time_table(after)

    row_before = next(r for r in rows_before if "New York" in r.cities)
    row_after = next(r for r in rows_after if "New York" in r.cities)
    assert row_before.offset_minutes == -5 * 60
    assert row_after.offset_minutes == -4 * 60


def test_build_full_time_table_defaults_to_now() -> None:
    before = datetime.now(tz=UTC)
    instant, _ = build_full_time_table()
    after = datetime.now(tz=UTC)
    assert before <= instant <= after


def test_format_instant_ms_matches_iso8601_with_milliseconds() -> None:
    instant = datetime(2024, 1, 2, 3, 4, 5, 678000, tzinfo=UTC)
    assert format_instant_ms(instant) == "2024-01-02T03:04:05.678Z"
    assert re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$", format_instant_ms(instant))


def test_format_instant_ms_converts_non_utc_instant() -> None:
    from datetime import timedelta, timezone

    plus_two = timezone(timedelta(hours=2))
    instant = datetime(2024, 1, 2, 5, 4, 5, 1000, tzinfo=plus_two)
    assert format_instant_ms(instant) == "2024-01-02T03:04:05.001Z"
