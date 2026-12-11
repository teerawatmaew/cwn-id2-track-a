// GET /api/health → 200 {"status":"ok"} once the web process and PostgreSQL both answer (FR-11).
import { NextResponse } from 'next/server';
import { query } from '../../../lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await query('SELECT 1');
    return NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ status: 'error', db: 'unavailable' }, { status: 503 });
  }
}
