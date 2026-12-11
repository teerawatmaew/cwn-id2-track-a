import pg from 'pg';
import { ensureDispatcher } from './dispatcher/index.ts';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
ensureDispatcher({ pool });
await import('./server.js');
