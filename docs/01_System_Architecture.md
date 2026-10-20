# FarmBrief — System Architecture

**Source of truth for scope.** Deliverable READMEs implement what's
specified here; if a deliverable contradicts this doc, fix this doc
first, don't quietly patch around it (see `02_Implementation_Guide.md` §7).

**Status:** updated to reflect D04 (farmer self-service + admin API)
and D05 (frontend + Telegram linking workflow). Original scope was
D0–D3 (Telegram-only MVP, admin-entry only) — sections below are
current, not historical.

---

## 1. High-Level Shape

```mermaid
flowchart LR
    subgraph Daily["Daily advisory (D1-D3)"]
        CRON[n8n Cron 06:00] -->|POST run-all| API[Express API]
        API -->|POST advisory| ENG[Python Engine]
        ENG -->|fetch weather| OM[Open-Meteo API]
        ENG --> API
        API --> DB[(Postgres)]
        API -->|batch results| CRON
        CRON -->|phrasing request| AI[Groq LLM API]
        AI --> CRON
        CRON -->|sendMessage| TG[Telegram Bot API]
    end

    subgraph Onboarding["Farmer onboarding (D04-D05)"]
        WEB[React frontend /join] -->|signup, add crop| API
        WEB -->|deep link tap| TGAPP[Telegram app]
        TGAPP -->|/start code| LINK[n8n Telegram Trigger]
        LINK -->|POST link-telegram| API
    end

    ADMIN[Co-op admin] -->|dashboard, stats| WEB
```

Layers, in dependency order:

```mermaid
flowchart LR
    D0[D0 Scaffolding] --> D1[D1 Engine]
    D1 --> D2[D2 API + DB]
    D2 --> D3[D3 n8n + Telegram]
    D2 --> D04[D04 Self-service + Admin API]
    D04 --> D05[D05 Frontend + Linking Workflow]
```

D1–D3 form the original Telegram-only MVP and remain fully
self-contained — D04/D05 extend the same API and database, they don't
replace this core loop.

---

## 2. Component Responsibilities

### 2a. Python Engine (deterministic core)
Owns the **only number that matters**: how many mm of water to apply.
Computed from FAO-56 Hargreaves ET0, a static crop-coefficient (Kc)
table, and effective rainfall. Pure function, no AI, no network state
beyond the one weather fetch. This is the credibility of the whole
product — it must never be replaced or "improved" by an LLM guess.

### 2b. Node/Express API + Postgres
System of record. Owns farmers, plots, and advisory history. Exposes
the daily batch endpoint n8n calls, plus (as of D04) self-service
signup, Telegram account linking, and admin read endpoints. Calls the
Python engine per plot and persists results. No agronomic logic lives
here — that's the engine's job; this layer only persists and
orchestrates.

### 2c. n8n Automation — two independent workflows
- **Daily Advisory** (D3): cron trigger → call the batch endpoint →
  for each result, generate a localized sentence (AI call with a
  template fallback) → send via Telegram.
- **Telegram Account Linking** (D05): event-triggered on every
  incoming Telegram message → parse a `/start <code>` command → call
  `POST /api/farmers/link-telegram` → reply confirming or explaining
  what's missing.

These run independently and don't share triggers, but do share the
same Telegram bot credential.

### 2d. React Frontend (D05)
Two audiences on one codebase: a public `/join` self-registration
wizard for farmers, and an authenticated-eventually (currently
**unauthenticated**, see §7) admin dashboard for co-op/NGO staff. Talks
only to the Express API — never directly to the engine, Postgres, or
Telegram.

### 2e. AI Usage Boundary (explicit, non-negotiable)
AI is used for exactly one thing in the daily-advisory path: turning a
structured JSON result into a warm, localized sentence. **AI never
determines the mm value, the status, or any agronomic decision.** If
the AI call fails or times out, a static per-language template string
is used instead. This boundary must hold even as the product grows.
(The Telegram-linking workflow's confirmation replies are plain
templates, not AI-generated at all — see D05 §6.)

---

## 3. Data Flow

### 3a. Daily advisory cycle (unchanged from original D1-D3 scope)
1. n8n cron fires at a configured local time (default 06:00).
2. n8n calls `POST /api/advisory/run-all` on the Express API.
3. Express loads all active plots from Postgres.
4. For each plot, Express calls the Python engine's `POST /advisory`.
5. Engine fetches weather, computes ET0 → Kc → irrigation_mm → status,
   returns JSON. Never raises — internal failure returns a structured
   error object instead.
6. Express stores the result in `advisory_history` and returns the
   full batch to n8n.
7. n8n loops the batch: AI phrasing with template fallback, sends via
   Telegram.

### 3b. Farmer onboarding cycle (D04-D05)
1. Farmer opens `/join`, creates an account (`POST /api/farmers` — no
   `telegram_chat_id` required at this point).
2. Farmer adds their first crop (`POST /api/plots`).
3. Frontend shows a Telegram deep link built from the signup
   response's `linking_code`.
4. Farmer taps it, hits Start in Telegram.
5. n8n's Telegram Trigger workflow receives the `/start <code>`
   message, calls `POST /api/farmers/link-telegram`.
6. Express verifies the code, **enforces that at least one crop
   already exists** (`NO_PLOTS_YET` otherwise — server-side, not just
   a UI gate), and marks the farmer linked.
7. `/join`'s polling picks up the linked state within ~3s; the farmer
   now receives the daily advisory cycle (3a) going forward.

---

## 4. External Services (all free-tier)

| Service | Used for | Auth | Notes |
|---|---|---|---|
| Open-Meteo | daily weather (Tmax/Tmin/precip) | none (no key) | free, no rate-limit issues at this scale |
| Telegram Bot API | message delivery + inbound linking | bot token via BotFather | one bot, shared by both n8n workflows |
| Groq API (or similar free LLM tier) | daily-advisory phrasing only | API key | optional dependency — system must run without it |
| Supabase or Neon | Postgres hosting | connection string | free tier sufficient for MVP scale |
| Render/Railway free web service | hosting Express + FastAPI | none | or run both locally during MVP validation |

---

## 5. Non-Functional Requirements

- **Timeout budget:** weather fetch ≤ 3s, AI phrasing ≤ 3s. Both must
  have a fallback path so one slow external call never blocks the
  whole daily batch.
- **Never raise to the caller:** every external call (weather, AI,
  Telegram, engine) is wrapped; failures degrade to a documented
  fallback, never an unhandled exception that kills a batch run.
- **Multi-language:** `en`, `fr`, `ar` supported for the daily advisory
  content. The Telegram-linking confirmation replies (D05) are
  currently English-only — a known, flagged scope cut, not an
  oversight.
- **Idempotency:** re-running `run-all` for the same day does not send
  duplicate Telegram messages (`UNIQUE (plot_id, advisory_date)`).
  Re-tapping a Telegram deep link is also idempotent
  (`ALREADY_LINKED`, not an error).
- **Server-side enforcement, not just UI gates:** the "must have a
  crop before linking Telegram" rule is enforced in the API
  (`NO_PLOTS_YET`), not only in the frontend — a direct API/n8n call
  cannot bypass it.
- **Privacy:** store only what's needed to deliver the service
  (Telegram chat_id, plot location, crop, planting date). No farmer
  PII beyond a name and contact method.

---

## 6. Deployment Topology

**Local development (current, actual setup):**
- Postgres: local instance or Supabase/Neon.
- Engine + API: run directly (`uvicorn`, `node`) on the dev machine.
- Frontend: `npm run dev` (Vite).
- n8n: run via `npm` directly on the dev machine, **not** Docker —
  `n8n start --tunnel` (or an ngrok tunnel + `WEBHOOK_URL` env var) is
  required for the Telegram Trigger workflow, since Telegram refuses
  to register a `localhost` webhook. This superseded the original D0
  plan of running n8n via `docker-compose` locally — the npm approach
  turned out simpler for solo local dev and is what's actually in use.

**Production (ready, not yet deployed):**
- A root-level `docker-compose.yml` bundles Postgres, engine, API, and
  n8n for single-VPS deployment. Containers reach each other by
  **service name** (`api`, `engine`, `postgres`), not `localhost` —
  n8n workflow URLs need updating from `localhost:4000` to `api:4000`
  if/when this is adopted. A real domain + reverse proxy + TLS is
  still required for Telegram's webhook regardless of containerization
  — Docker alone doesn't make a host publicly reachable.
- Frontend: static build (`npm run build`), deployable to
  Render/Netlify/Vercel or served alongside the API.

---

## 7. Explicit Out-of-Scope (current)

- Soil sensors / IoT ingestion.
- **Admin authentication** — the dashboard is currently fully
  unauthenticated. This is the single highest-priority gap before any
  real (non-personal-testing) launch.
- Payment/billing integration.
- Any AI-generated agronomic recommendation beyond phrasing.
- Persisted failure tracking (`advisory_history` only stores
  successful runs — see D04 §6 for the specific limitation this causes
  in the stats endpoint).
- Plot editing/deactivation UI (schema already supports it via the
  `active` column; no route/UI built yet).