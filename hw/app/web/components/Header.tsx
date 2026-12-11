import Link from 'next/link';
import type { Role } from '../lib/rules';

const LINKS: { href: string; label: string; roles: Role[] }[] = [
  { href: '/submit', label: 'ส่งงาน', roles: ['staff'] },
  { href: '/results', label: 'ผลการนับ', roles: ['staff', 'reviewer'] },
  { href: '/report', label: 'รายงาน', roles: ['reviewer'] },
  { href: '/telemetry', label: 'สถานะระบบ', roles: ['admin'] },
];

export default function Header({ user }: { user: { username: string; role: Role } | null }) {
  return (
    <header className="top">
      <Link href="/"><img src="/logo.png" alt="RoadCount" /></Link>
      <nav>{user && LINKS.filter((l) => l.roles.includes(user.role)).map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}</nav>
      {user ? (
        <form action="/api/auth/logout" method="post" className="row-inline">
          <span className="muted" data-testid="current-user">{user.username}</span>
          <button className="secondary" type="submit">ออกจากระบบ</button>
        </form>
      ) : null}
    </header>
  );
}
