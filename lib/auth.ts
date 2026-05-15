import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const SESSION_COOKIE = 'huc_admin';
const PASSWORD = process.env.ADMIN_PASSWORD || 'huc2026';

export function checkPassword(password: string): boolean {
  return password === PASSWORD;
}

export async function getSession(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value === 'ok';
}

export async function requireAdmin() {
  const ok = await getSession();
  if (!ok) redirect('/admin/login');
}

export function SESSION_COOKIE_NAME() {
  return SESSION_COOKIE;
}
