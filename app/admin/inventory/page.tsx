import InventoryManager, { type ProductRow, type SupplierOption } from '@/components/InventoryManager';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  const db = getDb();
  const [{ data: products }, { data: suppliers }] = await Promise.all([
    db
      .from('products')
      .select('*, suppliers(supplier_id, company_name, status)')
      .order('product_name', { ascending: true }),
    db
      .from('suppliers')
      .select('supplier_id, company_name, status')
      .order('company_name', { ascending: true }),
  ]);

  const normalizedProducts: ProductRow[] = (products ?? []).map((p) => ({
    ...p,
    unit_cost: Number(p.unit_cost),
    suppliers: Array.isArray(p.suppliers) ? (p.suppliers[0] ?? null) : p.suppliers,
  }));

  return (
    <InventoryManager
      initialProducts={normalizedProducts}
      suppliers={(suppliers ?? []) as SupplierOption[]}
    />
  );
}
