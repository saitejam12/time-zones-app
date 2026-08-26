"""Pydantic request and response models.

One pair per entity in the approved data model, plus the placeholder every
generated route returns until it has been implemented.
"""

from datetime import datetime

from pydantic import BaseModel


class StubResponse(BaseModel):
    """What a generated route returns until someone implements it.

    A stub that returns a typed body rather than raising keeps the service
    startable and its OpenAPI document complete, so the frontend can be built
    against the agreed shape while the handlers are still being written.
    """

    endpoint: str
    status: str = "not_implemented"
    detail: str = "Scaffolded from the approved API spec; no behaviour yet."


class CityOffsetSchema(BaseModel):
    """One tracked city as tzdata resolves it for the requested instant."""

    name: str
    timezone: str
    abbreviation: str
    is_dst: bool


class OffsetGroupSchema(BaseModel):
    """Every tracked city that shares a UTC offset at the requested instant."""

    utc_offset_seconds: int
    utc_offset_label: str
    cities: list[CityOffsetSchema]


class TimeZoneTableResponse(BaseModel):
    """The Authoritative Time Service response.

    The current UTC instant (or the one requested), the offset table computed
    against system IANA tzdata for it, and the tzdata release that produced
    it.
    """

    instant: datetime
    tzdata_version: str
    offsets: list[OffsetGroupSchema]


class OffsetRowSchema(BaseModel):
    """One row of the full UTC offset table: a canonical offset and whichever
    of the tracked prominent cities currently sit at it.

    Every canonical offset gets a row, so ``cities`` may legitimately be
    empty for an offset nothing tracked currently observes (US-006).
    """

    offset_label: str
    offset_minutes: int
    cities: list[str]


class AuthoritativeTimeResponse(BaseModel):
    """The response for ``GET /api/time``.

    Stateless: every field is derived solely from the instant the request was
    handled at and the system's IANA tzdata, so it carries no session, cookie
    or other stored state (US-006).
    """

    utc_instant: str
    tzdata_version: str
    offsets: list[OffsetRowSchema]
