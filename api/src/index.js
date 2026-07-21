import express from "express";
import dotenv from "dotenv";
import path from 'path';
import { fileURLToPath } from 'url';

// routers imports 
import { farmersRouter } from './routes/farmers.routes.js';
import { plotsRouter } from './routes/plots.routes.js';
import { advisoryRouter } from './routes/advisory.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// .env lives at the project root, one level above api/ (this file is
// api/src/index.js, so root is two levels up).
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();

// middlewares
app.use(express.json());

// routes 
app.use('/api/farmers', farmersRouter);
app.use('/api/plots', plotsRouter);
app.use('/api/advisory', advisoryRouter);

// health check route
app.get("/", (req, res) => res.json({ status: 'ok' }));

// server 
const port = process.env.API_PORT || 4000;
app.listen(port, () => {
    console.log(`server is running on port ${port},\nURL : http://localhost:${port} `);
});