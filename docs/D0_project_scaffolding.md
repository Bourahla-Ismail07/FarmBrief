# Deliverable D0 — Project Scaffolding

**Layer:** cross-cutting (one-time setup)
**Depends on:** nothing
**Required by:** D1, D2, D3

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
instance provisioned, n8n running locally via Docker.

**Out of scope:** any actual engine/API/automation logic (D1–D3).

---

## 3. Final Structure

```
farmbrief/
├── engine/
├── api/
│   └── src/
│       ├── routes/
│       └── db/
├── automation/
├── .env.example
└── README.md
```

---

## 4. Steps

### Step 1 (Human — terminal)
```bash
mkdir farmbrief && cd farmbrief
mkdir -p engine api/src/routes api/src/db automation
```

### Step 2 (Human — 5 min signup)
- Create a free Postgres instance on Supabase or Neon. Save the
  connection string.
- Create a Telegram bot via @BotFather, save the bot token.
- (Optional, can defer to D3) Create a free Groq API key.

### Step 3 (Human — terminal)
```bash
cd automation
docker compose up  # after D3 provides docker-compose.yml, or a
                    # minimal placeholder now: `docker run -it --rm
                    # -p 5678:5678 n8nio/n8n` works as a quick check
```

### Step 4 (Claude, in a chat — writes config content for you to paste)
Ask a chat (this README attached) to generate:
- `.env.example` content for all three layers.
- `api/package.json` with `express`, `pg`, `dotenv`, `nodemon` as deps.
- `engine/requirements.txt` with `fastapi`, `uvicorn`, `httpx`.

### Step 5 (Human — sanity check)
Confirm you can reach: the Postgres instance (`psql` or a GUI client),
the n8n UI at `localhost:5678`, and that `node -v` / `python3 -V` are
recent enough (Node 18+, Python 3.10+).

---

## 5. Assets Required

- Free Postgres account (Supabase/Neon).
- Telegram account + BotFather bot token.
- Docker installed locally.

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
  n8n's real workflow (not just the placeholder container check).
