import { redirect } from 'next/navigation';
import { currentUser, HOME_BY_ROLE } from '../lib/session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser().catch(() => null);
  redirect(user ? HOME_BY_ROLE[user.role] : '/login');
}
