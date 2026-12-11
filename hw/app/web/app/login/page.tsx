'use client';
import { useState, type FormEvent } from 'react';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: String(f.get('username') ?? ''), password: String(f.get('password') ?? '') }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(b.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
        return;
      }
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : b.home;
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 460 }}>
      <h1>เข้าสู่ระบบ</h1>
      <form onSubmit={onSubmit} method="post" action="/api/auth/login">
        <label htmlFor="u">ชื่อผู้ใช้</label>
        <input id="u" name="username" type="text" autoComplete="username" data-testid="login-username" required />
        <label htmlFor="p">รหัสผ่าน</label>
        <input id="p" name="password" type="password" autoComplete="current-password" data-testid="login-password" required />
        <div style={{ marginTop: 14 }}>
          <button type="submit" data-testid="login-submit" disabled={busy}>เข้าสู่ระบบ</button>
        </div>
        {error && <div className="error" data-testid="login-error" role="alert">{error}</div>}
      </form>
    </div>
  );
}
