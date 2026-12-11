// PostgreSQL pool shared by API routes, pages and the Dispatcher (one pool per process).
import { Pool, type PoolClient } from 'pg';

// pg_advisory_xact_lock key serialising G6 checks against each other and against /api/test/reset.
export const SUBMIT_LOCK_KEY = 0x524f4144; // 'ROAD'

const g = globalThis as unknown as { __roadcountPool?: Pool };

export function pool(): Pool {
  if (!g.__roadcountPool) {
    g.__roadcountPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 10),
    });
    g.__roadcountPool.on('error', (err) => console.error('[db] idle client error', err));
  }
  return g.__roadcountPool;
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await pool().query(text, params);
  return res.rows as T[];
}

/** Runs fn inside BEGIN … COMMIT; any throw rolls back. */
export async function withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}
