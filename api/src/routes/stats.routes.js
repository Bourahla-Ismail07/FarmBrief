import { Router } from 'express';
import { pool } from '../db/pool.js';

export const statsRouter = Router();

// ---------------------------------------------------------------------
// GET /api/stats/overview — powers the admin dashboard's summary cards.
// Single aggregate query per metric group, kept simple on purpose —
// this is a small-scale MVP admin view, not an analytics pipeline.
// ---------------------------------------------------------------------
statsRouter.get('/overview', async (req, res) => {
  try {
    const farmerCounts = await pool.query(
      `SELECT
         COUNT(*) AS total_farmers,
         COUNT(*) FILTER (WHERE telegram_linked_at IS NOT NULL) AS linked_farmers
       FROM farmers`
    );

    const plotCounts = await pool.query(
      `SELECT COUNT(*) AS total_plots FROM plots WHERE active = true`
    );

    const todayCounts = await pool.query(
      // advisory_history only ever contains successful runs (see D2
      // advisory.js — an engine/DB error never gets a row written here,
      // it's only ever returned transiently in the run-all response).
      // So "error today" genuinely can't be derived from this table with
      // the current schema — it's not tracked yet, not a query bug.
      // Known gap, flagged rather than faked: see D04 README §6.
      `SELECT COUNT(*) AS success
       FROM advisory_history
       WHERE advisory_date = CURRENT_DATE`
    );

    const totalPlots = Number(plotCounts.rows[0].total_plots);
    const successToday = Number(todayCounts.rows[0].success);

    res.json({
      total_farmers: Number(farmerCounts.rows[0].total_farmers),
      linked_farmers: Number(farmerCounts.rows[0].linked_farmers),
      total_plots: totalPlots,
      today: {
        date: new Date().toISOString().slice(0, 10),
        success: successToday,
        // Not tracked yet — advisory_history has no row for a failed
        // plot, so "error" can't be distinguished from "not run yet"
        // without a schema change (see D04 README §6). Reported as one
        // combined figure rather than a fabricated split.
        not_run_or_error: Math.max(0, totalPlots - successToday),
      },
    });
  } catch (err) {
    console.error('Failed to load stats overview:', err);
    res.status(500).json({ error: 'Could not load stats overview' });
  }
});