"""Tests for app.services.timezone_service.

Covers AC-055 (offsets and DST resolved from tzdata, no hard-coded rules),
AC-056 (a DST transition moves a city between offset rows) and AC-057 (an
offset that exists only part of the year appears exactly when it applies).
"""

from datetime import datetime, timezone

from app.services.timezone_service import (
    CITY_ZONES,
    build_offset_table,
    resolve_city,
    tzdata_version,
)


def _find_group(groups, offset_seconds: int):
    return next((g for g in groups if g.utc_offset_seconds == offset_seconds), None)


def _cities_in(group) -> set[str]:
    return {c.name for c in group.cities} if group else set()


def test_build_offset_table_groups_every_tracked_city() -> None:
    _, groups = build_offset_table(datetime(2024, 6, 1, tzinfo=timezone.utc))
    total_cities = sum(len(g.cities) for g in groups)
    assert total_cities == len(CITY_ZONES)
    # Groups are sorted ascending by offset, and each row's cities alphabetically.
    offsets = [g.utc_offset_seconds for g in groups]
    assert offsets == sorted(offsets)
    for group in groups:
        names = [c.name for c in group.cities]
        assert names == sorted(names)


def test_offset_label_matches_seconds() -> None:
    _, groups = build_offset_table(datetime(2024, 6, 1, tzinfo=timezone.utc))
    for group in groups:
        sign = "+" if group.utc_offset_seconds >= 0 else "-"
        minutes_total = abs(group.utc_offset_seconds) // 60
        hours, minutes = divmod(minutes_total, 60)
        assert group.utc_offset_label == f"{sign}{hours:02d}:{minutes:02d}"


def test_dst_transition_moves_new_york_between_offset_rows() -> None:
    # America/New_York springs forward at 07:00 UTC on 2024-03-10 (02:00
    # local standard time). This transition comes from tzdata, not from any
    # date encoded in the codebase.
    before = datetime(2024, 3, 10, 6, 59, tzinfo=timezone.utc)
    after = datetime(2024, 3, 10, 7, 1, tzinfo=timezone.utc)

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
    winter = datetime(2024, 7, 15, 0, 0, tzinfo=timezone.utc)
    summer = datetime(2024, 1, 15, 0, 0, tzinfo=timezone.utc)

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
    before = datetime.now(tz=timezone.utc)
    instant, _ = build_offset_table()
    after = datetime.now(tz=timezone.utc)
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
