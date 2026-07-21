import { Router } from 'express';
import { pool } from '../db/pool.js';

export const farmersRouter = Router();

farmersRouter.post('/', async (req, res) => {
    const { name, telegram_chat_id, language = 'en' } = req.body;

    if (!name || !telegram_chat_id) {
        return res.status(400).json({ error: 'name and telegram_chat_id are required' });
    }

    try {
        const result = await pool.query(
            `INSERT INTO farmers (name, telegram_chat_id, language)
       VALUES ($1, $2, $3)
       RETURNING id, name, telegram_chat_id, language`,
            [name, telegram_chat_id, language]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Failed to create farmer:', err);
        res.status(500).json({ error: 'Could not create farmer' });
    }
});

farmersRouter.get('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, telegram_chat_id, language FROM farmers WHERE id = $1`,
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