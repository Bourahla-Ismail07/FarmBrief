# FarmBrief — Web Frontend

## Why this stack

FarmBrief's core product is (and stays) the Telegram message — this
frontend serves two audiences on one codebase: a public farmer
self-registration flow (`/join`) and a read-only co-op/NGO admin
dashboard, both referenced in `00_BRAND_AND_THEME.md` and expanded on
in `D04_backend_farmer_selfservice_and_stats.md` /
`D05_frontend_farmer_onboarding_and_admin.md`.

Given the brief — **cross-platform, mainly web + mobile, best UX, one
codebase** — and that the rest of the stack is already Node/JS
(Express API):

- **React + Vite**, not separate web/iOS/Android codebases. One team,
  one codebase, ships to any browser immediately — including a
  farmer's phone browser for `/join`, no app install required.
- **PWA** (`vite-plugin-pwa`) instead of a native shell (Capacitor/
  React Native): installable to a phone home screen, no app-store
  review cycle. If a true native app is ever needed later, the same
  React code can be wrapped in Capacitor without a rewrite.
- **Tailwind v4**, tokens lifted directly from the brand doc — no
  default AI-template palette.
- **Responsive shell**: sidebar nav on desktop, bottom tab bar on
  mobile, admin-only (the public `/join` route deliberately renders
  outside this shell — a farmer signing up doesn't need admin nav).

## What's here

```
src/
├── api/client.js          # every call to the D2/D04 Express API
├── lib/selfSession.js     # lets a farmer's own device resume /join after a refresh
├── components/
│   ├── AppShell.jsx        # responsive admin nav shell (Today, Settings)
│   ├── DropletGauge.jsx    # signature visual: mm as a filling droplet
│   └── ui.jsx              # Button / Field / Banner / Card primitives
└── pages/
    ├── Join.jsx           # PUBLIC — farmer self-registration wizard:
    │                        account -> first crop -> connect Telegram
    ├── Dashboard.jsx      # ADMIN — stats overview + real farmer list
    ├── FarmerDetail.jsx   # ADMIN — tap a farmer, see their crops
    └── Settings.jsx       # point the app at your backend URL, test connection
```

**Removed as of D05** (superseded, no longer present):
`pages/Register.jsx` (old admin-manual-entry form — the underlying API
contract changed when self-service signup was added) and
`lib/localRegistry.js` (a localStorage workaround for D2's missing
farmer list-all endpoint — no longer needed now that
`GET /api/farmers` is real).

## Backend integration (D2 + D04 Express API)

All calls live in `src/api/client.js`:

| UI action | Endpoint |
|---|---|
| `/join` step 1 — create account | `POST /api/farmers` (no `telegram_chat_id` — see D04) |
| `/join` step 2 — add first crop | `POST /api/plots` |
| `/join` step 3 — poll for linked status | `GET /api/farmers/:id` |
| Admin dashboard — stats cards | `GET /api/stats/overview` |
| Admin dashboard — farmer list | `GET /api/farmers` |
| Admin — farmer detail, crops | `GET /api/plots?farmer_id=` |
| "Run advisories" button | `POST /api/advisory/run-all` |

Every call is timeout-guarded and resolves to `{ ok, data }` or
`{ ok: false, error }` — the UI never crashes on a network failure, it
shows a `Banner` instead ("never raise to the caller," per the
Implementation Guide).

**Known gap, flagged not hidden:** `FarmerDetail.jsx`'s per-plot gauge
shows a neutral placeholder, not a real latest-irrigation number —
there's no `GET /api/plots/:id/history` endpoint yet. See D05 §5/§9.

The API base URL is configurable without a rebuild: **Settings →
Backend API URL**, or at build time via `VITE_API_BASE_URL`.

## The Telegram deep link

`Join.jsx` builds `https://t.me/<VITE_TELEGRAM_BOT_USERNAME>?start=<linking_code>`
entirely client-side — no backend field for this, it's just string
construction from an env var + the `linking_code` D04's signup
response returns. Set `VITE_TELEGRAM_BOT_USERNAME` in `.env` to your
real bot's `@username` (no `@`, no `https://`).

Completing the loop when a farmer taps that link and hits Start in
Telegram requires the separate n8n workflow
`automation/telegram_linking_workflow.json` (D05 §6) to be imported
and published/activated — this frontend alone can't finish that step,
since Telegram delivers the `/start` message to n8n, not to this app.

## Run it

```bash
npm install
cp .env.example .env
# then edit .env: set VITE_API_BASE_URL and VITE_TELEGRAM_BOT_USERNAME
npm run dev                # http://localhost:5173
```

## Build / deploy

```bash
npm run build               # outputs dist/ — static, deploy anywhere
                             # (Render/Netlify/Vercel static site, or the
                             # same host as the API)
npm run preview             # sanity-check the production build locally
```

Deployed as a static site + installed as a PWA: the same app on
desktop web, mobile web, and a phone home screen — no separate mobile
build. The public `/join` route is the one link you'd actually share
with a real farmer; the rest of the app (`/`, `/farmers/:id`,
`/settings`) is admin-only and should sit behind at least basic auth
before any real launch (see the project root README's "Current
Status / Known Gaps").