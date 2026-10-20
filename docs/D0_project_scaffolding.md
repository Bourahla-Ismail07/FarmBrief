# Deliverable D0 — Project Scaffolding

**Layer:** cross-cutting (one-time setup)
**Depends on:** nothing
**Required by:** D1, D2, D3

**Status:** Step 3 below originally assumed n8n would run via Docker
locally. In practice, running n8n directly via `npm` (`n8n start
--tunnel`) turned out simpler for solo local dev and is what's
actually in use — see `02_Implementation_Guide.md` §8. A production
`docker-compose.yml` exists at the project root (bundling Postgres,
engine, API, and n8n together) but is for eventual VPS deployment, not
local dev — see `01_System_Architecture.md` §6.

---

## 1. Purpose

Create the real, persistent project skeleton every later deliverable's
files get placed into. One-time, not repeated per chat session.

---

## 1a. Integration Graph

```mermaid
flowchart LR
    D0[D0 Scaffolding] --> D1[D1 Engine]
    D0 --> D2[D2 API + DB]
    D0 --> D3[D3 Automation]
```

## 2. Scope

**In scope:** empty-but-correctly-wired folder structure, Postgres
instance provisioned, n8n runnable locally.

**Out of scope:** any actual engine/API/automation logic (D1–D3).

---

## 3. Final Structure

*(Current, including D04/D05 additions — see
`02_Implementation_Guide.md` §1 for the fully up-to-date layout.)*

```
farmbrief/
├── engine/
├── api/
│   └── src/
│       ├── routes/
│       └── db/
├── farmbrief-web/
├── automation/
├── docs/
├── docker-compose.yml
├── LICENSE
├── .env.example
└── README.md
```

---

## 4. Steps

### Step 1 (Human — terminal)
```bash
mkdir farmbrief && cd farmbrief
mkdir -p engine api/src/routes api/src/db automation docs
```

### Step 2 (Human — 5 min signup)
- Create a free Postgres instance on Supabase or Neon (or install
  Postgres locally). Save the connection string.
- Create a Telegram bot via @BotFather, save the bot token.
- (Optional, can defer to D3) Create a free Groq API key.

### Step 3 (Human — terminal)
```bash
npm install -g n8n
n8n start --tunnel
```
`--tunnel` is required, not optional, once you build the Telegram
account-linking workflow (D05) — Telegram refuses to register a
`localhost` webhook. It's not needed for the daily-advisory workflow
(D3) alone, which only sends outbound messages, but set it up now to
avoid a surprise later.

### Step 4 (Claude, in a chat — writes config content for you to paste)
Ask a chat (this README attached) to generate:
- `.env.example` content for all three layers.
- `api/package.json` with `express`, `pg`, `dotenv`, `nodemon`, `cors`, `axios` as deps.
- `engine/requirements.txt` with `fastapi`, `uvicorn`, `httpx`.

The chat writes the exact file **content**; you paste it into the
real files at the paths above.

### Step 5 (Human — sanity check)
Confirm you can reach: the Postgres instance (`psql` or a GUI client),
the n8n UI at `localhost:5678`, and that `node -v` / `python3 -V` are
recent enough (Node 18+, Python 3.10+).

---

## 5. Assets Required

- Free Postgres account (Supabase/Neon), or a local Postgres install.
- Telegram account + BotFather bot token.
- Node.js (for both the API and n8n itself, since n8n is npm-installed).

---

## 6. Test Procedure

- [ ] `psql <connection-string> -c "select 1;"` succeeds.
- [ ] n8n UI loads at `localhost:5678`.
- [ ] `node -v` and `python3 -V` meet minimums above.

---

## 7. Done Criteria

- [ ] Folder structure in §3 exists on disk.
- [ ] Postgres reachable, Telegram bot token in hand.
- [ ] n8n running locally.

---

## 8. Handoff Notes

- D1 works entirely inside `engine/`, no dependency on D0's Postgres
  or n8n pieces yet.
- D2 is the first deliverable that touches the Postgres connection
  string from Step 2.
- D3 is the first deliverable that touches the Telegram token and
  n8n's real workflow.
- D04/D05 later reuse the same Postgres instance and Telegram bot —
  no new provisioning needed, just a migration and a second workflow.