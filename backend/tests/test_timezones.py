"""Tests for the /api/timezones route in app.routers.timezones."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_get_timezones_returns_instant_and_offset_table() -> None:
    response = client.get("/api/timezones")
    assert response.status_code == 200

    body = response.json()
    assert "instant" in body
    assert "tzdata_version" in body
    assert body["tzdata_version"]
    assert isinstance(body["offsets"], list)
    assert len(body["offsets"]) > 0

    offsets_seen = [group["utc_offset_seconds"] for group in body["offsets"]]
    assert offsets_seen == sorted(offsets_seen)

    all_cities = [city["name"] for group in body["offsets"] for city in group["cities"]]
    assert "London" in all_cities
    for group in body["offsets"]:
        for city in group["cities"]:
            assert set(city.keys()) == {"name", "timezone", "abbreviation", "is_dst"}


def test_get_timezones_at_specific_instant_moves_new_york_across_dst() -> None:
    before = client.get("/api/timezones", params={"at": "2024-03-10T06:59:00Z"})
    after = client.get("/api/timezones", params={"at": "2024-03-10T07:01:00Z"})
    assert before.status_code == 200
    assert after.status_code == 200

    def new_york_offset(body: dict) -> int:
        for group in body["offsets"]:
            for city in group["cities"]:
                if city["name"] == "New York":
                    return group["utc_offset_seconds"]
        raise AssertionError("New York not found in offset table")

    assert new_york_offset(before.json()) == -5 * 3600
    assert new_york_offset(after.json()) == -4 * 3600


def test_get_timezones_rejects_naive_instant() -> None:
    response = client.get("/api/timezones", params={"at": "2024-03-10T06:59:00"})
    assert response.status_code == 422


def test_get_timezones_seasonal_row_present_only_in_season() -> None:
    winter = client.get("/api/timezones", params={"at": "2024-07-15T00:00:00Z"})
    summer = client.get("/api/timezones", params={"at": "2024-01-15T00:00:00Z"})
    assert winter.status_code == 200
    assert summer.status_code == 200

    def half_hour_row_cities(body: dict) -> set[str]:
        for group in body["offsets"]:
            if group["utc_offset_seconds"] == 10 * 3600 + 30 * 60:
                return {city["name"] for city in group["cities"]}
        return set()

    assert "Lord Howe Island" in half_hour_row_cities(winter.json())
    assert "Lord Howe Island" not in half_hour_row_cities(summer.json())


def test_get_timezones_accepts_non_utc_offset_and_resolves_the_same_instant() -> None:
    """AC-055: `at` accepts any UTC offset, not only 'Z', for the same instant.

    2024-03-10T06:59:00Z and 2024-03-10T01:59:00-05:00 name the identical
    instant, one second before New York's spring-forward transition. If the
    route only accepted -- or only correctly parsed -- a literal 'Z' suffix,
    this would silently resolve a different instant and either miss the
    transition or misplace New York's row.
    """
    via_z = client.get("/api/timezones", params={"at": "2024-03-10T06:59:00Z"})
    via_offset = client.get("/api/timezones", params={"at": "2024-03-10T01:59:00-05:00"})
    assert via_z.status_code == 200
    assert via_offset.status_code == 200

    def new_york_offset(body: dict) -> int:
        for group in body["offsets"]:
            for city in group["cities"]:
                if city["name"] == "New York":
                    return group["utc_offset_seconds"]
        raise AssertionError("New York not found in offset table")

    assert new_york_offset(via_z.json()) == new_york_offset(via_offset.json()) == -5 * 3600


def test_get_timezones_rejects_unparseable_instant() -> None:
    """AC-055: a value that isn't an ISO 8601 instant at all is rejected, not guessed."""
    response = client.get("/api/timezones", params={"at": "not-a-date"})
    assert response.status_code == 422
