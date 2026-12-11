'use client';
import { useCallback, useEffect, useState } from 'react';

interface Row { unit: string; total: number; ok: number; warn: number; alert: number; invalid: number; error: number; okRate: string; alertColor: 'red' | 'none' }

const bangkokToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export default function ReportView() {
  const [date, setDate] = useState(bangkokToday);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!date) return;
    try {
      const r = await fetch(`/api/report?date=${encodeURIComponent(date)}`, { cache: 'no-store' });
      if (r.status === 401) { window.location.href = '/login'; return; }
      const b = await r.json();
      if (!r.ok) { setError(b.error || 'โหลดรายงานไม่สำเร็จ'); return; }
      setRows(b.rows);
      setError('');
    } catch {
      setError('โหลดรายงานไม่สำเร็จ');
    }
  }, [date]);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <>
      <div className="card row-inline">
        <label htmlFor="rd" style={{ margin: 0 }}>วันที่</label>
        <input id="rd" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="report-date" style={{ width: 180 }} />
        <a href={`/api/report/csv?date=${encodeURIComponent(date)}`} download>
          <button type="button" data-testid="report-export-csv">ส่งออก CSV</button>
        </a>
      </div>
      {error && <div className="error">{error}</div>}
      <table>
        <thead>
          <tr><th>หน่วยงาน</th><th>รวม</th><th>OK</th><th>WARN</th><th>ALERT</th><th>INVALID</th><th>ERROR</th><th>ร้อยละ OK</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.unit}
              data-testid="report-row"
              data-unit={r.unit}
              data-ok-rate={r.okRate}
              data-alert={r.alertColor}
              data-total={r.total}
              data-n-ok={r.ok}
              data-n-warn={r.warn}
              data-n-alert={r.alert}
              data-n-invalid={r.invalid}
              data-n-error={r.error}
            >
              <td>{r.unit}</td><td>{r.total}</td><td>{r.ok}</td><td>{r.warn}</td><td>{r.alert}</td><td>{r.invalid}</td><td>{r.error}</td>
              <td>{r.okRate}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
