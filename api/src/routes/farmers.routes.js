import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db/pool.js';

export const farmersRouter = Router();

function generateLinkingCode() {
    // 12 hex chars — short enough for a clean deep link, long enough that
    // guessing another farmer's code isn't practical for this MVP's threat model.
    return crypto.randomBytes(6).toString('hex');
}

// ---------------------------------------------------------------------
// POST /api/farmers — self-service signup. No telegram_chat_id required
// at this point; that's supplied later via the linking flow below.
// ---------------------------------------------------------------------
farmersRouter.post('/', async (req, res) => {
    const { name, language = 'en' } = req.body;

    if (!name) {
        return res.status(400).json({ error: 'name is required' });
    }

    const linkingCode = generateLinkingCode();

    try {
        const result = await pool.query(
            `INSERT INTO farmers (name, language, linking_code)
       VALUES ($1, $2, $3)
       RETURNING id, name, language, linking_code, telegram_linked_at`,
            [name, language, linkingCode]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Failed to create farmer:', err);
        res.status(500).json({ error: 'Could not create farmer' });
    }
});

// ---------------------------------------------------------------------
// GET /api/farmers — list-all, for the admin dashboard's farmer list.
// Includes each farmer's plot count and linked status so the list view
// doesn't need N follow-up requests.
// ---------------------------------------------------------------------
farmersRouter.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT f.id, f.name, f.language, f.telegram_linked_at,
              (f.telegram_linked_at IS NOT NULL) AS telegram_linked,
              COUNT(p.id) FILTER (WHERE p.active)::int AS active_plot_count
       FROM farmers f
       LEFT JOIN plots p ON p.farmer_id = f.id
       GROUP BY f.id
       ORDER BY f.created_at DESC`
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Failed to list farmers:', err);
        res.status(500).json({ error: 'Could not list farmers' });
    }
});

farmersRouter.get('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, language, linking_code, telegram_linked_at,
              (telegram_linked_at IS NOT NULL) AS telegram_linked
       FROM farmers WHERE id = $1`,
            [req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Farmer not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Failed to fetch farmer:', err);
        res.status(500).json({ error: 'Could not fetch farmer' });
    }
});

// ---------------------------------------------------------------------
// POST /api/farmers/link-telegram — called by n8n's Telegram Trigger
// workflow after a farmer taps their deep link and messages the bot.
//
// Enforces the product rule "must add at least one crop before linking"
// server-side (defense-in-depth — the frontend also gates this in the
// UI, but a direct API/n8n call must not be able to bypass it).
// Idempotent: re-linking an already-linked farmer just confirms rather
// than erroring, since a farmer might tap the link more than once.
// ---------------------------------------------------------------------
farmersRouter.post('/link-telegram', async (req, res) => {
    const { linking_code, telegram_chat_id } = req.body;

    if (!linking_code || !telegram_chat_id) {
        return res.status(400).json({ status: 'error', code: 'MISSING_FIELDS' });
    }

    try {
        const farmerResult = await pool.query(
            `SELECT id, name, language, telegram_linked_at FROM farmers WHERE linking_code = $1`,
            [linking_code]
        );

        if (farmerResult.rows.length === 0) {
            return res.status(404).json({ status: 'error', code: 'INVALID_LINKING_CODE' });
        }

        const farmer = farmerResult.rows[0];

        if (farmer.telegram_linked_at) {
            // Already linked — treat as success rather than an error so a
            // repeat /start tap doesn't look like a failure to the farmer.
            return res.json({ status: 'success', code: 'ALREADY_LINKED', farmer_id: farmer.id, name: farmer.name, language: farmer.language });
        }

        const plotCountResult = await pool.query(
            `SELECT COUNT(*) AS count FROM plots WHERE farmer_id = $1 AND active = true`,
            [farmer.id]
        );
        if (Number(plotCountResult.rows[0].count) === 0) {
            return res.status(400).json({ status: 'error', code: 'NO_PLOTS_YET', farmer_id: farmer.id, name: farmer.name, language: farmer.language });
        }

        await pool.query(
            `UPDATE farmers SET telegram_chat_id = $1, telegram_linked_at = now() WHERE id = $2`,
            [telegram_chat_id, farmer.id]
        );

        res.json({ status: 'success', code: 'LINKED', farmer_id: farmer.id, name: farmer.name, language: farmer.language });
    } catch (err) {
        console.error('Failed to link telegram:', err);
        res.status(500).json({ status: 'error', code: 'LINK_FAILED' });
    }
});