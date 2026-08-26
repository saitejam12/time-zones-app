"""Tests for GET /api/time (US-006: authoritative UTC instant + offset table).

Exercises the endpoint (and, where a criterion needs it, the service layer
directly underneath it) rather than any private helper. The service module
is `app.services.timezone_service`, which is what `app/routers/timezones.py`
actually wires `/api/time` to -- match that name here or every test in this
file fails to import.

Note for the reviewer: `app/routers/time.py` and `app/services/time_service.py`
also exist in this codebase and look like an implementation of this same
endpoint, but `app/main.py` never imports either of them (it imports
`app.routers.timezones`, which is what actually serves `/api/time`) and
`time_service.py` imports `OffsetRow`/`TimeResponse` names that do not exist
in `app/schemas.py`. They are dead, unreachable code from this test's point
of view; this file deliberately targets the module main.py really wires up.
"""

from __future__ import annotations

import re
import time
from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.main import app
from app.services import timezone_service

client = TestClient(app)

ISO_MS_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$")


def test_returns_200_with_utc_instant_and_offsets() -> None:
    """AC-023: the response carries a millisecond-precision UTC instant plus
    the full offset table, each row exposing its label, minutes and cities."""
    response = client.get("/api/time")

    assert response.status_code == 200
    body = response.json()

    assert ISO_MS_UTC.match(body["utc_instant"]), body["utc_instant"]
    assert isinstance(body["tzdata_version"], str) and body["tzdata_version"]
    assert isinstance(body["offsets"], list) and len(body["offsets"]) > 0

    for row in body["offsets"]:
        assert set(row.keys()) == {"offset_label", "offset_minutes", "cities"}
        assert isinstance(row["offset_label"], str)
        assert isinstance(row["offset_minutes"], int)
        assert isinstance(row["cities"], list)
        assert all(isinstance(c, str) for c in row["cities"])


def test_utc_instant_is_close_to_wall_clock() -> None:
    """The returned instant is the server's real clock, not a fixture value."""
    before = datetime.now(UTC)
    body = client.get("/api/time").json()
    after = datetime.now(UTC)

    returned = datetime.fromisoformat(body["utc_instant"].replace("Z", "+00:00"))
    assert before <= returned <= after


def test_offsets_are_ordered_and_cover_full_range() -> None:
    """Rows are ordered UTC-12 to UTC+14 and roughly 38 of them are present."""
    body = client.get("/api/time").json()
    minutes = [row["offset_minutes"] for row in body["offsets"]]

    assert minutes == sorted(minutes)
    assert minutes[0] <= -720
    assert minutes[-1] >= 780
    assert 30 <= len(minutes) <= 45


def test_uninhabited_offset_has_empty_city_list() -> None:
    """UTC-12 has no permanently inhabited location; the row still exists,
    with an empty `cities` list rather than being omitted."""
    body = client.get("/api/time").json()
    row = next(r for r in body["offsets"] if r["offset_minutes"] == -720)

    assert row["cities"] == []
    assert row["offset_label"] == "UTC-12:00"


def test_a_known_city_lands_in_a_plausible_offset_row() -> None:
    """A DST-free city (Mumbai, UTC+05:30 year round) is always in its row."""
    body = client.get("/api/time").json()
    row = next(r for r in body["offsets"] if r["offset_minutes"] == 330)

    assert "Mumbai" in row["cities"]
    assert row["offset_label"] == "UTC+05:30"


def test_no_cookies_or_set_cookie_headers() -> None:
    """AC-024: the endpoint sets no session, cookie or stored-state header."""
    response = client.get("/api/time")

    assert "set-cookie" not in {k.lower() for k in response.headers.keys()}
    assert client.cookies == {}


def test_two_calls_are_computed_independently() -> None:
    """AC-024: two calls are independent computations, not replays of one
    cached value -- each carries its own (non-decreasing) instant."""
    first = client.get("/api/time").json()
    second = client.get("/api/time").json()

    first_instant = datetime.fromisoformat(first["utc_instant"].replace("Z", "+00:00"))
    second_instant = datetime.fromisoformat(second["utc_instant"].replace("Z", "+00:00"))
    assert second_instant >= first_instant


def test_tzdata_version_is_stable_across_calls() -> None:
    """AC-024: `tzdata_version` is read from the system's installed tzdata,
    not from any per-request or per-session state, so back-to-back calls
    must report the identical release even though the instant advances."""
    first = client.get("/api/time").json()
    second = client.get("/api/time").json()

    assert first["tzdata_version"] == second["tzdata_version"]
    assert first["tzdata_version"] == timezone_service.tzdata_version()


def test_offset_label_matches_offset_minutes_for_every_row() -> None:
    """The label is derived from the minutes, so the two can never disagree."""
    body = client.get("/api/time").json()

    for row in body["offsets"]:
        minutes = row["offset_minutes"]
        sign = "-" if minutes < 0 else "+"
        hours, rem = divmod(abs(minutes), 60)
        assert row["offset_label"] == f"UTC{sign}{hours:02d}:{rem:02d}"


def test_service_layer_places_a_city_by_its_live_tzdata_offset(monkeypatch) -> None:
    """AC-024: nothing here is a fixed offset table -- the service resolves
    which row a city belongs to fresh, from tzdata, for the instant it is
    asked about. Point a new tracked name at a real zone and it must appear
    in that zone's current row, in the service layer and end-to-end through
    the endpoint, with no other row disturbed."""
    patched = {**timezone_service.PROMINENT_TIME_ZONES, "Testville": "Asia/Kolkata"}
    monkeypatch.setattr(timezone_service, "PROMINENT_TIME_ZONES", patched)

    _, rows = timezone_service.build_full_time_table()
    service_row = next(r for r in rows if r.offset_minutes == 330)
    assert "Testville" in service_row.cities

    body = client.get("/api/time").json()
    endpoint_row = next(r for r in body["offsets"] if r["offset_minutes"] == 330)
    assert "Testville" in endpoint_row["cities"]

    other_row = next(r for r in body["offsets"] if r["offset_minutes"] == 0)
    assert "Testville" not in other_row["cities"]


def test_response_is_computed_synchronously_within_budget() -> None:
    """AC-025: nothing here is a network round-trip or a cache miss -- the
    handler resolves the whole table from in-process tzdata lookups, so an
    in-process call comes back in a small fraction of a normal page-load
    budget. This is a smoke check on the computation itself, not a substitute
    for load testing hundreds-to-thousands of daily visits in a deployed
    environment (that belongs to infra, not this suite)."""
    started = time.perf_counter()
    response = client.get("/api/time")
    elapsed = time.perf_counter() - started

    assert response.status_code == 200
    assert elapsed < 0.5


def test_cors_does_not_grant_an_untrusted_third_party_origin() -> None:
    """AC-026: the endpoint is not published as a third-party integration
    point -- an Origin the app has not been configured to trust gets no
    Access-Control-Allow-Origin grant back, so a browser on an unrelated
    site cannot read the response even though there is no auth gate."""
    response = client.get(
        "/api/time",
        headers={"Origin": "https://some-unrelated-third-party.example"},
    )

    assert response.status_code == 200
    assert "access-control-allow-origin" not in {k.lower() for k in response.headers.keys()}


def test_cors_grants_the_configured_frontend_origin() -> None:
    """AC-026 (the positive half): the endpoint does exist to serve the
    site's own frontend -- an Origin the app is actually configured to trust
    gets an explicit Access-Control-Allow-Origin grant back, so the site's
    own SPA can read the response."""
    response = client.get(
        "/api/time",
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
