// GET /api/report/csv?date=YYYY-MM-DD — reviewer only · G11 columns, same numbers as report-row.
import { type NextRequest } from 'next/server';
import { loadReport, reportDateParam } from '../../../../lib/report-data';
import { jsonError, requireApi } from '../../../../lib/session';
import { reportCsv } from '../../../../lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireApi('report');
  if (auth.res) return auth.res;
  const date = reportDateParam(req.nextUrl.searchParams.get('date'));
  if (!date) return jsonError(400, 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD');
  return new Response(reportCsv(date, await loadReport(date)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="roadcount-report-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
