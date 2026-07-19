"""
D01_tests.py — test suite for Deliverable D1 (Irrigation Advisory Engine)

Run from inside engine/:
    pip install pytest httpx
    pytest D01_tests.py -v

Covers every checkbox in D1_irrigation_advisory_engine.md §6/§7 plus the
"golden rule" from 02_Implementation_Guide.md §4: every fallback path is
a mandatory test, not an optional one.
"""

from math import isclose

import pytest
from fastapi.testclient import TestClient

from engine.et0 import compute_et0, compute_ra
from engine.kc_table import get_kc, CROP_KC
from engine.advisory import get_growth_stage, get_irrigation_advisory
from engine.weather_client import WeatherUnavailableError
import engine.advisory as advisory_module
import engine.server as server


# ---------------------------------------------------------------------------
# et0.py — the core math. Must match FAO-56 within ~5%.
# ---------------------------------------------------------------------------

def test_ra_matches_fao56_published_example():
    """FAO-56 Example 8: lat = 20 deg South, day 246 (3 Sept) -> Ra = 32.2 MJ/m2/day.
    This is the check that catches the sum-vs-product bug in the Ra formula."""
    ra = compute_ra(lat_deg=-20, day_of_year=246)
    assert isclose(ra, 32.2, rel_tol=0.05), f"Ra={ra}, expected ~32.2 within 5%"


def test_et0_positive_and_within_plausible_range():
    """Hot, dry mid-summer day at 31.6N — ET0 should land in a realistic
    4-9 mm/day band, not near-zero and not absurd."""
    et0 = compute_et0(tmax=35, tmin=18, tmean=26.5, lat_deg=31.6, day_of_year=170)
    assert et0 > 0
    assert 4.0 <= et0 <= 9.0, f"et0={et0} outside plausible range"


def test_et0_zero_when_tmax_equals_tmin():
    """sqrt(tmax-tmin) domain edge case — must not crash or return NaN."""
    et0 = compute_et0(tmax=25, tmin=25, tmean=25, lat_deg=31.6, day_of_year=170)
    assert et0 == 0.0


def test_et0_handles_inverted_tmax_tmin_without_crashing():
    """Bad upstream weather data (tmin > tmax) must not raise — engine
    contract says it should degrade gracefully, not blow up mid-batch."""
    et0 = compute_et0(tmax=18, tmin=35, tmean=26.5, lat_deg=31.6, day_of_year=170)
    assert et0 == 0.0


# ---------------------------------------------------------------------------
# kc_table.py
# ---------------------------------------------------------------------------

def test_kc_table_has_at_least_8_crops_with_3_stages():
    assert len(CROP_KC) >= 8
    for crop, stages in CROP_KC.items():
        assert set(stages.keys()) == {"initial", "mid", "late"}


def test_get_kc_known_crop_returns_documented_value():
    assert get_kc("tomato", "mid") == 1.15


def test_get_kc_unknown_crop_returns_neutral_default_and_does_not_raise():
    assert get_kc("dragonfruit", "mid") == 1.0


def test_get_kc_unknown_stage_falls_back_to_mid():
    assert get_kc("tomato", "flowering") == CROP_KC["tomato"]["mid"]


# ---------------------------------------------------------------------------
# advisory.py — growth stage logic
# ---------------------------------------------------------------------------

def test_growth_stage_future_planting_date_defaults_to_initial():
    future_date = "2099-01-01"
    assert get_growth_stage(future_date) == "initial"


def test_growth_stage_thresholds():
    from datetime import date, timedelta
    d0 = (date.today() - timedelta(days=10)).isoformat()
    d40 = (date.today() - timedelta(days=40)).isoformat()
    d90 = (date.today() - timedelta(days=90)).isoformat()
    assert get_growth_stage(d0) == "initial"
    assert get_growth_stage(d40) == "mid"
    assert get_growth_stage(d90) == "late"


# ---------------------------------------------------------------------------
# advisory.py — get_irrigation_advisory: happy path + mandatory fallback path
# ---------------------------------------------------------------------------

def test_advisory_success_path(monkeypatch):
    monkeypatch.setattr(
        advisory_module,
        "get_weather",
        lambda lat, lon: {"tmax": 35.0, "tmin": 18.0, "precip_today": 0.0},
    )
    result = get_irrigation_advisory("tomato", 31.6, -7.9, "2026-05-01")
    assert result["status"] == "success"
    assert result["irrigation_mm"] >= 0
    assert result["irrigation_status"] in {"irrigate_now", "rain_covers_it", "hold"}


def test_advisory_weather_unavailable_returns_structured_error_not_raise(monkeypatch):
    """Mandatory fallback-path test per Implementation Guide §4 golden rule."""
    def raise_unavailable(lat, lon):
        raise WeatherUnavailableError("weather fetch timed out")

    monkeypatch.setattr(advisory_module, "get_weather", raise_unavailable)

    result = get_irrigation_advisory("tomato", 31.6, -7.9, "2026-05-01")
    assert result["status"] == "error"
    assert result["code"] == "ENGINE_EXCEPTION"
    assert "detail" in result


def test_advisory_never_raises_on_unexpected_exception(monkeypatch):
    def raise_weird(lat, lon):
        raise ValueError("unexpected upstream shape")

    monkeypatch.setattr(advisory_module, "get_weather", raise_weird)

    result = get_irrigation_advisory("tomato", 31.6, -7.9, "2026-05-01")
    assert result["status"] == "error"
    assert result["code"] == "ENGINE_EXCEPTION"


def test_advisory_all_crops_respond_without_crashing(monkeypatch):
    monkeypatch.setattr(
        advisory_module,
        "get_weather",
        lambda lat, lon: {"tmax": 30.0, "tmin": 15.0, "precip_today": 1.0},
    )
    for crop in CROP_KC:
        result = get_irrigation_advisory(crop, 31.6, -7.9, "2026-05-01")
        assert result["status"] == "success"


# ---------------------------------------------------------------------------
# server.py — HTTP contract (D1 §4d)
# ---------------------------------------------------------------------------

client = TestClient(server.app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200


def test_advisory_endpoint_success(monkeypatch):
    monkeypatch.setattr(
        advisory_module,
        "get_weather",
        lambda lat, lon: {"tmax": 35.0, "tmin": 18.0, "precip_today": 0.0},
    )
    resp = client.post(
        "/advisory",
        json={"crop": "tomato", "lat": 31.6, "lon": -7.9, "planting_date": "2026-05-01"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "success"
    assert set(body.keys()) == {
        "status", "crop", "irrigation_mm", "irrigation_status", "et0", "kc"
    }


