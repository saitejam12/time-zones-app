"""Business logic behind `GET /api/time`.

Computes the current UTC instant and buckets a curated set of prominent
cities into the UTC offset each currently observes, using the standard
library `zoneinfo` against the system's IANA tzdata. Nothing here is cached
or persisted: every call re-derives its result from `datetime.now(UTC)`, so
two calls issued a second apart can legitimately disagree on which offset a
DST-observing city falls under, and neither answer is wrong -- that is the
point of computing this per request instead of storing it (AC-024).
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from importlib.metadata import PackageNotFoundError, version
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.schemas import OffsetRow, TimeResponse

logger = logging.getLogger(__name__)

# (display city name, representative IANA zone). Several cities intentionally
# share a zone (Miami/New York, Osaka/Tokyo, ...); several others sit in
# zones that move independently even though they look close on a map
# (Chicago observes DST, Phoenix never does). The offset each city is filed
# under is decided at request time from the zone's *current* UTC offset, not
# fixed here, so the table stays correct across DST transitions instead of
# freezing whatever was true when this list was written.
CITY_ZONES: tuple[tuple[str, str], ...] = (
    ("Pago Pago", "Pacific/Pago_Pago"),
    ("Alofi", "Pacific/Niue"),
    ("Midway Atoll", "Pacific/Midway"),
    ("Honolulu", "Pacific/Honolulu"),
    ("Papeete", "Pacific/Tahiti"),
    ("Rarotonga", "Pacific/Rarotonga"),
    ("Taiohae", "Pacific/Marquesas"),
    ("Rikitea", "Pacific/Gambier"),
    ("Anchorage", "America/Anchorage"),
    ("Juneau", "America/Juneau"),
    ("Adamstown", "Pacific/Pitcairn"),
    ("Fairbanks", "America/Anchorage"),
    ("Los Angeles", "America/Los_Angeles"),
    ("Vancouver", "America/Vancouver"),
    ("Phoenix", "America/Phoenix"),
    ("Tijuana", "America/Tijuana"),
    ("Seattle", "America/Los_Angeles"),
    ("Denver", "America/Denver"),
    ("Calgary", "America/Edmonton"),
    ("Mexico City", "America/Mexico_City"),
    ("Guatemala City", "America/Guatemala"),
    ("San Salvador", "America/El_Salvador"),
    ("Chicago", "America/Chicago"),
    ("Houston", "America/Chicago"),
    ("Bogotá", "America/Bogota"),
    ("Lima", "America/Lima"),
    ("Winnipeg", "America/Winnipeg"),
    ("New York", "America/New_York"),
    ("Toronto", "America/Toronto"),
    ("Miami", "America/New_York"),
    ("Santiago", "America/Santiago"),
    ("La Paz", "America/La_Paz"),
    ("São Paulo", "America/Sao_Paulo"),
    ("Buenos Aires", "America/Argentina/Buenos_Aires"),
    ("Montevideo", "America/Montevideo"),
    ("Halifax", "America/Halifax"),
    ("St. John's", "America/St_Johns"),
    ("Corner Brook", "America/St_Johns"),
    ("Fernando de Noronha", "America/Noronha"),
    ("Grytviken", "Atlantic/South_Georgia"),
    ("Praia", "Atlantic/Cape_Verde"),
    ("Nuuk", "America/Nuuk"),
    ("Ittoqqortoormiit", "America/Scoresbysund"),
    ("Reykjavík", "Atlantic/Reykjavik"),
    ("Accra", "Africa/Accra"),
    ("Abidjan", "Africa/Abidjan"),
    ("Dakar", "Africa/Dakar"),
    ("Ponta Delgada", "Atlantic/Azores"),
    ("London", "Europe/London"),
    ("Dublin", "Europe/Dublin"),
    ("Lisbon", "Europe/Lisbon"),
    ("Lagos", "Africa/Lagos"),
    ("Algiers", "Africa/Algiers"),
    ("Paris", "Europe/Paris"),
    ("Berlin", "Europe/Berlin"),
    ("Madrid", "Europe/Madrid"),
    ("Rome", "Europe/Rome"),
    ("Johannesburg", "Africa/Johannesburg"),
    ("Moscow", "Europe/Moscow"),
    ("Istanbul", "Europe/Istanbul"),
    ("Cairo", "Africa/Cairo"),
    ("Nairobi", "Africa/Nairobi"),
    ("Riyadh", "Asia/Riyadh"),
    ("Tehran", "Asia/Tehran"),
    ("Mashhad", "Asia/Tehran"),
    ("Dubai", "Asia/Dubai"),
    ("Baku", "Asia/Baku"),
    ("Tbilisi", "Asia/Tbilisi"),
    ("Yerevan", "Asia/Yerevan"),
    ("Samara", "Europe/Samara"),
    ("Kabul", "Asia/Kabul"),
    ("Kandahar", "Asia/Kabul"),
    ("Karachi", "Asia/Karachi"),
    ("Lahore", "Asia/Karachi"),
    ("Tashkent", "Asia/Tashkent"),
    ("Yekaterinburg", "Asia/Yekaterinburg"),
    ("Delhi", "Asia/Kolkata"),
    ("Mumbai", "Asia/Kolkata"),
    ("Kolkata", "Asia/Kolkata"),
    ("Bengaluru", "Asia/Kolkata"),
    ("Colombo", "Asia/Colombo"),
    ("Kathmandu", "Asia/Kathmandu"),
    ("Pokhara", "Asia/Kathmandu"),
    ("Dhaka", "Asia/Dhaka"),
    ("Almaty", "Asia/Almaty"),
    ("Omsk", "Asia/Omsk"),
    ("Bishkek", "Asia/Bishkek"),
    ("Yangon", "Asia/Yangon"),
    ("Mandalay", "Asia/Yangon"),
    ("Cocos Islands", "Indian/Cocos"),
    ("Bangkok", "Asia/Bangkok"),
    ("Jakarta", "Asia/Jakarta"),
    ("Ho Chi Minh City", "Asia/Ho_Chi_Minh"),
    ("Hanoi", "Asia/Ho_Chi_Minh"),
    ("Krasnoyarsk", "Asia/Krasnoyarsk"),
    ("Shanghai", "Asia/Shanghai"),
    ("Hong Kong", "Asia/Hong_Kong"),
    ("Singapore", "Asia/Singapore"),
    ("Manila", "Asia/Manila"),
    ("Perth", "Australia/Perth"),
    ("Eucla", "Australia/Eucla"),
    ("Border Village", "Australia/Eucla"),
    ("Tokyo", "Asia/Tokyo"),
    ("Seoul", "Asia/Seoul"),
    ("Osaka", "Asia/Tokyo"),
    ("Pyongyang", "Asia/Pyongyang"),
    ("Yakutsk", "Asia/Yakutsk"),
    ("Adelaide", "Australia/Adelaide"),
    ("Darwin", "Australia/Darwin"),
    ("Broken Hill", "Australia/Broken_Hill"),
    ("Sydney", "Australia/Sydney"),
    ("Melbourne", "Australia/Melbourne"),
    ("Brisbane", "Australia/Brisbane"),
    ("Port Moresby", "Pacific/Port_Moresby"),
    ("Vladivostok", "Asia/Vladivostok"),
    ("Lord Howe Island", "Australia/Lord_Howe"),
    ("Nouméa", "Pacific/Noumea"),
    ("Honiara", "Pacific/Guadalcanal"),
    ("Port Vila", "Pacific/Efate"),
    ("Magadan", "Asia/Magadan"),
    ("Auckland", "Pacific/Auckland"),
    ("Wellington", "Pacific/Auckland"),
    ("Suva", "Pacific/Fiji"),
    ("Petropavlovsk-Kamchatsky", "Asia/Kamchatka"),
    ("Waitangi", "Pacific/Chatham"),
    ("Chatham Islands", "Pacific/Chatham"),
    ("Nukuʻalofa", "Pacific/Tongatapu"),
    ("Apia", "Pacific/Apia"),
    ("Fakaofo", "Pacific/Fakaofo"),
    ("Kiritimati", "Pacific/Kiritimati"),
)

# Offsets that no city in CITY_ZONES ever resolves onto (UTC-12 has no
# permanently inhabited location) but that must still appear as a row --
# see AC-023/AC-026's "full set of offsets ... empty city list allowed for
# uninhabited offsets".
FORCED_OFFSET_MINUTES: tuple[int, ...] = (-720,)


def _offset_label(offset_minutes: int) -> str:
    sign = "-" if offset_minutes < 0 else "+"
    total = abs(offset_minutes)
    hours, minutes = divmod(total, 60)
    return f"UTC{sign}{hours:02d}:{minutes:02d}"


def _tzdata_version() -> str:
    """Best-effort tzdata release string; a fallback here is not an outage."""
    try:
        return version("tzdata")
    except PackageNotFoundError:
        return "system"


def get_time_snapshot() -> TimeResponse:
    """Build the authoritative time payload for the current instant.

    Stateless by construction: the only input is `datetime.now(UTC)` plus
    whatever the system's IANA tzdata says about each zone right now.
    """
    now = datetime.now(UTC)

    buckets: dict[int, list[str]] = {minutes: [] for minutes in FORCED_OFFSET_MINUTES}
    for city, zone_name in CITY_ZONES:
        try:
            offset = now.astimezone(ZoneInfo(zone_name)).utcoffset()
        except ZoneInfoNotFoundError:
            # The system's tzdata is missing this zone; skip the city
            # rather than fail the whole response for every visitor.
            logger.warning("tzdata has no zone %r; omitting %r from /api/time", zone_name, city)
            continue
        offset_minutes = int(offset.total_seconds() // 60) if offset is not None else 0
        buckets.setdefault(offset_minutes, [])
        if city not in buckets[offset_minutes]:
            buckets[offset_minutes].append(city)

    offsets = [
        OffsetRow(
            offset_label=_offset_label(offset_minutes),
            offset_minutes=offset_minutes,
            cities=sorted(cities),
        )
        for offset_minutes, cities in sorted(buckets.items())
    ]

    return TimeResponse(
        utc_instant=now.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        tzdata_version=_tzdata_version(),
        offsets=offsets,
    )
