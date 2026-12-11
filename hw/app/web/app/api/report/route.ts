// GET /api/report?date=YYYY-MM-DD — reviewer only · G9 · G10 rows (default: today in Asia/Bangkok).
import { NextResponse, type NextRequest } from 'next/server';
import { loadReport, reportDateParam } from '../../../lib/report-data';
import { jsonError, requireApi } from '../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireApi('report');
  if (auth.res) return auth.res;
  const date = reportDateParam(req.nextUrl.searchParams.get('date'));
  if (!date) return jsonError(400, 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD');
  return NextResponse.json({ date, rows: await loadReport(date) }, { headers: { 'Cache-Control': 'no-store' } });
}
