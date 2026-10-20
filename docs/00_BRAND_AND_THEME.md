# FarmBrief — Brand & Product Concept

**Status:** Original MVP definition (D0–D3, Telegram-only, admin-entry
only) is fully built. D04–D05 then extended this with farmer
self-service signup and an admin dashboard — see the note in §9 for
exactly what that changed vs. this doc's original scope.
**Companion docs:** `01_System_Architecture.md`, `02_Implementation_Guide.md`,
`D0`–`D05` deliverable READMEs.

---

## 1. One-Line Pitch

FarmBrief tells a farmer exactly how much water to apply today, based
on real weather data and a real agronomy formula — delivered as a
plain Telegram message, every morning, automatically.

---

## 2. The Real Problem

Smallholder farmers and small co-ops make irrigation decisions by
habit and guesswork, not by actual crop water demand. This causes:

- **Over-watering** — wasted water (a scarce/costly input in many
  regions), leached nutrients, root disease.
- **Under-watering** — yield loss, stressed crops.
- **No institutional memory** — a farmer who gets it right this season
  has no record to repeat it next season or hand to a hired hand.

Extension agencies, agricultural co-ops, and NGOs already know this
gap exists — they run manual "advisory" programs (a human agronomist
calls or texts farmers) that don't scale past a few hundred people.
FarmBrief digitizes that exact function.

**Who actually pays:**
1. **Primary buyer:** co-ops / NGOs / agricultural extension programs
   managing tens–hundreds of farmer accounts — they pay per-farmer or
   flat monthly for the tool that replaces manual advisory calls.
2. **Secondary buyer:** individual serious smallholders / small
   commercial farms who'll pay a few dollars a month directly.

This is deliberately **not**: a chatbot, a general AI assistant, a
diagnosis tool, or a marketplace. It does one job — the daily
irrigation number — and does it reliably.

---

## 3. Name & Positioning

- **Name:** FarmBrief
- **Tagline:** *"Know exactly what your fields need — every morning."*
- **Category:** agri-automation / precision-irrigation advisory
- **Positioning line:** "The daily irrigation brief your co-op's
  agronomist doesn't have time to send by hand."

---

## 4. Tone of Voice

- Plain, direct, farmer-facing — no jargon in outward messages
  ("apply about 8mm of water today" not "ET0 deficit of 8.2mm").
- Calm and factual in the app/marketing copy — this is a trust
  product; overclaiming ("AI-powered smart farming revolution") will
  read as noise to the actual buyer (co-op admins are pragmatic).
- Internally (docs, code, investor-facing material) it's fine to be
  precise about the science (FAO-56, ET0, Kc) — that precision *is*
  the credibility, especially selling to NGOs/agronomists who will
  ask "what's your model actually based on?"

---

## 5. Visual Theme

- **Palette:** deep leaf green (#2F5233), soil brown (#8B5E3C), warm
  wheat/cream background (#F5EFE0), one accent (irrigation blue,
  #3E7CB1) used sparingly for the "water today" signal.
- **Typography:** one clean geometric sans (e.g. Inter / Manrope) for
  everything — no decorative fonts. This is an infrastructure tool,
  not a lifestyle app.
- **Iconography:** simple line icons — droplet, sun, leaf, calendar.
  Avoid cartoon/illustrated farm imagery — it undercuts the "serious
  tool" positioning with the co-op/NGO buyer.
- **Telegram message format (the actual daily product surface):**
  short, 2–3 lines, one emoji max (💧), no walls of text.
- **Brand assets** (logo animation, product walkthrough video, mark)
  live in `docs/brand/` and are surfaced in the project root
  `README.md` — selected deliberately (not every generated asset) to
  match this palette and the "serious tool, not cartoon farm imagery"
  rule above.

---

## 6. What "Done" Looks Like for the MVP

*(Original D0–D3 scope — still the correct description of the daily
Telegram loop itself; D04/D05 added a signup path around it, not a
replacement for it.)*

A co-op admin (or a single test farmer) can:
1. Register a plot (crop, location, planting date, Telegram contact).
2. Receive one Telegram message every morning with a correct,
   localized irrigation instruction.
3. Trust that if weather data or the AI phrasing step fails, they
   still get a usable message (template fallback) — never silence,
   never a crash.

That's the whole original MVP. No dashboard, no billing, no
multi-crop disease detection — those (except the dashboard, added in
D04/D05) remain Phase 2+.

---

## 7. Monetization (post-MVP, not part of the original 1–2hr build)

| Tier | Price | Includes |
|---|---|---|
| Free | $0 | Up to 3 plots, daily Telegram message |
| Grower | ~$4/mo | Unlimited plots, 90-day history, WhatsApp option |
| Co-op / NGO | custom, per-farmer or flat | Bulk farmer onboarding, admin dashboard, CSV export |

The co-op tier is the real revenue target — one signed NGO contract is
worth more than hundreds of individual $4/mo signups, and is the
credible "brand" story (real deployment, real farmers, real water
saved — a strong pitch/video narrative).

---

## 8. Content & Brand Angle

- Demo video: split-screen of the n8n workflow running + the Telegram
  message arriving on a phone, with a one-line explanation of the
  ET0/Kc math underneath — "this isn't a chatbot guessing, it's the
  same formula agronomists use." (See `docs/brand/product-launch.mp4`.)
- Landing page: problem statement → 10-second demo GIF → "built on
  FAO-56, the UN's own crop-water-need standard" credibility line →
  signup link (now a real, working `/join` URL as of D05, not a
  placeholder).
- The credibility angle (real agronomy formula, not an LLM guess) is
  the differentiator to lead every piece of content with.

---

## 9. Explicit Non-Goals (updated)

- No soil-moisture sensors / IoT hardware (Phase 3+ at earliest).
- No AI-generated irrigation *numbers* — the number is always
  deterministic (see `01_System_Architecture.md` §2e).
- No multi-tenant billing system yet — that's still Phase 2, after the
  first paying co-op is lined up.
- **Superseded by D04/D05:** this doc originally said "no login/
  patron/farmer-portal web app in v1 — Telegram bot is the entire
  product surface." That's no longer accurate — a lightweight
  self-service signup flow and admin dashboard now exist. Telegram
  remains the entire **daily product surface** (the recurring message
  a farmer actually interacts with); the web app is onboarding +
  admin visibility only, not a replacement channel. **Admin
  authentication is still missing** and is the top item before any
  real launch — see `01_System_Architecture.md` §7.