import { Router } from 'express';
import { pool } from '../db/pool.js';

export const plotsRouter = Router();

plotsRouter.post('/', async (req, res) => {
    const { farmer_id, crop, lat, lon, planting_date } = req.body;

    if (!farmer_id || !crop || lat === undefined || lon === undefined || !planting_date) {
        return res.status(400).json({
            error: 'farmer_id, crop, lat, lon, and planting_date are required',
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO plots (farmer_id, crop, lat, lon, planting_date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, farmer_id, crop, lat, lon, planting_date, active`,
            [farmer_id, crop, lat, lon, planting_date]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Failed to create plot:', err);
        res.status(500).json({ error: 'Could not create plot' });
    }
});

plotsRouter.get('/', async (req, res) => {
    const { farmer_id } = req.query;

    if (!farmer_id) {
        return res.status(400).json({ error: 'farmer_id query param is required' });
    }

    try {
        const result = await pool.query(
            `SELECT id, farmer_id, crop, lat, lon, planting_date, active
       FROM plots WHERE farmer_id = $1`,
            [farmer_id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Failed to fetch plots:', err);
        res.status(500).json({ error: 'Could not fetch plots' });
    }
});