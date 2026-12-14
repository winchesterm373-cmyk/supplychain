import PoListClient, { type PoSummaryRow } from '@/components/PoListClient';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function AdminPurchaseOrdersPage() {
  const db = getDb();
  const { data } = await db
    .from('purchase_orders')
    .select('*, suppliers(company_name)')
    .order('created_at', { ascending: false });

  const orders: PoSummaryRow[] = (data ?? []).map((po) => {
    const sup = Array.isArray(po.suppliers) ? po.suppliers[0] : po.suppliers;
    return {
      po_id: po.po_id,
      po_number: po.po_number,
      supplier_name: sup?.company_name ?? 'Unknown Supplier',
      status: po.status,
      total_amount: Number(po.total_amount),
      expected_delivery_date: po.expected_delivery_date,
      received_date: po.received_date,
      invoice_ref: po.invoice_ref,
      created_at: po.created_at,
    };
  });

  return <PoListClient orders={orders} />;
}
