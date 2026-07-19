# D01 Tests — Irrigation Advisory Engine

Companion to `D01_tests.py`. Run this before wiring D2 to the engine.

---

## 1. Setup

```bash
cd engine
pip install -r requirements.txt
pip install pytest
```

## 2. Run

```bash
pytest D01_tests.py -v
```

Expected: **17 passed**, 0 failed.

---

## 3. What each group covers, and why

### `et0.py` — the core math (4 tests)

- **`test_ra_matches_fao56_published_example`** — the most important test
  in this file. Validates `compute_ra()` against FAO-56's own published
  worked example (lat = 20°S, day 246 → Ra = 32.2 MJ/m²/day) within 5%
  tolerance. This is the test that would have caught the original bug,
  where the Ra formula multiplied its two terms together instead of
  summing them (it silently produced **-2.14** instead of **32.2**).
- **`test_et0_positive_and_within_plausible_range`** — sanity-bounds a
  realistic hot/dry case so a future regression that's "wrong but not
  obviously broken" still gets caught.
- **`test_et0_zero_when_tmax_equals_tmin`** / **`..._inverted_tmax_tmin`** —
  edge cases in the `sqrt(tmax - tmin)` term. Bad upstream weather data
  (equal or inverted values) must degrade to `0.0`, never crash or
  return `NaN`.

### `kc_table.py` (4 tests)

- Confirms the table meets the D1 spec minimum (8+ crops, 3 stages each).
- Confirms known lookups return the documented value.
- Confirms unknown crop/stage **never raises** — returns the documented
  neutral/mid-stage fallback instead (per D1 §4b).

### `advisory.py` — growth stage + orchestration (7 tests)

- Growth-stage threshold tests, including the future-planting-date edge
  case (defaults to `"initial"` rather than crashing on a negative
  day-count).
- **`test_advisory_success_path`** — happy path, weather mocked so the
  test doesn't depend on network access.
- **`test_advisory_weather_unavailable_returns_structured_error_not_raise`**
  — the mandatory fallback-path test called out in
  `02_Implementation_Guide.md` §4's golden rule: *"every fallback path
  is a mandatory test, not an optional one."* Confirms a weather timeout
  becomes a structured `{"status": "error", "code": "ENGINE_EXCEPTION"}`
  response, not an unhandled exception.
- **`test_advisory_never_raises_on_unexpected_exception`** — same idea,
  for a generic/unanticipated failure (not just the known
  `WeatherUnavailableError` type).
- **`test_advisory_all_crops_respond_without_crashing`** — loops every
  crop in `CROP_KC` through the full pipeline.

### `server.py` — HTTP contract (2 tests)

- `/health` responds.
- **`test_advisory_endpoint_returns_structured_error_on_weather_failure`**
  — confirms the FastAPI layer returns **HTTP 200** with the documented
  error JSON on a downstream failure, not a 500. This matters because
  D2 (per D1 §8 handoff notes) is expected to treat "skip this plot, log
  it, continue" as the correct behavior — it can only do that if the
  engine gives it a parseable error body instead of a stack trace.

---

## 4. Manual checks not covered by the automated suite

These require a live network call or a running server, so they're
listed here rather than automated:

- [ ] `uvicorn server:app --port 8000` starts cleanly, and
      `curl -X POST localhost:8000/advisory -d '{...}'` (see D1 §6)
      returns a real result using live Open-Meteo data.
- [ ] Killing network access (or pointing `OPEN_METEO_BASE_URL` at a
      bad host) and re-running the curl above returns the structured
      error shape within ~3 seconds, not a hang.

## 5. Mapping back to D1's Done Criteria (§6-7)

| D1 checklist item | Covered by |
|---|---|
| ET0 matches FAO-56 reference within tolerance | `test_ra_matches_fao56_published_example` |
| Unknown crop doesn't crash | `test_get_kc_unknown_crop_returns_neutral_default_and_does_not_raise` |
| Weather unreachable → structured error, not 500/hang | `test_advisory_weather_unavailable_returns_structured_error_not_raise`, `test_advisory_endpoint_returns_structured_error_on_weather_failure` |
| Responds for all 8+ crops | `test_advisory_all_crops_respond_without_crashing` |
| `/advisory` never returns unhandled 500 | both server-level tests above |