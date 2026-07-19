# FarmBrief — Implementation Guide

Companion to `01_System_Architecture.md`. This doc governs *how* to
build, test, and hand off each deliverable — conventions apply across
D0–D3.

---

## 1. Repo Layout (whole project)

```
farmbrief/
├── engine/                 # D1 — Python, deterministic core
│   ├── weather_client.py
│   ├── et0.py
│   ├── kc_table.py
│   ├── advisory.py
│   └── server.py           # thin FastAPI wrapper exposing POST /advisory
├── api/                     # D2 — Node/Express + Postgres
│   ├── src/
│   │   ├── routes/
│   │   ├── db/
│   │   └── index.js
│   └── package.json
├── automation/               # D3 — n8n
│   ├── docker-compose.yml
│   └── workflow.json         # exported n8n workflow
├── .env.example
└── README.md                 # points back to this doc set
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
| n8n workflow wiring | **You** (in the visual canvas) | Fast to learn from one tutorial, and it's the automation skill this project is meant to build. |
| AI phrasing prompt + fallback template strings | AI drafts, **you** decide the fallback trigger logic | The *decision* of when to fall back is yours; the wording AI generates is disposable. |
| docker-compose / config boilerplate | AI | Pure config, not a learning target. |

**Rule of thumb:** if getting it wrong would silently produce a wrong
irrigation number or hide a failure, you write/verify it yourself. If
getting it wrong just means slightly worse phrasing or boilerplate,
AI can own it.

---

## 3. Environment Variables (`.env.example`)

```
# engine
OPEN_METEO_BASE_URL=https://api.open-meteo.com/v1/forecast
ENGINE_PORT=8000

# api
DATABASE_URL=postgres://user:pass@host:5432/farmbrief
ENGINE_BASE_URL=http://localhost:8000
API_PORT=4000

# automation (used inside n8n nodes, not committed)
TELEGRAM_BOT_TOKEN=
GROQ_API_KEY=
```

---

## 4. Testing Philosophy

- **Engine (D1):** near-100% coverage on the deterministic math path.
  Validate ET0 against FAO-56's own published example numbers — if
  your output isn't within ~5%, the formula is wrong, not the test.
- **API (D2):** test both the happy path and the engine-unreachable
  path (batch run must not crash if one plot's engine call times out
  — it should skip that plot and continue, logging the failure).
- **Automation (D3):** manually test both the AI-phrasing-succeeds
  path and the AI-phrasing-fails path (kill the API key temporarily)
  — confirm the fallback template fires and a message still sends.
- **Golden rule (from the reference project, still applies):** every
  fallback path is a mandatory test, not an optional one. A path
  that's never tested is a path that will silently break in
  production.

---

## 5. Error-Handling Convention (applies to every layer)

- No layer may let an unhandled exception propagate to its caller.
- Every external call (weather API, DB, engine HTTP call, LLM call,
  Telegram send) is wrapped in a try/except with a defined fallback
  or a structured error result — never a bare crash.
- Timeouts are explicit and short (see architecture doc §5) — nothing
  blocks the daily batch indefinitely.

---

## 6. Definition of Done (per deliverable)

- [ ] Runs standalone per its own test procedure, without needing the
      next layer built yet.
- [ ] Both primary and fallback paths tested, not just the happy path.
- [ ] No secrets committed — everything sensitive via `.env`.
- [ ] File structure matches the deliverable README exactly (no extra
      scope pulled forward from a later deliverable).

---

## 7. If a Gap or Contradiction Turns Up

Same rule as the reference project: if a deliverable's README
contradicts this doc or the architecture doc, **stop and reconcile the
docs first** — don't quietly patch around it inside that deliverable's
code. Update `01_System_Architecture.md` (or this guide), then resume.

---

## 8. Local End-to-End Run (once D0–D3 exist)

```bash
# terminal 1
cd engine && uvicorn server:app --port 8000

# terminal 2
cd api && npm run dev

# terminal 3
cd automation && docker compose up
# then open n8n UI, trigger the workflow manually once to test
```
