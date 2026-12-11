'use client';
import { useState, type FormEvent } from 'react';

export default function SubmitForm() {
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem('files') as HTMLInputElement;
    const urgent = (form.elements.namedItem('urgent') as HTMLInputElement).checked;
    const fd = new FormData();
    for (const f of Array.from(input.files ?? [])) fd.append('files', f, f.name);
    fd.set('urgent', urgent ? 'true' : 'false');
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const r = await fetch('/api/submit', { method: 'POST', body: fd });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) {
        const retry = r.headers.get('Retry-After');
        setError((b.error || `ส่งไม่สำเร็จ (${r.status})`) + (retry ? `\nลองใหม่อีกครั้งใน ${retry} วินาที` : ''));
        return;
      }
      setInfo(`ส่งสำเร็จ ${b.count} ภาพ`);
      form.reset();
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <label htmlFor="files">เลือกภาพ (JPG/PNG)</label>
      <input id="files" name="files" type="file" multiple accept="image/jpeg,image/png" data-testid="submit-files" />
      <label className="row-inline" style={{ fontWeight: 400 }}>
        <input name="urgent" type="checkbox" data-testid="submit-urgent" /> ชุดด่วน
      </label>
      <div style={{ marginTop: 14 }}>
        <button type="submit" data-testid="submit-send" disabled={busy}>ส่งงาน</button>
      </div>
      {error && <div className="error" data-testid="submit-error" role="alert">{error}</div>}
      {info && <div className="msg-ok" data-testid="submit-info">{info}</div>}
    </form>
  );
}
