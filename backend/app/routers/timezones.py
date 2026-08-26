"""Routes for the Authoritative Time Service.

Two endpoints, both derived from system IANA tzdata for the instant
concerned rather than from any hard-coded offset or DST rule (US-015):

- ``GET /api/timezones`` groups every explicitly tracked city by the offset
  it currently observes, and accepts an optional ``at`` instant.
- ``GET /api/time`` is the stateless "authoritative time" endpoint (US-006):
  the current UTC instant plus the full canonical offset table, one row per
  standard UTC offset, always evaluated for "now".
"""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.schemas import (
    AuthoritativeTimeResponse,
    CityOffsetSchema,
    OffsetGroupSchema,
    OffsetRowSchema,
    TimeZoneTableResponse,
)
from app.services.timezone_service import (
    build_full_time_table,
    build_offset_table,
    format_instant_ms,
    tzdata_version,
)

router = APIRouter(prefix="/api", tags=["timezones"])

AtQuery = Annotated[
    datetime | None,
    Query(
        description=(
            "ISO 8601 instant, with a UTC offset or 'Z', to evaluate tzdata "
            "against. Defaults to the current instant."
        ),
    ),
]


@router.get("/timezones", response_model=TimeZoneTableResponse)
async def get_timezones(at: AtQuery = None) -> TimeZoneTableResponse:
    """Return an instant and the offset-to-city table computed for it.

    The table is rebuilt from system IANA tzdata on every call for the exact
    instant requested, so it is never stale and never depends on hard-coded
    DST dates. ``at`` lets a specific instant -- such as either side of a DST
    transition -- be requested directly; ordinary frontend use always wants
    "now" and omits it.
    """
    if at is not None and at.tzinfo is None:
        raise HTTPException(status_code=422, detail="`at` must include a UTC offset or 'Z'.")

    instant, groups = build_offset_table(at)
    return TimeZoneTableResponse(
        instant=instant,
        tzdata_version=tzdata_version(),
        offsets=[
            OffsetGroupSchema(
                utc_offset_seconds=group.utc_offset_seconds,
                utc_offset_label=group.utc_offset_label,
                cities=[
                    CityOffsetSchema(
                        name=city.name,
                        timezone=city.timezone,
                        abbreviation=city.abbreviation,
                        is_dst=city.is_dst,
                    )
                    for city in group.cities
                ],
            )
            for group in groups
        ],
    )


@router.get("/time", response_model=AuthoritativeTimeResponse)
async def get_time() -> AuthoritativeTimeResponse:
    """Return the current UTC instant plus the full canonical offset table.

    Stateless: computed fresh from system IANA tzdata for "now" on every
    call, with no cached or hard-coded offset/DST data anywhere in the path
    (US-006, US-015).
    """
    instant, rows = build_full_time_table()
    return AuthoritativeTimeResponse(
        utc_instant=format_instant_ms(instant),
        tzdata_version=tzdata_version(),
        offsets=[
            OffsetRowSchema(
                offset_label=row.offset_label,
                offset_minutes=row.offset_minutes,
                cities=row.cities,
            )
            for row in rows
        ],
    )
