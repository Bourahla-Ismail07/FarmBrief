<p align="center">
  <img src="docs/brand/hero.png" alt="FarmBrief" width="100%">
</p>

<h1 align="center">FarmBrief</h1>
<p align="center"><strong>Know exactly what your fields need — every morning.</strong></p>

<p align="center">
  A daily irrigation brief, delivered straight to Telegram — built on
  the same FAO-56 agronomy standard real agronomists use, not an AI guess.
</p>

---

### See it in motion

| Brand | Product |
|---|---|
| [▶ Watch the brand intro](docs/brand/brand-intro.mp4) | [▶ Watch the product walkthrough](docs/brand/product-launch.mp4) |

<p align="center">
  <img src="docs/brand/mark.png" alt="FarmBrief mark" width="180">
</p>

---

## The Problem

Smallholder farmers and small co-ops make irrigation decisions by
habit, not by actual crop water demand — leading to wasted water,
stressed crops, and no record to repeat what worked next season.

Agricultural co-ops and NGOs already run manual "advisory" programs
for this — a human agronomist calling or texting farmers — but that
doesn't scale past a few hundred people. **FarmBrief digitizes exactly
that function.**

## What It Does

1. A farmer signs up in under two minutes — name, first crop, and a
   tap to connect Telegram. No app to install, no training needed.
2. Every morning, FarmBrief pulls real weather data and computes the
   exact irrigation need for that crop, using the FAO-56 Hargreaves
   formula — the UN's own crop-water-need standard.
3. One short Telegram message arrives: *"💧 Water your tomato today —
   apply about 7.2mm."* Nothing more. No app to open, no dashboard to
   check.
4. Co-op/NGO admins get a read-only dashboard: how many farmers, how
   many connected, how many advised today — the numbers a program
   manager actually needs.

**The credibility differentiator:** the irrigation number is always
deterministic, calculated the same real agronomy formula every time.
AI is used for exactly one thing — turning that number into a warm,
localized sentence — and never touches the decision itself.

## Who It's For

- **Co-ops / NGOs / agricultural extension programs** managing tens to
  hundreds of farmers — the primary buyer, replacing manual advisory
  calls at scale.
- **Individual serious smallholders** who want the same daily number
  without a co-op program.

---

## For Developers

FarmBrief is a small multi-service system: a Python engine for the
irrigation math, a Node/Express API + Postgres for persistence, a
React frontend for signup and admin views, and n8n for daily
scheduling + Telegram delivery.

```
farmbrief/
├── engine/          # Python/FastAPI — the deterministic irrigation math
├── api/              # Node/Express + Postgres — system of record
├── farmbrief-web/     # React (Vite) — farmer signup + admin dashboard
├── automation/         # n8n workflow exports
├── docs/                # Full deliverable docs + brand assets
├── docker-compose.yml    # Production deployment (Postgres+engine+api+n8n)
└── .env
```

### Quick start (local dev)

```bash
# 1. Database
psql "$DATABASE_URL" -f api/src/db/schema.sql
psql "$DATABASE_URL" -f api/src/db/002_farmer_selfservice.sql

# 2. Engine
cd engine && pip install -r requirements.txt && uvicorn server:app --port 8000 --reload

# 3. API
cd api && npm install && npm run dev

# 4. Frontend
cd farmbrief-web && npm install && npm run dev

# 5. Automation — needs a public HTTPS tunnel for the Telegram linking workflow
n8n start --tunnel
```
Import both `automation/workflow.json` (daily advisory) and
`automation/telegram_linking_workflow.json` (account linking) as
separate n8n workflows and publish/activate both.

### Full documentation

Every deliverable is documented in `docs/` — architecture, API
contracts, DB schema, and the reasoning behind each design decision,
including the bugs found and fixed along the way. Start with
`docs/00_BRAND_AND_THEME.md` for the product concept, or
`docs/02_Implementation_Guide.md` for the fastest path to running the
whole stack.

| Doc | Covers |
|---|---|
| `docs/00_BRAND_AND_THEME.md` | Product concept, positioning, brand |
| `docs/01_System_Architecture.md` | Components, data flow, non-functional rules |
| `docs/02_Implementation_Guide.md` | Conventions, env vars, local run instructions |
| `docs/D0_project_scaffolding.md` | One-time repo setup |
| `docs/D1_irrigation_advisory_engine.md` | The ET0/Kc math (Python engine) |
| `docs/D2_backend_api_db.md` | Original DB schema + core API |
| `docs/D3_n8n_automation_telegram.md` | Daily cron → AI phrasing → Telegram |
| `docs/D04_backend_farmer_selfservice_and_stats.md` | Self-signup, Telegram linking, admin stats API |
| `docs/D05_frontend_farmer_onboarding_and_admin.md` | `/join` wizard + admin dashboard + linking workflow |

### Current status / known gaps

Flagged honestly, not hidden — see each doc's own "Known limitation"
sections for detail:

- No admin authentication yet — add at minimum a password gate before
  any real launch.
- Running on local dev machines / tunnels — no production hosting yet
  (a production `docker-compose.yml` exists and is ready when needed).
- Failed advisory runs aren't persisted, only successes.
- No rate limiting on public signup endpoints yet.
- Per-farmer crop detail view shows a placeholder gauge, not real
  historical data (`GET /api/plots/:id/history` doesn't exist yet).

---

## License

Proprietary — All Rights Reserved. See `LICENSE`.