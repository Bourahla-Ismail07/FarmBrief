-- D04 migration: farmer self-service + Telegram linking
--
-- Run this against an existing FarmBrief database (after 001/schema.sql).
-- Safe to re-run: uses IF NOT EXISTS / idempotent guards throughout.

-- telegram_chat_id is no longer known at signup time — a self-registering
-- farmer doesn't have it until they tap their Telegram deep link and n8n
-- reports it back via POST /api/farmers/link-telegram. Drop the old
-- NOT NULL constraint so a farmer can exist in an "unlinked" state.
ALTER TABLE farmers ALTER COLUMN telegram_chat_id DROP NOT NULL;

-- linking_code: a short, unique, unguessable code embedded in the
-- Telegram deep link (https://t.me/<bot>?start=<linking_code>). This is
-- how an incoming /start message gets matched back to the right farmer
-- row without the farmer ever typing a chat ID by hand.
ALTER TABLE farmers ADD COLUMN IF NOT EXISTS linking_code TEXT;

-- Backfill any existing rows (e.g. farmers created via the old
-- admin-only flow in D2) with a random code so the column can become
-- NOT NULL + UNIQUE safely.
UPDATE farmers
SET linking_code = md5(random()::text || id::text || clock_timestamp()::text)
WHERE linking_code IS NULL;

ALTER TABLE farmers ALTER COLUMN linking_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'farmers_linking_code_unique'
  ) THEN
    ALTER TABLE farmers ADD CONSTRAINT farmers_linking_code_unique UNIQUE (linking_code);
  END IF;
END $$;

-- telegram_linked_at doubles as both a timestamp and a boolean check
-- (IS NOT NULL = linked). Kept separate from telegram_chat_id itself so
-- "when did they link" is preserved even if the chat_id is ever changed.
ALTER TABLE farmers ADD COLUMN IF NOT EXISTS telegram_linked_at TIMESTAMPTZ;

-- Existing rows that already had a telegram_chat_id (from the old D2
-- admin-entry flow) count as already linked, dated to their creation.
UPDATE farmers
SET telegram_linked_at = created_at
WHERE telegram_chat_id IS NOT NULL AND telegram_linked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_farmers_linking_code ON farmers(linking_code);
