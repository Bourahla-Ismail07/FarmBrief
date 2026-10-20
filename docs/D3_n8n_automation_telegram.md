# Deliverable D3 — n8n Automation, AI Phrasing & Telegram Delivery

**Layer:** n8n workflow
**Depends on:** D0, D2 (calls the batch endpoint)
**Required by:** nothing — this was the final layer of the original MVP

**Status:** as of D05, a **second, independent** n8n workflow
(`telegram_linking_workflow.json`) exists alongside the one described
here, for account linking rather than daily delivery — see
`D05_frontend_farmer_onboarding_and_admin.md` §6. This doc is still
accurate for the daily-advisory workflow specifically; it does not
cover the linking workflow.

---

## 1. Purpose

Run the daily cycle: trigger on schedule, pull the day's advisory
batch from D2, turn each structured result into a short localized
message (AI-assisted, with a mandatory static fallback), and deliver
it via Telegram. This layer owns delivery and phrasing only — never
the irrigation number itself (see `01_System_Architecture.md` §2d).

---

## 2. Scope

**In scope:** n8n workflow (cron → HTTP → loop → AI phrasing w/
fallback → Telegram send), locale template strings.

**Out of scope:** any change to the irrigation calculation or the
batch endpoint's shape (both fixed by D1/D2).

---

## 3. Preconditions

- D2's `POST /api/advisory/run-all` returns the documented shape.
- Telegram bot token (from D0) and each farmer's real
  `telegram_chat_id` on file.
- Groq (or equivalent free-tier LLM) API key — optional; the workflow
  must run correctly without it via the fallback path.

---

## 4. Workflow Structure

```mermaid
flowchart TB
    CRON[Cron 06:00] --> HTTP[POST run-all]
    HTTP --> LOOP[Split In Batches]
    LOOP --> CHECK{status success?}
    CHECK -->|yes| AI[AI Phrasing - Groq]
    CHECK -->|no| ERR[advisory_error template]
    AI --> AICHECK{AI call succeeded?}
    AICHECK -->|yes| MSG[Use AI sentence]
    AICHECK -->|no| TMPL[Use locale template]
    MSG --> SEND[Telegram sendMessage]
    TMPL --> SEND
    ERR --> SEND
```

---

## 5. AI Phrasing Contract

**Prompt template (sent to Groq):**
```
Turn this irrigation data into ONE short, warm sentence in {language}
for a farmer, max 25 words, no jargon:
crop={crop}, irrigation_mm={irrigation_mm}, status={irrigation_status}
```

**Timeout:** 3s. On timeout, non-200 response, or empty completion —
fall back immediately to the static template. This is not optional;
it is the same hedge-fallback pattern as D1's engine-error handling
and must be tested explicitly (see §7).

---

## 6. Locale Templates (fallback + error messages)

```json
{
  "en": {
    "irrigate_now": "💧 Water your {crop} today — apply about {irrigation_mm}mm.",
    "hold": "No irrigation needed for your {crop} today.",
    "rain_covers_it": "Rain should cover your {crop}'s water need today.",
    "advisory_error": "We couldn't get today's irrigation update for your {crop}. We'll try again tomorrow."
  },
  "fr": {
    "irrigate_now": "💧 Arrosez vos {crop} aujourd'hui — environ {irrigation_mm}mm.",
    "hold": "Pas besoin d'arroser vos {crop} aujourd'hui.",
    "rain_covers_it": "La pluie devrait suffire pour vos {crop} aujourd'hui.",
    "advisory_error": "Impossible d'obtenir la mise à jour pour vos {crop}. Nouvel essai demain."
  },
  "ar": {
    "irrigate_now": "💧 اسقِ {crop} اليوم — بمعدل {irrigation_mm} ملم تقريبًا.",
    "hold": "لا حاجة لسقي {crop} اليوم.",
    "rain_covers_it": "من المتوقع أن يكفي المطر احتياج {crop} اليوم.",
    "advisory_error": "تعذر الحصول على تحديث الري اليوم لـ {crop}. سنعيد المحاولة غدًا."
  }
}
```
Add keys here in all three languages together — never just English —
same rule as the reference project's locale convention.

---

## 7. Assets Required

- Telegram bot token, farmers' real `telegram_chat_id`s (test with
  your own Telegram account first).
- Groq API key (optional — test both with and without it present).

---

## 8. Test Procedure

1. Seed 2 test farmers/plots via D2's API (one `en`, one `fr`).
2. Trigger the n8n workflow manually.
3. Confirm both receive a correctly-worded Telegram message in the
   right language.
4. **Fallback test (mandatory):** temporarily remove/invalidate the
   Groq API key in the workflow's credentials, re-trigger, confirm
   the message still sends using the static template instead of
   silently failing.
5. **Error-row test:** stop D1's engine, re-trigger, confirm the
   `advisory_error` template message is sent rather than nothing.
6. **Duplicate-send test:** trigger twice in the same day, confirm
   only one Telegram message per plot (relies on D2's
   `skipped_already_sent` — the workflow should skip sending for
   plot_ids in that list).

---

## 9. Done Criteria

- [ ] Daily cron fires and completes a full run without manual
      intervention.
- [ ] AI-success, AI-fallback, and engine-error paths all tested and
      produce a sent message (never silence).
- [ ] No duplicate messages sent on same-day re-runs.
- [ ] All three languages produce correctly-templated fallback text.

---

## 10. Handoff Notes (Phase 2)

- This workflow, once proven for a week on real/test plots, is the
  centerpiece of the brand demo video described in
  `00_BRAND_AND_THEME.md` §8.
- Phase 2 additions (admin dashboard, billing, WhatsApp channel) all
  attach here without changing D1/D2's contracts — new delivery
  channels are new branches off the same `Split In Batches` loop.