import os
import httpx

OPEN_METEO_BASE_URL = os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com/v1/forecast")

# Architecture doc §5: weather fetch must budget <= 3s so one slow call
# never blocks the whole daily batch.
TIMEOUT_SECONDS = 3.0


class WeatherUnavailableError(Exception):
    """Raised whenever weather data can't be fetched or parsed. advisory.py
    catches this and turns it into a structured error response — it must
    never propagate as an unhandled exception."""
    pass


def get_weather(lat: float, lon: float) -> dict:
    """
    Fetch today's Tmax/Tmin/precipitation for (lat, lon) from Open-Meteo.
    Returns {"tmax": float, "tmin": float, "precip_today": float}.
    Raises WeatherUnavailableError on timeout, HTTP error, or unexpected
    response shape — never raises anything else.
    """
    params = {
        "latitude": lat,
        "longitude": lon,
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
        "timezone": "auto",
        "forecast_days": 1,
    }

    try:
        response = httpx.get(OPEN_METEO_BASE_URL, params=params, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()
        data = response.json()
        daily = data["daily"]

        return {
            "tmax": float(daily["temperature_2m_max"][0]),
            "tmin": float(daily["temperature_2m_min"][0]),
            "precip_today": float(daily["precipitation_sum"][0]),
        }

    except httpx.TimeoutException as e:
        raise WeatherUnavailableError(f"weather fetch timed out: {e}") from e
    except httpx.HTTPStatusError as e:
        raise WeatherUnavailableError(f"weather API returned error status: {e}") from e
    except (KeyError, IndexError, TypeError, ValueError) as e:
        raise WeatherUnavailableError(f"weather API returned unexpected data shape: {e}") from e
    except httpx.HTTPError as e:
        raise WeatherUnavailableError(f"weather fetch failed: {e}") from e