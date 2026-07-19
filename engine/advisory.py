from datetime import date, datetime
from weather_client import get_weather, WeatherUnavailableError
from et0 import compute_et0
from kc_table import get_kc

# Rough day-count thresholds per growth stage — same set for every crop
# for MVP simplicity. Document any change here so D2/D3 don't re-derive it.
GROWTH_STAGE_DAYS = {
    "initial": (0, 30),
    "mid": (31, 60),
    "late": (61, 9999),
}

# Fraction of today's rainfall assumed to actually infiltrate and be
# usable by the crop (vs. runoff/evaporation loss). 0.8 is a standard
# rough MVP assumption; document here rather than re-deriving in D2/D3.
EFFECTIVE_RAINFALL_FACTOR = 0.8


def get_growth_stage(planting_date: str) -> str:
    """planting_date is 'YYYY-MM-DD'. Returns 'initial' | 'mid' | 'late'."""
    planted = datetime.strptime(planting_date, "%Y-%m-%d").date()
    days_since_planting = (date.today() - planted).days

    if days_since_planting < 0:
        return "initial"  # planted in the future / bad data -> safest default

    for stage, (low, high) in GROWTH_STAGE_DAYS.items():
        if low <= days_since_planting <= high:
            return stage
    return "late"


def get_irrigation_advisory(crop: str, lat: float, lon: float, planting_date: str) -> dict:
    try:
        stage = get_growth_stage(planting_date)
        weather = get_weather(lat, lon)
        tmax, tmin, precip_today = weather["tmax"], weather["tmin"], weather["precip_today"]
        tmean = (tmax + tmin) / 2
        day_of_year = date.today().timetuple().tm_yday

        et0 = compute_et0(tmax, tmin, tmean, lat, day_of_year)
        kc = get_kc(crop, stage)

        crop_water_need = et0 * kc          # <-- this is "the need"
        effective_rainfall = precip_today * EFFECTIVE_RAINFALL_FACTOR
        irrigation_mm = max(0, round(crop_water_need - effective_rainfall, 1))

        if irrigation_mm > 2:
            status = "irrigate_now"
        elif precip_today > crop_water_need:
            status = "rain_covers_it"
        else:
            status = "hold"

        return {
            "status": "success",
            "crop": crop,
            "irrigation_mm": irrigation_mm,
            "irrigation_status": status,
            "et0": round(et0, 2),
            "kc": kc,
        }

    except WeatherUnavailableError as e:
        return {"status": "error", "code": "ENGINE_EXCEPTION", "detail": str(e)}
    except Exception as e:
        return {"status": "error", "code": "ENGINE_EXCEPTION", "detail": str(e)}