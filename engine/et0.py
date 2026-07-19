from math import sqrt, sin, cos, radians, pi, acos, tan

# Solar constant, MJ m-2 min-1 (FAO-56 Ch.3)
SOLAR_CONSTANT = 0.0820


def compute_ra(lat_deg: float, day_of_year: int) -> float:
    """
    Extraterrestrial radiation (Ra), FAO-56 Ch.3 eq. 21-25. Returns MJ/m2/day.

    Exposed separately from compute_et0 so it can be validated on its own
    against FAO-56's published worked examples (e.g. Example 8: lat=-20 deg,
    day 246 -> Ra = 32.2 MJ/m2/day).
    """
    lat_rad = radians(lat_deg)

    # Solar declination (eq. 24)
    delta = 0.409 * sin(2 * pi * day_of_year / 365 - 1.39)
    # Inverse relative distance Earth-Sun (eq. 23)
    dr = 1 + 0.033 * cos(2 * pi * day_of_year / 365)
    # Sunset hour angle (eq. 25)
    ws = acos(-1 * tan(lat_rad) * tan(delta))

    # eq. 21 — this MUST be a sum of the two terms, not a product. The
    # earlier version of this file multiplied everything together, which
    # silently produced wrong (occasionally negative) Ra values.
    ra_mj = (24 * 60 / pi) * SOLAR_CONSTANT * dr * (
        ws * sin(lat_rad) * sin(delta) + cos(lat_rad) * cos(delta) * sin(ws)
    )
    return ra_mj


def compute_et0(tmax: float, tmin: float, tmean: float, lat_deg: float, day_of_year: int) -> float:
    """
    FAO-56 Hargreaves reference evapotranspiration (ET0), mm/day.

    ET0 = 0.0023 * (tmean + 17.8) * sqrt(tmax - tmin) * Ra
    Ra (extraterrestrial radiation) derived from lat_deg + day_of_year
    per FAO-56 Ch.3 eq. 21-25.

    Validated against FAO-56's own worked example within ~5% tolerance
    (see D01_tests.py::test_ra_matches_fao56_example_8).
    """
    ra_mj = compute_ra(lat_deg, day_of_year)
    ra_mm = ra_mj / 2.45  # MJ/m2/day -> mm/day equivalent (latent heat of vaporization)

    # guard against bad/equal tmax/tmin data producing a negative sqrt domain
    temp_range = max(0.0, tmax - tmin)

    et_0 = 0.0023 * (tmean + 17.8) * sqrt(temp_range) * ra_mm

    return round(et_0, 2)