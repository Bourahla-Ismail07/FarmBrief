# FarmBrief — Implementation Guide

Companion to `01_System_Architecture.md`. This doc governs *how* to
build, test, and hand off each deliverable — conventions apply across
all deliverables, D0 through D05.

**Status:** updated to match the actual repo layout and local dev
workflow as of D04/D05 — the original §1 and §8 (docker-compose for
n8n, no frontend, no farmer self-service) no longer matched reality
and have been corrected here.

---

## 1. Repo Layout (whole project, current)

```
farmbrief/
├── engine/                  # D1 — Python, deterministic core
│   ├── weather_client.py
│   ├── et0.py
│   ├── kc_table.py
│   ├── advisory.py
│   ├── server.py            # FastAPI wrapper exposing POST /advisory
│   ├── requirements.txt
│   └── Dockerfile            # production packaging (see §8)
├── api/                       # D2, D04 — Node/Express + Postgres
│   ├── src/
│   │   ├── routes/            # farmers.js, plots.js, advisory.js, stats.js
│   │   ├── db/                 # schema.sql, 002_farmer_selfservice.sql, pool.js
│   │   └── index.js
│   ├── package.json
│   └── Dockerfile              # production packaging (see §8)
├── farmbrief-web/                # D05 — React (Vite)
│   ├── src/
│   │   ├── api/client.js
│   │   ├── lib/selfSession.js
│   │   ├── components/          # AppShell, DropletGauge, ui primitives
│   │   └── pages/                # Join.jsx, Dashboard.jsx, FarmerDetail.jsx, Settings.jsx
│   └── package.json
├── automation/                     # D3, D05 — n8n workflow exports
│   ├── workflow.json                # daily advisory (cron-triggered)
│   └── telegram_linking_workflow.json  # account linking (event-triggered)
├── docs/                             # all deliverable + brand docs, this file included
├── docker-compose.yml                 # production deployment, all services (§8)
├── .env.example
├── LICENSE
└── README.md                           # brand-forward entry point, points back to docs/
```

---

## 2. AI vs Human Split (the practice principle for this project)

| Task | Who | Why |
|---|---|---|
| FAO-56 ET0 formula (`et0.py`) | **You** | The core correctness exercise — get the Ra/latitude/day-of-year math right yourself, verify against FAO-56's own worked examples. |
| Kc lookup table structure | **You** (data copied from public FAO tables) | Organizing the lookup is the exercise; the numbers themselves are public domain, fine to copy. |
| Weather API client | AI | Boilerplate HTTP GET + JSON parsing — no learning lost letting AI draft it, you review it. |
| Express CRUD routes + Postgres schema | AI-heavy, you review | Standard patterns; your time is better spent understanding the generated code than typing it. |
| Engine ↔ API integration + error/timeout handling | **You** | This is the real systems-thinking practice: what happens when the engine call fails mid-batch. |
| n8n workflow wiring (both workflows) | **You** (in the visual canvas) | Fast to learn from one tutorial, and it's the automation skill this project is meant to build. |
| AI phrasing prompt + fallback template strings | AI drafts, **you** decide the fallback trigger logic | The *decision* of when to fall back is yours; the wording AI generates is disposable. |
| React frontend pages (D05) | AI-heavy, you review | Same reasoning as Express routes — standard CRUD/form patterns, not the learning target here. |
| Telegram linking flow's product rule (crop-before-link) | **You** decide the rule; implementation can be AI-drafted | The *decision* of when to enforce it, and enforcing it server-side not just in the UI, is the systems-thinking part. |
| docker-compose / Dockerfiles / config boilerplate | AI | Pure config, not a learning target. |

**Rule of thumb:** if getting it wrong would silently produce a wrong
irrigation number or hide a failure, you write/verify it yourself. If
getting it wrong just means slightly worse phrasing or boilerplate,
AI can own it.

---

## 3. Environment Variables

**Project root `.env`** (read by `engine/` and `api/`):
```
# engine
OPEN_METEO_BASE_URL=https://api.open-meteo.com/v1/forecast
ENGINE_PORT=8000

# api
DATABASE_URL=postgres://user:pass@host:5432/farmbrief
ENGINE_BASE_URL=http://localhost:8000
API_PORT=4000
```

**`farmbrief-web/.env`** (Vite, build-time):
```
VITE_API_BASE_URL=http://localhost:4000
VITE_TELEGRAM_BOT_USERNAME=YourFarmBriefBot
```

**n8n credentials** (set in the n8n UI, not env vars): Telegram bot
token, Groq API key. Shared across both workflows.

**Note on Docker:** if running via `docker-compose.yml`, env vars come
from that file's `environment:` blocks instead, and hostnames change
from `localhost` to service names (`postgres`, `engine`, `api`) — see
§8.

---

## 4. Testing Philosophy

- **Engine (D1):** near-100% coverage on the deterministic math path.
  Validate ET0 against FAO-56's own published example numbers — if
  your output isn't within ~5%, the formula is wrong, not the test.
- **API (D2, D04):** test both the happy path and every fallback path
  — engine-unreachable, DB-write-failure, linking-before-any-crop,
  repeat-linking (idempotency). A batch run must not crash if one
  plot's engine call times out; it should skip that plot and continue.
- **Automation (D3, D05):** manually test the AI-phrasing-succeeds
  path, the AI-phrasing-fails path (kill the API key temporarily), and
  — for the linking workflow — both a valid and an invalid `/start`
  code.
- **Golden rule (unchanged):** every fallback path is a mandatory
  test, not an optional one. A path that's never tested is a path that
  will silently break in production. This project has already caught
  two real bugs this way (a broken FAO-56 Ra formula, and a stats
  query assuming errors were persisted when they weren't) — both
  before shipping, because the fallback/edge case was actually tested
  rather than assumed correct.

---

## 5. Error-Handling Convention (applies to every layer)

- No layer may let an unhandled exception propagate to its caller.
- Every external call (weather API, DB, engine HTTP call, LLM call,
  Telegram send) is wrapped in a try/except with a defined fallback or
  a structured error result — never a bare crash.
- Timeouts are explicit and short (see architecture doc §5) — nothing
  blocks the daily batch indefinitely.
- Product rules with real consequences (e.g. "must have a crop before
  linking Telegram") are enforced **server-side**, not only in the UI
  — the UI gate is a convenience, not the actual safeguard.

---

## 6. Definition of Done (per deliverable)

- [ ] Runs standalone per its own test procedure, without needing the
      next layer built yet.
- [ ] Both primary and fallback paths tested, not just the happy path.
- [ ] No secrets committed — everything sensitive via `.env` (or n8n
      credentials, never inline in an exported workflow JSON).
- [ ] File structure matches the deliverable README exactly (no extra
      scope pulled forward from a later deliverable).

---

## 7. If a Gap or Contradiction Turns Up

Same rule as always: if a deliverable's README contradicts this doc or
the architecture doc, **stop and reconcile the docs first** — don't
quietly patch around it inside that deliverable's code. This document
itself is an example of that rule being followed: §1 and §8 were
corrected here once the actual repo layout and n8n setup diverged from
what D0/D3 originally described.

---

## 8. Local End-to-End Run

```bash
# terminal 1
cd engine && uvicorn server:app --port 8000 --reload

# terminal 2
cd api && npm run dev

# terminal 3
cd farmbrief-web && npm run dev

# terminal 4 — --tunnel is required for the Telegram linking workflow;
# Telegram refuses to register a localhost webhook
n8n start --tunnel
```
Import both `automation/workflow.json` and
`automation/telegram_linking_workflow.json` into n8n as separate
workflows, and publish/activate both (not just the manual "Execute
workflow" test run — that only fires once).

### Production run (when ready)

```bash
docker compose up -d
```
Requires: a real domain + reverse proxy + TLS in front of the `n8n`
service (Docker alone doesn't make a host publicly reachable to
Telegram), and the n8n workflows' API URLs updated from
`localhost:4000` to `api:4000` to match Docker's internal service-name
networking. See `01_System_Architecture.md` §6 for the full caveat
list before adopting this for a real deployment.