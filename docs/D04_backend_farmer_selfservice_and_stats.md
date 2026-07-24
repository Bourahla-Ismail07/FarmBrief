# Deliverable D04 — Backend: Farmer Self-Service & Admin API

**Layer:** Node/Express + Postgres (extends D2)
**Depends on:** D2 (backend API + DB), D0
**Required by:** D05 (frontend — farmer onboarding + admin dashboard)

---

## 1a. Integration Graph

```mermaid
flowchart LR
    D05[D05 Frontend] -->|self-signup, admin views| D04[D04 Backend additions]
    N8N[D3-style n8n Telegram Trigger] -->|POST link-telegram| D04
    D04 --> DB[(Postgres)]
```

---

## 1. Purpose

D2's original contract assumed an **admin** enters a farmer's Telegram
chat ID by hand. This deliverable adds a **self-service** path: a
farmer creates their own account, adds a crop, and only then gets a
Telegram deep link to connect their own chat — no admin required. It
also adds the two read endpoints an admin dashboard needs (list all
farmers, stats overview) that D2 never had to expose.

**Product rule enforced server-side, not just in the UI:** a farmer
cannot link Telegram before adding at least one crop. This mirrors the
project's standing principle of never trusting a single layer — the
frontend gates this in the UI (D05), but a direct API/n8n call must
not be able to bypass it either.

---

## 2. Scope

**In scope:**
- Migration: `telegram_chat_id` becomes nullable, adds `linking_code`
  and `telegram_linked_at` to `farmers`.
- `POST /api/farmers` — changed contract: no longer requires
  `telegram_chat_id`; generates and returns a `linking_code`.
- `POST /api/farmers/link-telegram` — new. Called by an n8n Telegram
  Trigger workflow (D05) after a farmer taps their deep link.
- `GET /api/farmers` — new. List-all for the admin dashboard.
- `GET /api/stats/overview` — new. Admin dashboard summary counts.

**Out of scope:** any frontend code (D05), the n8n Telegram-linking
workflow itself (D05), farmer/plot editing or deactivation UI.

---

## 3. Preconditions

- D2's schema and endpoints already applied and working.
- A bot username to build the deep link from — this lives in the
  **frontend's** env (`VITE_TELEGRAM_BOT_USERNAME`), not here; this
  layer only issues the `linking_code`, it doesn't know or care what
  the deep link URL looks like.

---

## 4. Migration

Run once, against an existing D2 database:
```bash
psql "$DATABASE_URL" -f src/db/002_farmer_selfservice.sql
```
Idempotent — safe to re-run. Existing farmers created via the old
admin-entry flow (D2) are backfilled with a random `linking_code` and
marked `telegram_linked_at = created_at` (they already had a chat ID,
so they count as already-linked).

---

## 5. API Contracts

### `POST /api/farmers` (changed from D2)
Request:
```json
{"name": "Amina K.", "language": "fr"}
```
Response `201`:
```json
{"id": 1, "name": "Amina K.", "language": "fr", "linking_code": "9e4d4051900d", "telegram_linked_at": null}
```
`telegram_chat_id` is **no longer part of this request** — it's
supplied later via `link-telegram`, never at signup.

### `GET /api/farmers/:id` (changed from D2)
Now also returns `linking_code` and `telegram_linked` (boolean).

### `GET /api/farmers` (new)
Response `200`:
```json
[
  {"id": 1, "name": "Amina K.", "language": "fr", "telegram_linked_at": "2026-07-22T10:05:24.284Z",
   "telegram_linked": true, "active_plot_count": 1}
]
```
One query, joined with `plots`, so the admin farmer-list view doesn't
need N follow-up requests per farmer.

### `POST /api/farmers/link-telegram` (new)
Request:
```json
{"linking_code": "9e4d4051900d", "telegram_chat_id": "555666777"}
```
Response `200` (success):
```json
{"status": "success", "code": "LINKED", "farmer_id": 1, "name": "Amina K.", "language": "fr"}
```
Response `200` (idempotent repeat — already linked):
```json
{"status": "success", "code": "ALREADY_LINKED", "farmer_id": 1, "name": "Amina K.", "language": "fr"}
```
Response `400` (no crop added yet):
```json
{"status": "error", "code": "NO_PLOTS_YET", "farmer_id": 1, "name": "Amina K.", "language": "fr"}
```
Response `404` (bad/unknown code):
```json
{"status": "error", "code": "INVALID_LINKING_CODE"}
```

### `GET /api/stats/overview` (new)
Response `200`:
```json
{
  "total_farmers": 12,
  "linked_farmers": 9,
  "total_plots": 15,
  "today": {"date": "2026-07-22", "success": 13, "not_run_or_error": 2}
}
```

---

## 6. Known limitation — flagged, not silently faked

`advisory_history` (from D2) only ever stores **successful** runs — an
engine/DB failure is returned transiently in the `run-all` response
but never written to the DB. This means `/api/stats/overview` cannot
currently distinguish "failed today" from "hasn't run yet" — both fall
into one combined `not_run_or_error` figure. A first, tempting
implementation of this endpoint queried `advisory_history` for an
`error` count that could never exist given the current schema — caught
in testing, not shipped. If per-plot failure tracking becomes
important later, it needs a deliberate schema addition (e.g. a
persisted `advisory_errors` table), not a query fix.

---

## 7. Test Procedure

Verified against a live Postgres instance (not just syntax-checked):
```bash
# 1. Self-registration works with no telegram_chat_id
curl -X POST localhost:4000/api/farmers -H "Content-Type: application/json" \
  -d '{"name":"Amina Test","language":"fr"}'

# 2. Linking BEFORE any plot exists must be rejected
curl -X POST localhost:4000/api/farmers/link-telegram -H "Content-Type: application/json" \
  -d '{"linking_code":"<code from step 1>","telegram_chat_id":"555666777"}'
# expect: {"status":"error","code":"NO_PLOTS_YET",...}

# 3. Add a plot, then re-link — should now succeed
curl -X POST localhost:4000/api/plots -H "Content-Type: application/json" \
  -d '{"farmer_id":1,"crop":"tomato","lat":31.95,"lon":5.32,"planting_date":"2026-05-01"}'
curl -X POST localhost:4000/api/farmers/link-telegram -H "Content-Type: application/json" \
  -d '{"linking_code":"<code>","telegram_chat_id":"555666777"}'
# expect: {"status":"success","code":"LINKED",...}

# 4. Re-linking again (idempotency) must not error
curl -X POST localhost:4000/api/farmers/link-telegram -H "Content-Type: application/json" \
  -d '{"linking_code":"<code>","telegram_chat_id":"555666777"}'
# expect: {"status":"success","code":"ALREADY_LINKED",...}

# 5. Admin views
curl localhost:4000/api/farmers
curl localhost:4000/api/stats/overview
```

Checklist:
- [ ] Migration runs clean on both an empty DB and a DB with pre-existing D2 data.
- [ ] Signup never requires/accepts `telegram_chat_id`.
- [ ] Linking is rejected with `NO_PLOTS_YET` before any plot exists.
- [ ] Linking succeeds once a plot exists, and is idempotent on repeat.
- [ ] `GET /api/farmers` returns correct `active_plot_count` as a real
      integer (not a string — Postgres `COUNT()` returns `bigint`,
      which `pg` keeps as a string unless explicitly cast; cast with
      `::int` in the query).
- [ ] `GET /api/stats/overview` numbers match manual counts against the DB.

---

## 8. Done Criteria

- [ ] All 5 endpoints in §5 implemented exactly as documented.
- [ ] `NO_PLOTS_YET` enforcement is server-side, not just UI-side.
- [ ] Migration is idempotent (safe to re-run).
- [ ] D2's existing endpoints (`GET /api/plots`, `POST /api/plots`,
      `POST /api/advisory/run-all`) are untouched.

---

## 9. Handoff Notes

- D05 builds the deep link as `https://t.me/<VITE_TELEGRAM_BOT_USERNAME>?start=<linking_code>`
  — entirely client-side string construction, no new backend field needed.
- D05's n8n Telegram Trigger workflow is the only caller of
  `POST /api/farmers/link-telegram` — it is not meant to be called
  directly by the frontend.
- CORS must be enabled on the Express app (`app.use(cors())`) for any
  of this to be reachable from a browser-based frontend — see D05.
