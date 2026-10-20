# Deliverable D2 — Backend API + Database

**Layer:** Node/Express + Postgres
**Depends on:** D0, D1 (calls the engine over HTTP)
**Required by:** D3 (n8n calls this daily)

**Status:** the schema and `POST/GET /api/farmers` contract below were
extended by `D04_backend_farmer_selfservice_and_stats.md` —
`telegram_chat_id` is now nullable, `linking_code` and
`telegram_linked_at` were added, and `GET /api/farmers` (list-all) is
now real. This doc still accurately describes `plots`,
`advisory_history`, and the `run-all` batch endpoint, which D04 left
untouched — read D04 alongside this one, not instead of it.

---

## 1. Purpose

System of record for farmers, plots, and advisory history. Orchestrates
the daily batch: load active plots → call D1's engine per plot →
persist → return the batch to n8n. No agronomic logic lives here —
that's D1's job; this layer only persists and orchestrates.

---

## 1a. Integration Graph

```mermaid
flowchart LR
    N8N[D3 n8n] -->|POST run-all| API[D2 Express API]
    API -->|POST advisory| ENG[D1 Engine]
    API --> DB[(Postgres)]
    API --> N8N
```

## 2. Scope

**In scope:** Postgres schema, CRUD routes for farmers/plots, the
batch orchestration endpoint, engine-call error handling.

**Out of scope:** phrasing/AI, Telegram delivery, scheduling (all D3).

---

## 3. Preconditions

- D0's Postgres instance and connection string exist.
- D1's `/advisory` endpoint is reachable and tested standalone.

---

## 4. Database Schema

```sql
CREATE TABLE farmers (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  telegram_chat_id TEXT NOT NULL UNIQUE,
  language      TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','fr','ar')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE plots (
  id              SERIAL PRIMARY KEY,
  farmer_id       INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  crop            TEXT NOT NULL,
  lat             DOUBLE PRECISION NOT NULL,
  lon             DOUBLE PRECISION NOT NULL,
  planting_date   DATE NOT NULL,
  active          BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE advisory_history (
  id                SERIAL PRIMARY KEY,
  plot_id           INTEGER NOT NULL REFERENCES plots(id) ON DELETE CASCADE,
  advisory_date     DATE NOT NULL,
  irrigation_mm     NUMERIC(6,2),
  irrigation_status TEXT,          -- 'irrigate_now' | 'hold' | 'rain_covers_it' | 'error'
  et0               NUMERIC(6,2),
  kc                NUMERIC(4,2),
  raw_engine_response JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (plot_id, advisory_date)   -- idempotency: one result per plot per day
);

CREATE INDEX idx_plots_active ON plots(active);
CREATE INDEX idx_advisory_history_date ON advisory_history(advisory_date);
```

The `UNIQUE (plot_id, advisory_date)` constraint is what prevents
duplicate Telegram sends if n8n's daily run is retried — insert with
`ON CONFLICT (plot_id, advisory_date) DO NOTHING` and treat a
zero-row insert as "already sent today, skip."

---

## 5. API Contracts

### `POST /api/farmers`
Request:
```json
{"name": "Amina K.", "telegram_chat_id": "123456789", "language": "fr"}
```
Response `201`:
```json
{"id": 1, "name": "Amina K.", "telegram_chat_id": "123456789", "language": "fr"}
```

### `GET /api/farmers/:id`
Response `200`: same shape as above, `404` if not found.

### `POST /api/plots`
Request:
```json
{"farmer_id": 1, "crop": "tomato", "lat": 31.6, "lon": -7.9, "planting_date": "2026-05-01"}
```
Response `201`: the created plot row.

### `GET /api/plots?farmer_id=1`
Response `200`: array of plot rows.

### `POST /api/advisory/run-all`
No request body. This is the endpoint n8n's daily cron calls.

Response `200`:
```json
{
  "date": "2026-07-19",
  "results": [
    {
      "plot_id": 4,
      "farmer_id": 1,
      "telegram_chat_id": "123456789",
      "language": "fr",
      "crop": "tomato",
      "status": "success",
      "irrigation_mm": 8.2,
      "irrigation_status": "irrigate_now",
      "et0": 4.1,
      "kc": 1.05
    },
    {
      "plot_id": 5,
      "farmer_id": 2,
      "telegram_chat_id": "987654321",
      "language": "en",
      "crop": "maize",
      "status": "error",
      "code": "ENGINE_UNREACHABLE"
    }
  ],
  "skipped_already_sent": [7]
}
```

**Contract rule:** a per-plot engine failure never fails the whole
request — it appears in `results` with `status: "error"` so D3 can
decide whether to send a decline message or simply skip it, and the
HTTP status is always `200` for a batch that ran (even if individual
plots failed). A `500` is reserved for the batch itself failing to
run at all (e.g. DB unreachable).

---

## 6. Integration Contract (Express ↔ Engine)

```js
// pseudocode for the run-all handler
for (const plot of activePlots) {
  try {
    const res = await axios.post(`${ENGINE_BASE_URL}/advisory`, {
      crop: plot.crop, lat: plot.lat, lon: plot.lon,
      planting_date: plot.planting_date
    }, { timeout: 3000 });
    // insert into advisory_history, ON CONFLICT DO NOTHING
  } catch (err) {
    // log, push {plot_id, status:"error", code:"ENGINE_UNREACHABLE"} to results
    // continue loop — never abort the batch
  }
}
```

---

## 7. Assets Required

- D0's Postgres connection string.
- D1's engine running and reachable at `ENGINE_BASE_URL`.

---

## 8. Test Procedure

```bash
# seed
curl -X POST localhost:4000/api/farmers -d '{"name":"Test Farmer","telegram_chat_id":"1","language":"en"}' -H 'Content-Type: application/json'
curl -X POST localhost:4000/api/plots -d '{"farmer_id":1,"crop":"tomato","lat":31.6,"lon":-7.9,"planting_date":"2026-05-01"}' -H 'Content-Type: application/json'

# run
curl -X POST localhost:4000/api/advisory/run-all
```

Checklist (mandatory: both primary and fallback path):
- [ ] Engine reachable → `results` contains a `success` row with a
      real `irrigation_mm`.
- [ ] Engine unreachable (stop the D1 process) → `run-all` still
      returns `200` with an `error`-status row per affected plot, no
      crash.
- [ ] Running `run-all` twice on the same day → second run's
      already-sent plots appear in `skipped_already_sent`, no
      duplicate `advisory_history` rows.

---

## 9. Done Criteria

- [ ] Schema in §4 applied, `UNIQUE (plot_id, advisory_date)` verified.
- [ ] All endpoints in §5 implemented and matching the documented
      shapes exactly.
- [ ] Batch endpoint never returns `500` due to a single plot's
      engine failure.

---

## 10. Handoff Notes

- D3 calls `POST /api/advisory/run-all` from n8n's cron trigger and
  loops the `results` array — `status: "error"` rows should get a
  generic decline message (from D3's locale templates) rather than
  being silently dropped, so the farmer isn't left with no message.
- `language` on each result row is what D3 uses to pick the correct
  locale template/AI prompt language.