# Deliverable D1 — Irrigation Advisory Engine

**Layer:** Python (deterministic core)
**Depends on:** D0
**Required by:** D2 (calls this over HTTP)

---

## 1. Purpose

Compute the one number the whole product exists to deliver: how many
mm of water a given plot needs today, using FAO-56 Hargreaves ET0, a
crop-coefficient table, and effective rainfall. Expose it as a small
FastAPI service so D2 can call it over HTTP.

**This deliverable has no AI in it anywhere.** It is pure, testable
agronomy math — see `02_Implementation_Guide.md` §2 for why this one
is yours to write and verify, not AI's.

---

## 1a. Integration Graph

```mermaid
flowchart LR
    OM[Open-Meteo API] --> ENG[D1 Engine<br/>FastAPI /advisory]
    ENG --> API[D2 Express API]
```

## 2. Scope

**In scope:**
- `engine/weather_client.py` — fetch daily Tmax/Tmin/precipitation
  from Open-Meteo for a given lat/lon.
- `engine/et0.py` — FAO-56 Hargreaves reference evapotranspiration.
- `engine/kc_table.py` — static crop-coefficient lookup (≥8 crops,
  3 growth stages each).
- `engine/advisory.py` — combines the above into a final irrigation
  decision.
- `engine/server.py` — FastAPI wrapper exposing `POST /advisory`.

**Out of scope:** persistence (D2), phrasing/AI (D3), scheduling (D3).

---

## 3. Preconditions

- D0's `engine/` folder exists with `requirements.txt`.
- Open-Meteo reachable (no API key required).

---

## 4. Integration Contract

### 4a. `et0.py` — FAO-56 Hargreaves formula

```python
def compute_et0(tmax: float, tmin: float, tmean: float, lat_deg: float, day_of_year: int) -> float:
    """
    ET0 = 0.0023 * (tmean + 17.8) * sqrt(tmax - tmin) * Ra
    Ra (extraterrestrial radiation) derived from lat_deg + day_of_year
    per FAO-56 Ch.3 equations 21-25. Returns ET0 in mm/day.
    Must be validated against FAO-56's own worked example
    (Ch.4, Example 17 or equivalent) within ~5% tolerance.
    """
```

### 4b. `kc_table.py`

```python
CROP_KC = {
    "tomato":  {"initial": 0.6, "mid": 1.15, "late": 0.8},
    "maize":   {"initial": 0.3, "mid": 1.2,  "late": 0.6},
    "wheat":   {"initial": 0.3, "mid": 1.15, "late": 0.4},
    "potato":  {"initial": 0.5, "mid": 1.15, "late": 0.75},
    # ... 4+ more, values from FAO-56 Table 12 (public domain)
}

def get_kc(crop: str, growth_stage: str) -> float:
    """Returns 1.0 (neutral) and logs a warning if crop/stage unknown
    — never raises."""
```

### 4c. `advisory.py`

```python
def get_irrigation_advisory(crop: str, lat: float, lon: float,
                             planting_date: str) -> dict:
    """
    1. Determine growth_stage from planting_date (simple day-count
       thresholds per crop — document assumptions here once decided).
    2. Fetch weather via weather_client (last 24h Tmax/Tmin/precip).
    3. et0 = compute_et0(...)
    4. kc = get_kc(crop, growth_stage)
    5. crop_water_need = et0 * kc
    6. irrigation_mm = max(0, crop_water_need - effective_rainfall)
    7. status = "irrigate_now" if irrigation_mm > 2
                else "rain_covers_it" if precip_today > crop_water_need
                else "hold"
    Never raises — internal failure returns:
    {"status": "error", "code": "ENGINE_EXCEPTION", "detail": "..."}
    """
```

### 4d. `server.py` — HTTP contract

```
POST /advisory
Request:  {"crop": "tomato", "lat": 31.6, "lon": -7.9, "planting_date": "2026-05-01"}
Response (success):
{
  "status": "success",
  "crop": "tomato",
  "irrigation_mm": 8.2,
  "irrigation_status": "irrigate_now",
  "et0": 4.1,
  "kc": 1.05
}
Response (error):
{"status": "error", "code": "ENGINE_EXCEPTION", "detail": "weather fetch timed out"}
```

---

## 5. Assets Required

None external beyond Open-Meteo (no key).

---

## 6. Test Procedure

```bash
cd engine
uvicorn server:app --port 8000 &
curl -X POST localhost:8000/advisory \
  -H "Content-Type: application/json" \
  -d '{"crop":"tomato","lat":31.6,"lon":-7.9,"planting_date":"2026-05-01"}'
```

Checklist:
- [ ] ET0 validated against a FAO-56 worked example within ~5%.
- [ ] Unknown crop name does not crash — returns neutral Kc, logs warning.
- [ ] Weather API unreachable → returns structured error JSON, not a
      500 stack trace or hang (enforce a ≤3s timeout).
- [ ] Endpoint responds for all 8+ crops in the Kc table.

---

## 7. Done Criteria

- [ ] `compute_et0` matches FAO-56 reference numbers within tolerance.
- [ ] `/advisory` never returns an unhandled 500 — always the
      documented success or error shape.
- [ ] No network calls beyond Open-Meteo anywhere in this layer.

---

## 8. Handoff Notes

- D2 calls `POST /advisory` once per plot during the daily batch —
  it must treat a timeout/error response as "skip this plot, log it,
  continue," never as a reason to fail the whole batch.
- Growth-stage-from-planting-date logic (§4c step 1) is a rough
  heuristic for MVP — document whatever thresholds you pick here so
  D2/D3 don't need to re-derive them.
