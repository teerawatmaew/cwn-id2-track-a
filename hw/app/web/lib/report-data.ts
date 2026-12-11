// Loads G9 report rows (one per unit) for a Bangkok date; the arithmetic is rules.ts summarizeUnit.
import { query } from './db';
import { bangkokDate, summarizeUnit, type ReportRow } from './rules';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Valid YYYY-MM-DD, today's Bangkok date when empty, null when malformed. */
export function reportDateParam(raw: string | null | undefined): string | null {
  const v = (raw ?? '').trim();
  if (!v) return bangkokDate(Date.now());
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) return null;
  return new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v ? v : null;
}

export async function loadReport(date: string): Promise<ReportRow[]> {
  const rows = await query<{ unit: string; status: string | null; n: number }>(
    `SELECT u.code AS unit, i.status, count(i.id)::int AS n
       FROM units u
       LEFT JOIN items i ON i.unit_code = u.code AND i.submit_date = $1::date
      GROUP BY u.code, i.status
      ORDER BY u.code`,
    [date],
  );
  const byUnit = new Map<string, string[]>();
  for (const r of rows) {
    const list = byUnit.get(r.unit) ?? [];
    if (r.status) for (let k = 0; k < r.n; k++) list.push(r.status);
    byUnit.set(r.unit, list);
  }
  return [...byUnit].map(([unit, statuses]) => summarizeUnit(unit, statuses));
}
