'use client';
import { useEffect, useState } from 'react';

interface Up { upstream: string; state: 'up' | 'down'; count: number }

export default function TelemetryView() {
  const [pending, setPending] = useState<number | null>(null);
  const [ups, setUps] = useState<Up[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/telemetry', { cache: 'no-store' });
        if (r.status === 401) { window.location.href = '/login'; return; }
        const b = await r.json();
        if (!alive) return;
        if (!r.ok) { setError(b.error || 'โหลดไม่สำเร็จ'); return; }
        setPending(b.pending);
        setUps(b.upstreams);
        setError('');
      } catch {
        if (alive) setError('โหลดไม่สำเร็จ');
      }
    };
    load();
    const t = setInterval(load, 2000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <>
      <div className="card">
        งานปกติที่รอประมวลผล: <strong data-testid="telemetry-pending">{pending ?? ''}</strong>
      </div>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Upstream</th><th>สถานะ</th><th>จำนวนคำตอบ</th></tr></thead>
        <tbody>
          {ups.map((u) => (
            <tr key={u.upstream} data-testid="upstream-row" data-upstream={u.upstream} data-state={u.state} data-count={u.count}>
              <td>{u.upstream}</td><td>{u.state}</td><td>{u.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
