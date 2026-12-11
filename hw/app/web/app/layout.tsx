import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import BuildStamp from '../components/BuildStamp';
import Header from '../components/Header';
import { currentUser } from '../lib/session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'RoadCount · นับรถจากภาพ', icons: { icon: '/logo.png' } };

export default async function RootLayout({ children }: { children: ReactNode }) {
  let user = null;
  try {
    user = await currentUser();
  } catch {
    user = null;
  }
  return (
    <html lang="th">
      <body>
        <Header user={user ? { username: user.username, role: user.role } : null} />
        <main>{children}</main>
        <BuildStamp />
      </body>
    </html>
  );
}
