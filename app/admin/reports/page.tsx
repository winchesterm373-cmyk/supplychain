import ReportsClient, {
  type ProcurementOrderRow,
  type StockMovementRow,
  type SupplierPerformanceRow,
} from '@/components/ReportsClient';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab =
    tab === 'movements' || tab === 'suppliers' ? tab : 'procurement';

  const db = getDb();
  const [{ data: rawOrders }, { data: rawMovements }, { data: rawSuppliers }] = await Promise.all([
    db
      .from('purchase_orders')
      .select('po_id, po_number, supplier_id, status, total_amount, expected_delivery_date, received_date, created_at, suppliers(company_name)')
      .order('created_at', { ascending: false }),
    db
      .from('stock_movements')
      .select('movement_id, movement_type, quantity_change, reference_code, created_at, products(sku, product_name)')
      .order('created_at', { ascending: false })
      .order('movement_id', { ascending: false }),
    db
      .from('suppliers')
      .select('supplier_id, company_name, status')
      .order('company_name', { ascending: true }),
  ]);

  const orders: ProcurementOrderRow[] = (rawOrders ?? []).map((po) => {
    const sup = Array.isArray(po.suppliers) ? po.suppliers[0] : po.suppliers;
    return {
      po_id: po.po_id,
      po_number: po.po_number,
      supplier_name: sup?.company_name ?? 'Unknown Supplier',
      status: po.status,
      total_amount: Number(po.total_amount),
      expected_delivery_date: po.expected_delivery_date,
      received_date: po.received_date,
      created_at: po.created_at,
    };
  });

  const movements: StockMovementRow[] = (rawMovements ?? []).map((m) => {
    const prod = Array.isArray(m.products) ? m.products[0] : m.products;
    return {
      movement_id: m.movement_id,
      movement_type: m.movement_type as 'ECOMMERCE_OUT' | 'SUPPLIER_IN',
      quantity_change: m.quantity_change,
      reference_code: m.reference_code,
      created_at: m.created_at,
      sku: prod?.sku ?? '',
      product_name: prod?.product_name ?? '',
    };
  });

  const allOrdersRaw = rawOrders ?? [];
  const supplierPerformance: SupplierPerformanceRow[] = (rawSuppliers ?? []).map((s) => {
    const supOrders = allOrdersRaw.filter((o) => o.supplier_id === s.supplier_id);
    const received = supOrders.filter((o) => o.status === 'Received');
    const declined = supOrders.filter((o) => o.status === 'Declined').length;
    const evaluated = received.filter((o) => o.received_date && o.expected_delivery_date);
    const onTime = evaluated.filter((o) => o.received_date! <= o.expected_delivery_date!).length;
    const spend = received.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    return {
      supplier_id: s.supplier_id,
      company_name: s.company_name,
      status: s.status,
      total_spend: spend,
      completed_orders: received.length,
      declined_orders: declined,
      on_time_count: onTime,
      evaluated_count: evaluated.length,
    };
  });

  return (
    <ReportsClient
      initialTab={initialTab}
      orders={orders}
      movements={movements}
      supplierPerformance={supplierPerformance}
    />
  );
}
