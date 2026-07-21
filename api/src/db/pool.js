import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// .env lives at the project root, one level above api/ (this file is
// api/src/db/pool.js, so root is three levels up).
dotenv.config({ path: path.resolve(__dirname, '../../../.env.development.local') });

const { Pool } = pg;

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
    console.error('Unexpected Postgres pool error', err);
});