# Deliverable D05 — Frontend: Farmer Onboarding & Admin Dashboard

**Layer:** React (Vite) + n8n
**Depends on:** D04 (backend self-service + admin API)
**Required by:** nothing — completes the MVP's web surface

---

## 1a. Integration Graph

```mermaid
flowchart LR
    Farmer[Farmer's phone] -->|/join| Web[React app]
    Web -->|self-signup, add crop| D04[D04 API]
    Web -->|deep link tap| TG[Telegram app]
    TG -->|/start code| N8N[n8n Telegram Trigger]
    N8N -->|POST link-telegram| D04
    Admin[Co-op admin] -->|dashboard, farmer detail| Web
```

---

## 1. Purpose

Two audiences, two surfaces, sharing one React app:

- **Farmers** — self-register at a public `/join` URL: create an
  account, add their first crop, then get a Telegram deep link. No
  admin involvement required.
- **Admins** (co-op/NGO) — read-only dashboard: stats overview, farmer
  list, tap a farmer to see their crops. Admins no longer manually
  enter farmer data (that was D2's original, admin-only flow — this
  deliverable retires it in favor of self-service).

---

## 2. Scope

**In scope:**
- `pages/Join.jsx` — 3-step farmer wizard (account → crop → connect
  Telegram), with resume-after-refresh support.
- `pages/FarmerDetail.jsx` — admin's per-farmer crop view.
- `pages/Dashboard.jsx` — rewritten: stats cards + real farmer list
  (via D04's `GET /api/farmers`), replacing the old localStorage-based
  farmer list.
- `lib/selfSession.js` — lets a farmer's own device resume an
  in-progress signup.
- `automation/telegram_linking_workflow.json` — new n8n workflow: a
  Telegram Trigger that completes the linking loop D04 exposes.

**Removed:** `pages/Register.jsx` (the old admin-manual-entry form —
its underlying API contract changed in D04 and no longer fits this
flow) and `lib/localRegistry.js` (existed only because D2 had no
list-all endpoint; superseded by D04's real `GET /api/farmers`).

**Out of scope:** plot editing/deactivation UI, multi-admin auth,
billing — all still Phase 2+ per the original brand doc.

---

## 3. Preconditions

- D04's migration and endpoints are live and reachable.
- CORS enabled on the Express API (`app.use(cors())`) — required for
  any browser-based frontend to reach it at all; flagged and fixed
  during this deliverable, since D2/D04's API had no CORS middleware
  until now.
- `.env`: `VITE_TELEGRAM_BOT_USERNAME` set to your real bot's
  `@username` (no `@`) — used client-side to build the deep link.

---

## 4. The Farmer Flow (`/join`)

1. **Create account** — name + language. Calls D04's
   `POST /api/farmers` (no `telegram_chat_id` — that field no longer
   exists in this request). Response includes `linking_code`.
2. **Add first crop** — crop, location (geolocation button or manual
   entry), planting date. Calls existing `POST /api/plots`.
3. **Connect Telegram** — shows
   `https://t.me/<bot>?start=<linking_code>` as a tappable button.
   Polls `GET /api/farmers/:id` every 3s to detect
   `telegram_linked: true` and auto-advance to a success screen — no
   manual refresh needed.

If the farmer leaves mid-flow and comes back, `selfSession.js` resumes
them at the right step rather than starting over.

**Why gate the deep link behind step 2, not show it immediately at
step 1:** this is the actual product rule from the original request —
a farmer must have at least one crop before their Telegram is useful
(there'd be nothing to advise on otherwise). D04 also enforces this
server-side (`NO_PLOTS_YET`), so even if this UI were bypassed, the
backend still refuses to link an account with zero crops.

---

## 5. The Admin Flow

- `Dashboard.jsx` — stats cards (`total_farmers`, `linked_farmers`,
  `total_plots`, today's success count) from
  `GET /api/stats/overview`, plus the farmer list from
  `GET /api/farmers`, each row showing a connected/not-connected badge
  and crop count. A "Copy /join link" affordance lets the admin share
  the signup URL directly instead of registering farmers by hand.
- `FarmerDetail.jsx` — tapping a farmer shows their crops. **Known
  gap, flagged not faked:** the per-plot gauge shows a neutral
  placeholder, not a real latest-irrigation number — D2 never grew a
  `GET /api/plots/:id/history` endpoint, so there's nothing real to
  show yet. Recommended next step if this matters: add that endpoint
  reading the most recent `advisory_history` row per plot.

---

## 6. The n8n Piece — Completing the Linking Loop

D04's `POST /api/farmers/link-telegram` needs something to actually
call it when a farmer taps their deep link and hits **Start** in
Telegram. That's `telegram_linking_workflow.json` — a **second,
separate** n8n workflow from D3's daily-advisory one:

```mermaid
flowchart LR
    TT[Telegram Trigger] --> PC[Parse /start code]
    PC --> HC{Has code?}
    HC -->|yes| LA[POST link-telegram]
    HC -->|no| NC[No-code reply]
    LA --> BR[Build reply text]
    BR --> SR[Send reply]
    NC --> SR
```

Import it separately from D3's workflow (they run independently — one
is cron-triggered daily, this one is event-triggered on every incoming
Telegram message). Requires the same Telegram bot credential as D3's
"Send Telegram" node — reuse it, don't create a second bot.

**Known scope cut:** the linking-confirmation replies are English-only
for this MVP, unlike the fully trilingual daily advisory messages
(D3). This is a one-time system message, not the recurring farmer-
facing content — lower stakes to leave for a later pass. Flagged here
rather than silently shipped as if it were trilingual.

---

## 7. Test Procedure

**Backend build check (already covered by D04):**
```bash
psql "$DATABASE_URL" -f api/src/db/002_farmer_selfservice.sql
```

**Frontend build check:**
```bash
cd farmbrief-web
npm install
npm run build   # must complete with 0 errors — catches import/JSX mistakes
npm run dev
```

**Manual end-to-end:**
1. Open `http://localhost:5173/join` in a browser.
2. Create an account, add a crop, tap "Open Telegram."
3. Hit Start in the bot chat.
4. Import and activate `telegram_linking_workflow.json` in n8n first —
   confirm the workflow fires on your `/start` message and the
   `/join` page's polling picks up the linked state within ~3s without
   a manual refresh.
5. Open `http://localhost:5173/` (admin dashboard) — confirm the new
   farmer appears in the list with a "Connected" badge and correct
   crop count, and stats cards reflect the new totals.
6. Click into that farmer — confirm their crop shows on the detail page.

Checklist:
- [ ] `npm run build` completes with 0 errors.
- [ ] Farmer cannot reach step 3's Telegram link without first
      completing step 2 (crop).
- [ ] Backend rejects linking with `NO_PLOTS_YET` if step 2 is somehow
      skipped (already covered in D04, worth re-confirming here at the
      UI level too).
- [ ] `/join` page auto-detects a completed link within one poll
      interval (~3s), no manual refresh.
- [ ] Admin dashboard's farmer count, linked count, and plot count
      match reality after a fresh signup.

---

## 8. Done Criteria

- [ ] `/join` fully functional end-to-end against a real D04 backend.
- [ ] Admin dashboard reads exclusively from real endpoints — no
      localStorage-based farmer list remains anywhere in the app.
- [ ] `telegram_linking_workflow.json` imports cleanly and completes
      the loop D04 exposes.
- [ ] Old `Register.jsx` / `localRegistry.js` fully removed, no dangling imports.

---

## 9. Handoff Notes (Phase 2)

- Plot editing/deactivation UI is the natural next admin feature —
  the `active` column already exists in the schema (D2), just needs a
  route + UI.
- `GET /api/plots/:id/history` (flagged in §5) would let
  `FarmerDetail.jsx` show real, not placeholder, gauge data.
- Multi-language linking-confirmation replies (flagged in §6) if this
  becomes a real deployment rather than a personal MVP test.
