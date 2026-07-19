# FarmBrief — System Architecture

**Source of truth for scope.** Deliverable READMEs (`D0`–`D3`) implement
what's specified here; if a deliverable contradicts this doc, fix this
doc first, don't quietly patch around it (see `02_Implementation_Guide.md` §7).

---

## 1. High-Level Shape

```mermaid
flowchart LR
    CRON[n8n Cron 06:00] -->|POST run-all| API[Express API]
    API -->|POST advisory| ENG[Python Engine]
    ENG -->|fetch weather| OM[Open-Meteo API]
    ENG --> API
    API --> DB[(Postgres)]
    API -->|batch results| CRON
    CRON -->|phrasing request| AI[Groq LLM API]
    AI --> CRON
    CRON -->|sendMessage| TG[Telegram Bot API]
```

Three independently-testable layers, matching the dependency style of
the reference project:

```mermaid
flowchart LR
    D0[D0 Scaffolding] --> D1[D1 Engine]
    D1 --> D2[D2 API + DB]
    D2 --> D3[D3 n8n + Telegram]
```

L1, L2, L3 can each be fully tested standalone before wiring to the
next — same principle as the reference docs' "every deliverable is
self-contained."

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
a small internal HTTP contract that n8n calls once a day. Calls the
Python engine (via a thin FastAPI wrapper) per plot and persists the
result. No business logic beyond orchestration + persistence — the
math lives in the engine, not here.

### 2c. n8n Automation
Owns **scheduling and delivery**, not calculation. Cron trigger →
call the API's batch endpoint → for each result, generate a
localized sentence (AI call with a template fallback) → send via
Telegram. This is the only layer that talks to external delivery
channels.

### 2d. AI Usage Boundary (explicit, non-negotiable)
AI is used for exactly one thing: turning a structured JSON result
into a warm, localized sentence. **AI never determines the mm value,
the status, or any agronomic decision.** If the AI call fails or
times out, a static per-language template string is used instead —
same hedge-fallback pattern as a live-data check with a cached
fallback. This boundary must hold even as the product grows.

---

## 3. Data Flow (one daily cycle)

1. n8n cron fires at a configured local time (default 06:00).
2. n8n calls `POST /api/advisory/run-all` on the Express API.
3. Express loads all active plots from Postgres.
4. For each plot, Express calls the Python engine's
   `POST /advisory` endpoint with `{crop, lat, lon, planting_date}`.
5. Python engine fetches weather (Open-Meteo), computes ET0 → Kc →
   irrigation_mm → status, returns JSON. Never raises — on internal
   failure returns a structured error object instead (see D1 §6).
6. Express stores the result in `advisory_history` and returns the
   full batch to n8n.
7. n8n loops the batch: for each row, attempt AI phrasing (Groq free
   tier); on failure/timeout, use the locale template. Send via
   Telegram to the plot's `telegram_chat_id`.
8. n8n logs delivery success/failure per plot (for later retry/report
   — not required for MVP, useful for Phase 2 admin dashboard).

---

## 4. External Services (all free-tier)

| Service | Used for | Auth | Notes |
|---|---|---|---|
| Open-Meteo | daily weather (Tmax/Tmin/precip) | none (no key) | free, no rate-limit issues at this scale |
| Telegram Bot API | message delivery | bot token via BotFather | free, no volume limits relevant here |
| Groq API (or similar free LLM tier) | phrasing only | API key | optional dependency — system must run without it |
| Supabase or Neon | Postgres hosting | connection string | free tier sufficient for MVP scale |
| Render/Railway free web service | hosting Express + FastAPI | none | or run both locally during MVP validation |

---

## 5. Non-Functional Requirements

- **Timeout budget:** weather fetch ≤ 3s, AI phrasing ≤ 3s. Both must
  have a fallback path so one slow external call never blocks the
  whole daily batch.
- **Never raise to the caller:** every external call (weather, AI,
  Telegram) is wrapped; failures degrade to a documented fallback,
  never an unhandled exception that kills the batch run.
- **Multi-language:** `en`, `fr`, `ar` supported from day one at the
  template level (mirrors the reference project's locale pattern) —
  even if only `en` is used in initial real-world testing.
- **Idempotency:** re-running `run-all` for the same day should not
  send duplicate Telegram messages — `advisory_history` is keyed by
  `(plot_id, date)` to prevent double-sends on retry.
- **Privacy:** store only what's needed to deliver the service
  (Telegram chat_id, plot location, crop, planting date). No farmer
  PII beyond a name and contact method.

---

## 6. Deployment Topology (MVP)

- Postgres: Supabase or Neon (managed, free tier).
- Express + FastAPI engine: can run as two processes on one small
  free-tier host (Render/Railway) or entirely on your own machine
  during validation — no infra spend required to prove the concept.
- n8n: `docker-compose` locally is sufficient for MVP; move to a
  hosted n8n or Render deployment only once you have real users
  depending on the daily send.

---

## 7. Explicit Out-of-Scope (this architecture doc)

- Soil sensors / IoT ingestion.
- Multi-tenant auth/roles (co-op admin vs farmer) — Phase 2.
- Payment/billing integration — Phase 2.
- Any AI-generated agronomic recommendation beyond phrasing.
- A farmer-facing web app — Telegram is the full v1 surface.
