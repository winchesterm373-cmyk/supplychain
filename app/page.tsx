import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';

export default async function HomePage() {
  const auth = await getAuthContext();
  if (!auth) redirect('/login');
  if (auth.role === 'admin') redirect('/admin/dashboard');
  redirect('/supplier/dashboard');
}
