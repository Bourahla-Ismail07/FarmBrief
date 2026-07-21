import { Router } from 'express';
import axios from 'axios';
import { pool } from '../db/pool.js';

export const advisoryRouter = Router();

const ENGINE_BASE_URL = process.env.ENGINE_BASE_URL || 'http://localhost:8000';
const ENGINE_TIMEOUT_MS = 3000;

advisoryRouter.post('/run-all', async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);

    let activePlots;
    try {
        const result = await pool.query(
            `SELECT p.id AS plot_id, p.crop, p.lat, p.lon, p.planting_date,
              f.id AS farmer_id, f.telegram_chat_id, f.language
       FROM plots p
       JOIN farmers f ON f.id = p.farmer_id
       WHERE p.active = true`
        );
        activePlots = result.rows;
    } catch (err) {
        console.error('Failed to load active plots:', err);
        return res.status(500).json({ error: 'Could not load active plots' });
    }

    const results = [];
    const skippedAlreadySent = [];

    for (const plot of activePlots) {
        const base = {
            plot_id: plot.plot_id,
            farmer_id: plot.farmer_id,
            telegram_chat_id: plot.telegram_chat_id,
            language: plot.language,
            crop: plot.crop,
        };
        let engineResult;

        try {
            const response = await axios.post(
                `${ENGINE_BASE_URL}/advisory`,
                {
                    crop: plot.crop,
                    lat: plot.lat,
                    lon: plot.lon,
                    planting_date: plot.planting_date.toISOString().slice(0, 10),
                },
                { timeout: ENGINE_TIMEOUT_MS }
            );

            engineResult = response.data;

        } catch (err) {
            console.error(`Engine call failed for plot ${plot.plot_id}:`, err.message);
            results.push({ ...base, status: 'error', code: 'ENGINE_UNREACHABLE' });
            continue;
        }

        if (engineResult.status === 'error') {
            results.push({
                ...base,
                status: 'error',
                code: engineResult.code || 'ENGINE_EXCEPTION',
            });
            continue;
        }

        let insertedId;
        try {
            const insertResult = await pool.query(
                `INSERT INTO advisory_history
           (plot_id, advisory_date, irrigation_mm, irrigation_status, et0, kc, raw_engine_response)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (plot_id, advisory_date) DO NOTHING
         RETURNING id`,
                [
                    plot.plot_id,
                    today,
                    engineResult.irrigation_mm,
                    engineResult.irrigation_status,
                    engineResult.et0,
                    engineResult.kc,
                    JSON.stringify(engineResult),
                ]
            );
            insertedId = insertResult.rows[0]?.id;
        } catch (err) {
            console.error(`Failed to persist advisory for plot ${plot.plot_id}:`, err);
            results.push({ ...base, status: 'error', code: 'DB_WRITE_FAILED' });
            continue;
        }

        if (!insertedId) {
            skippedAlreadySent.push(plot.plot_id);
            continue;
        }

        results.push({
            ...base,
            status: 'success',
            irrigation_mm: engineResult.irrigation_mm,
            irrigation_status: engineResult.irrigation_status,
            et0: engineResult.et0,
            kc: engineResult.kc,
        });
    }

    res.json({
        date: today,
        results,
        skipped_already_sent: skippedAlreadySent,
    });
});