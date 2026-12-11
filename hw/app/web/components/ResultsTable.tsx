'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';

interface Item {
  id: string; filename: string; unit: string; urgent: boolean; status: string; originalStatus: string | null;
  seq: number | null; attempts: number; car: number | null; bus: number | null; truck: number | null;
  upstream: string | null; requestId: string | null;
}

const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];

export default function ResultsTable({ canOverride }: { canOverride: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [loadError, setLoadError] = useState('');
  const [target, setTarget] = useState<Item | null>(null);
  const [status, setStatus] = useState('OK');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/items', { cache: 'no-store' });
      if (r.status === 401) { window.location.href = '/login'; return; }
      if (!r.ok) throw new Error(String(r.status));
      setItems((await r.json()).items);
      setLoadError('');
    } catch {
      setLoadError('โหลดผลไม่สำเร็จ จะลองใหม่อัตโนมัติ');
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  function openDialog(it: Item) {
    setTarget(it);
    setStatus(FINAL.find((s) => s !== it.status) ?? 'OK');
    setReason('');
    setError('');
  }

  async function submitOverride(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    setError('');
    try {
      const r = await fetch(`/api/items/${target.id}/override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) { setError(b.error || `แก้ผลไม่สำเร็จ (${r.status})`); return; }
      setTarget(null);
      await load();
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {loadError && <div className="error">{loadError}</div>}
      <table>
        <thead>
          <tr>
            <th>ไฟล์</th><th>หน่วยงาน</th><th>ด่วน</th><th>สถานะ</th><th>car</th><th>bus</th><th>truck</th>
            {canOverride && <th></th>}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr
              key={it.id}
              data-testid="result-row"
              data-item={it.filename}
              data-unit={it.unit}
              data-urgent={String(it.urgent)}
              data-status={it.status}
              data-original-status={it.originalStatus ?? ''}
              data-seq={it.seq ?? ''}
              data-attempts={it.attempts}
              data-upstream={it.upstream ?? ''}
              data-request-id={it.requestId ?? ''}
              data-car={it.car ?? ''}
              data-bus={it.bus ?? ''}
              data-truck={it.truck ?? ''}
            >
              <td>{it.filename}</td>
              <td>{it.unit}</td>
              <td>{it.urgent ? 'ด่วน' : ''}</td>
              <td className={`s-${it.status}`}>{it.status}</td>
              <td>{it.car ?? ''}</td>
              <td>{it.bus ?? ''}</td>
              <td>{it.truck ?? ''}</td>
              {canOverride && (
                <td>
                  <button type="button" className="secondary" data-testid="override-open" onClick={() => openDialog(it)}>แก้ผล</button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && !loadError && <p className="muted">ยังไม่มีรายการ</p>}

      {canOverride && target && (
        <div className="overlay" role="dialog" aria-modal="true">
          <form className="dialog" onSubmit={submitOverride}>
            <h2 style={{ marginTop: 0 }}>แก้ผล · {target.filename}</h2>
            <p className="muted">สถานะปัจจุบัน {target.status}</p>
            <label htmlFor="ov-status">สถานะใหม่</label>
            <select id="ov-status" data-testid="override-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {FINAL.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label htmlFor="ov-reason">เหตุผล</label>
            <textarea id="ov-reason" rows={3} data-testid="override-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            {error && <div className="error" data-testid="override-error" role="alert">{error}</div>}
            <div className="actions">
              <button type="submit" data-testid="override-submit" disabled={busy}>บันทึก</button>
              <button type="button" className="secondary" onClick={() => setTarget(null)}>ยกเลิก</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
