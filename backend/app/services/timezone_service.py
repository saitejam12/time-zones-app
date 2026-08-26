"""Offset-to-city table computed from system IANA tzdata.

The table groups every tracked city by the UTC offset its timezone actually
observes at a given instant, using ``zoneinfo`` -- the standard library's
binding to the operating system's IANA tzdata -- rather than any hard-coded
table of DST start/end dates or offset values. Patching the OS tzdata package
is therefore the only maintenance this ever needs (US-015).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from importlib import metadata
from pathlib import Path
from zoneinfo import ZoneInfo

logger = logging.getLogger(__name__)

# City name mapped to the IANA zone whose rules govern it. This is a mapping
# from a city to a zone *identifier* that tzdata already knows about -- it is
# not a mapping from a city to an offset, and no offset or DST date appears
# anywhere in it. The offset for each city is resolved fresh, from tzdata,
# for whatever instant is requested.
CITY_ZONES: dict[str, str] = {
    "London": "Europe/London",
    "Dublin": "Europe/Dublin",
    "Lisbon": "Europe/Lisbon",
    "Paris": "Europe/Paris",
    "Berlin": "Europe/Berlin",
    "Athens": "Europe/Athens",
    "Cairo": "Africa/Cairo",
    "Johannesburg": "Africa/Johannesburg",
    "Nairobi": "Africa/Nairobi",
    "Moscow": "Europe/Moscow",
    "Dubai": "Asia/Dubai",
    "Karachi": "Asia/Karachi",
    "Mumbai": "Asia/Kolkata",
    "Kathmandu": "Asia/Kathmandu",
    "Dhaka": "Asia/Dhaka",
    "Bangkok": "Asia/Bangkok",
    "Singapore": "Asia/Singapore",
    "Hong Kong": "Asia/Hong_Kong",
    "Shanghai": "Asia/Shanghai",
    "Tokyo": "Asia/Tokyo",
    "Seoul": "Asia/Seoul",
    "Adelaide": "Australia/Adelaide",
    "Perth": "Australia/Perth",
    "Sydney": "Australia/Sydney",
    "Lord Howe Island": "Australia/Lord_Howe",
    "Auckland": "Pacific/Auckland",
    "Chatham Islands": "Pacific/Chatham",
    "Honolulu": "Pacific/Honolulu",
    "Anchorage": "America/Anchorage",
    "Los Angeles": "America/Los_Angeles",
    "Denver": "America/Denver",
    "Chicago": "America/Chicago",
    "New York": "America/New_York",
    "Sao Paulo": "America/Sao_Paulo",
    "Buenos Aires": "America/Argentina/Buenos_Aires",
    "St John's": "America/St_Johns",
    "Reykjavik": "Atlantic/Reykjavik",
}


@dataclass(frozen=True)
class CityOffset:
    """A single city as tzdata resolves it for one instant."""

    name: str
    timezone: str
    utc_offset_seconds: int
    utc_offset_label: str
    abbreviation: str
    is_dst: bool


@dataclass(frozen=True)
class OffsetGroup:
    """Every tracked city that shares a UTC offset at the requested instant."""

    utc_offset_seconds: int
    utc_offset_label: str
    cities: list[CityOffset]


def _offset_label(seconds: int) -> str:
    """Render a signed offset in seconds as ``+HH:MM`` / ``-HH:MM``."""
    sign = "+" if seconds >= 0 else "-"
    minutes_total = abs(seconds) // 60
    hours, minutes = divmod(minutes_total, 60)
    return f"{sign}{hours:02d}:{minutes:02d}"


def resolve_city(name: str, zone_key: str, instant: datetime) -> CityOffset:
    """Resolve one city's offset and DST status from tzdata at ``instant``.

    All offset and DST determination happens inside ``zoneinfo``, which reads
    the operating system's IANA tzdata; nothing here encodes a transition
    date or an offset value for any region.
    """
    zone = ZoneInfo(zone_key)
    localized = instant.astimezone(zone)
    utc_offset = localized.utcoffset()
    if utc_offset is None:  # pragma: no cover -- zoneinfo always returns one
        raise ValueError(f"tzdata returned no offset for {zone_key} at {instant.isoformat()}")
    seconds = int(utc_offset.total_seconds())
    return CityOffset(
        name=name,
        timezone=zone_key,
        utc_offset_seconds=seconds,
        utc_offset_label=_offset_label(seconds),
        abbreviation=localized.tzname() or "",
        is_dst=bool(localized.dst()),
    )


def build_offset_table(instant: datetime | None = None) -> tuple[datetime, list[OffsetGroup]]:
    """Group every tracked city by the UTC offset tzdata assigns it.

    Grouping is only ever done by folding cities that have each already been
    resolved against tzdata for ``instant`` -- there is no separate
    offset-to-city table elsewhere for this to fall out of sync with. Pass an
    explicit ``instant`` to evaluate the table at a specific moment (for
    example, either side of a DST transition); omit it to use now.
    """
    resolved_instant = instant if instant is not None else datetime.now(tz=timezone.utc)
    if resolved_instant.tzinfo is None:
        resolved_instant = resolved_instant.replace(tzinfo=timezone.utc)

    by_offset: dict[int, list[CityOffset]] = {}
    for name, zone_key in CITY_ZONES.items():
        resolved = resolve_city(name, zone_key, resolved_instant)
        by_offset.setdefault(resolved.utc_offset_seconds, []).append(resolved)

    groups = [
        OffsetGroup(
            utc_offset_seconds=seconds,
            utc_offset_label=_offset_label(seconds),
            cities=sorted(cities, key=lambda c: c.name),
        )
        for seconds, cities in by_offset.items()
    ]
    groups.sort(key=lambda g: g.utc_offset_seconds)
    return resolved_instant, groups


def tzdata_version() -> str:
    """Best-effort IANA tzdata release string for the running system.

    Tried in order: the ``tzdata`` distribution (used when ``zoneinfo`` falls
    back to the pip-installed copy, e.g. on Windows or a minimal container),
    then the ``+VERSION`` file the system tzdata package drops next to the
    zone files on most Linux distributions. Neither of these is a rule this
    codebase encodes -- both just report which release is already installed,
    so patching the OS package is what changes the answer.
    """
    try:
        return metadata.version("tzdata")
    except metadata.PackageNotFoundError:
        pass

    version_file = Path("/usr/share/zoneinfo/+VERSION")
    try:
        return version_file.read_text().strip()
    except OSError:
        logger.warning("could not determine the installed IANA tzdata version")
        return "unknown"
