"""Offset-to-city table computed from system IANA tzdata.

The table groups every tracked city by the UTC offset its timezone actually
observes at a given instant, using ``zoneinfo`` -- the standard library's
binding to the operating system's IANA tzdata -- rather than any hard-coded
table of DST start/end dates or offset values. Patching the OS tzdata package
is therefore the only maintenance this ever needs (US-015).

It also builds the *full* canonical offset table -- one row per standard UTC
offset from UTC-12:00 to UTC+14:00, whether or not a tracked city currently
sits at it -- for the stateless "authoritative time" endpoint (US-006). The
canonical offsets themselves are just the fixed, well-known set of UTC
offsets in use anywhere; which tracked city (if any) currently lands in each
one is still resolved fresh from tzdata on every call.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import UTC, datetime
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

# Every standard UTC offset in use anywhere, UTC-12:00 through UTC+14:00, in
# minutes. This list is fixed arithmetic (the set of offsets ISO 8601 and
# tzdata itself allow), not a per-city rule -- it never changes with a tzdata
# release, and is what makes the table "full" regardless of which tracked
# city currently happens to sit at each one.
CANONICAL_OFFSET_MINUTES: list[int] = [
    -720,
    -660,
    -600,
    -570,
    -540,
    -480,
    -420,
    -360,
    -300,
    -240,
    -210,
    -180,
    -150,
    -120,
    -60,
    0,
    60,
    120,
    180,
    210,
    240,
    270,
    300,
    330,
    345,
    360,
    390,
    420,
    480,
    525,
    540,
    570,
    600,
    630,
    660,
    720,
    765,
    780,
    840,
]

# Prominent cities used to populate the full canonical offset table. Each
# name maps to the IANA zone that governs it -- its offset for any instant is
# resolved fresh from tzdata, exactly as for `CITY_ZONES` above -- so a row
# gains or loses a city across a DST transition rather than this table
# needing to change.
PROMINENT_TIME_ZONES: dict[str, str] = {
    "Pago Pago": "Pacific/Pago_Pago",
    "Midway Atoll": "Pacific/Midway",
    "Honolulu": "Pacific/Honolulu",
    "Papeete": "Pacific/Tahiti",
    "Rarotonga": "Pacific/Rarotonga",
    "Taiohae": "Pacific/Marquesas",
    "Rikitea": "Pacific/Gambier",
    "Anchorage": "America/Anchorage",
    "Los Angeles": "America/Los_Angeles",
    "Vancouver": "America/Vancouver",
    "Denver": "America/Denver",
    "Phoenix": "America/Phoenix",
    "Chicago": "America/Chicago",
    "Mexico City": "America/Mexico_City",
    "Guatemala City": "America/Guatemala",
    "New York": "America/New_York",
    "Bogota": "America/Bogota",
    "Lima": "America/Lima",
    "Santiago": "America/Santiago",
    "La Paz": "America/La_Paz",
    "Halifax": "America/Halifax",
    "St. John's": "America/St_Johns",
    "Sao Paulo": "America/Sao_Paulo",
    "Buenos Aires": "America/Argentina/Buenos_Aires",
    "Montevideo": "America/Montevideo",
    "Fernando de Noronha": "America/Noronha",
    "Grytviken": "Atlantic/South_Georgia",
    "Praia": "Atlantic/Cape_Verde",
    "Nuuk": "America/Nuuk",
    "Reykjavik": "Atlantic/Reykjavik",
    "Accra": "Africa/Accra",
    "Dakar": "Africa/Dakar",
    "London": "Europe/London",
    "Paris": "Europe/Paris",
    "Berlin": "Europe/Berlin",
    "Lagos": "Africa/Lagos",
    "Algiers": "Africa/Algiers",
    "Athens": "Europe/Athens",
    "Cairo": "Africa/Cairo",
    "Johannesburg": "Africa/Johannesburg",
    "Moscow": "Europe/Moscow",
    "Istanbul": "Europe/Istanbul",
    "Nairobi": "Africa/Nairobi",
    "Riyadh": "Asia/Riyadh",
    "Tehran": "Asia/Tehran",
    "Dubai": "Asia/Dubai",
    "Baku": "Asia/Baku",
    "Tbilisi": "Asia/Tbilisi",
    "Yerevan": "Asia/Yerevan",
    "Samara": "Europe/Samara",
    "Kabul": "Asia/Kabul",
    "Karachi": "Asia/Karachi",
    "Tashkent": "Asia/Tashkent",
    "Yekaterinburg": "Asia/Yekaterinburg",
    "Delhi": "Asia/Kolkata",
    "Mumbai": "Asia/Kolkata",
    "Colombo": "Asia/Colombo",
    "Kathmandu": "Asia/Kathmandu",
    "Dhaka": "Asia/Dhaka",
    "Almaty": "Asia/Almaty",
    "Omsk": "Asia/Omsk",
    "Yangon": "Asia/Yangon",
    "Bangkok": "Asia/Bangkok",
    "Jakarta": "Asia/Jakarta",
    "Ho Chi Minh City": "Asia/Ho_Chi_Minh",
    "Krasnoyarsk": "Asia/Krasnoyarsk",
    "Shanghai": "Asia/Shanghai",
    "Hong Kong": "Asia/Hong_Kong",
    "Singapore": "Asia/Singapore",
    "Perth": "Australia/Perth",
    "Eucla": "Australia/Eucla",
    "Tokyo": "Asia/Tokyo",
    "Seoul": "Asia/Seoul",
    "Yakutsk": "Asia/Yakutsk",
    "Adelaide": "Australia/Adelaide",
    "Darwin": "Australia/Darwin",
    "Sydney": "Australia/Sydney",
    "Brisbane": "Australia/Brisbane",
    "Vladivostok": "Asia/Vladivostok",
    "Lord Howe Island": "Australia/Lord_Howe",
    "Noumea": "Pacific/Noumea",
    "Honiara": "Pacific/Guadalcanal",
    "Magadan": "Asia/Magadan",
    "Auckland": "Pacific/Auckland",
    "Suva": "Pacific/Fiji",
    "Petropavlovsk-Kamchatsky": "Asia/Kamchatka",
    "Chatham Islands": "Pacific/Chatham",
    "Nuku'alofa": "Pacific/Tongatapu",
    "Apia": "Pacific/Apia",
    "Kiritimati": "Pacific/Kiritimati",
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


@dataclass(frozen=True)
class OffsetRow:
    """One row of the full canonical offset table for one instant."""

    offset_minutes: int
    offset_label: str
    cities: list[str]


def _offset_label(seconds: int) -> str:
    """Render a signed offset in seconds as ``+HH:MM`` / ``-HH:MM``."""
    sign = "+" if seconds >= 0 else "-"
    minutes_total = abs(seconds) // 60
    hours, minutes = divmod(minutes_total, 60)
    return f"{sign}{hours:02d}:{minutes:02d}"


def _canonical_offset_label(minutes: int) -> str:
    """Render a signed offset in minutes as ``UTC+HH:MM`` / ``UTC-HH:MM``."""
    sign = "+" if minutes >= 0 else "-"
    total = abs(minutes)
    hours, mins = divmod(total, 60)
    return f"UTC{sign}{hours:02d}:{mins:02d}"


def format_instant_ms(instant: datetime) -> str:
    """Render an instant as ISO-8601 UTC with millisecond precision.

    E.g. ``2024-01-01T12:00:00.123Z``. Milliseconds are truncated (not
    rounded) from whatever sub-second precision the instant carries.
    """
    as_utc = instant.astimezone(UTC)
    millis = as_utc.microsecond // 1000
    return as_utc.strftime("%Y-%m-%dT%H:%M:%S.") + f"{millis:03d}Z"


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


def _offset_minutes_for_zone(zone_key: str, instant: datetime) -> int:
    """The UTC offset, in whole minutes, that ``zone_key`` observes at ``instant``."""
    zone = ZoneInfo(zone_key)
    localized = instant.astimezone(zone)
    utc_offset = localized.utcoffset()
    if utc_offset is None:  # pragma: no cover -- zoneinfo always returns one
        raise ValueError(f"tzdata returned no offset for {zone_key} at {instant.isoformat()}")
    return int(utc_offset.total_seconds()) // 60


def build_offset_table(instant: datetime | None = None) -> tuple[datetime, list[OffsetGroup]]:
    """Group every tracked city by the UTC offset tzdata assigns it.

    Grouping is only ever done by folding cities that have each already been
    resolved against tzdata for ``instant`` -- there is no separate
    offset-to-city table elsewhere for this to fall out of sync with. Pass an
    explicit ``instant`` to evaluate the table at a specific moment (for
    example, either side of a DST transition); omit it to use now.
    """
    resolved_instant = instant if instant is not None else datetime.now(tz=UTC)
    if resolved_instant.tzinfo is None:
        resolved_instant = resolved_instant.replace(tzinfo=UTC)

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


def build_full_time_table(instant: datetime | None = None) -> tuple[datetime, list[OffsetRow]]:
    """Build the full canonical UTC offset table for ``instant`` (US-006).

    Every offset in `CANONICAL_OFFSET_MINUTES` gets exactly one row, in
    ascending order, whether or not a tracked prominent city currently sits
    at it -- an offset nothing tracks that instant simply gets an empty
    ``cities`` list. Which city (if any) lands in which row is resolved fresh
    from tzdata on every call, so a DST transition moves a city between rows
    without this table changing. Omit ``instant`` to use now; stateless
    callers (the frontend) always do.
    """
    resolved_instant = instant if instant is not None else datetime.now(tz=UTC)
    if resolved_instant.tzinfo is None:
        resolved_instant = resolved_instant.replace(tzinfo=UTC)

    by_offset: dict[int, list[str]] = {}
    for name, zone_key in PROMINENT_TIME_ZONES.items():
        minutes = _offset_minutes_for_zone(zone_key, resolved_instant)
        by_offset.setdefault(minutes, []).append(name)

    rows = [
        OffsetRow(
            offset_minutes=minutes,
            offset_label=_canonical_offset_label(minutes),
            cities=sorted(by_offset.get(minutes, [])),
        )
        for minutes in CANONICAL_OFFSET_MINUTES
    ]
    return resolved_instant, rows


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
