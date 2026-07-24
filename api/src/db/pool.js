import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// .env lives at the project root, one level above api/ (this file is
// api/src/db/pool.js, so root is three levels up).
dotenv.config({ path: path.resolve(__dirname, '../../../.env.development.local') });

const { Pool } = pg;

// pg's default type parser converts Postgres DATE columns (OID 1082)
// into JS Date objects, which then serialize to full UTC timestamps
// like "2026-05-01T00:00:00.000Z" on JSON.stringify — a mismatch with
// the engine's expected "YYYY-MM-DD" string, and a source of off-by-one
// day bugs depending on local timezone. Return the raw string instead.
pg.types.setTypeParser(1082, (val) => val);

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
    console.error('Unexpected Postgres pool error', err);
});