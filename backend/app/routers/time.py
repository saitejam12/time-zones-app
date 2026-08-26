"""Routes for the Authoritative Time Service component.

`GET /api/time` is the site's own frontend clock source: stateless, no
cookies, no session, not documented as a third-party integration point
(AC-026). CORS at the application level already restricts callers to the
site's own CloudFront origin.
"""

from fastapi import APIRouter

from app.schemas import TimeResponse
from app.services.time_service import get_time_snapshot

router = APIRouter(tags=["time"])


@router.get("/api/time", response_model=TimeResponse)
async def get_time() -> TimeResponse:
    """Return the current UTC instant and the full offset-to-city table.

    Computed solely from the instant the request is handled and the
    system's IANA tzdata (AC-023/AC-024) -- there is nothing to look up,
    so this is deliberately synchronous work wrapped in an async handler.
    """
    return get_time_snapshot()
