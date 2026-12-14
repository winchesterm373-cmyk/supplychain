import SuppliersManager, { type SupplierRow } from '@/components/SuppliersManager';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function AdminSuppliersPage() {
  const db = getDb();
  const { data } = await db
    .from('suppliers')
    .select('*, users(user_id, full_name, email)')
    .order('company_name', { ascending: true });

  const normalized: SupplierRow[] = (data ?? []).map((s) => ({
    ...s,
    users: Array.isArray(s.users) ? (s.users[0] ?? null) : s.users,
  }));

  return <SuppliersManager initialSuppliers={normalized} />;
}
