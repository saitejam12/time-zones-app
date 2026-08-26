"""Routes for the Authoritative Time Service.

One endpoint: the current UTC instant plus the full offset-to-city table,
both derived from system IANA tzdata for that instant rather than from any
hard-coded offset or DST rule (US-015).
"""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.schemas import CityOffsetSchema, OffsetGroupSchema, TimeZoneTableResponse
from app.services.timezone_service import build_offset_table, tzdata_version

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
