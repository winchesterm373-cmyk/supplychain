import Link from 'next/link';
import { formatDate, formatPHP, getStockStatus, getStockStatusClass } from '@/lib/format';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const db = getDb();

  const [{ data: products }, { data: orders }, { data: suppliers }] = await Promise.all([
    db
      .from('products')
      .select('product_id, sku, product_name, category, unit_cost, current_stock, reorder_level, supplier_id, suppliers(company_name)')
      .order('current_stock', { ascending: true }),
    db
      .from('purchase_orders')
      .select('po_id, po_number, supplier_id, status, total_amount, expected_delivery_date, received_date, created_at')
      .order('created_at', { ascending: false }),
    db
      .from('suppliers')
      .select('supplier_id, company_name, contact_person, status')
      .order('company_name', { ascending: true }),
  ]);

  const allProducts = products ?? [];
  const allOrders = orders ?? [];
  const allSuppliers = suppliers ?? [];

  const lowStockItems = allProducts.filter((p) => p.current_stock <= p.reorder_level);
  const pendingCount = allOrders.filter((o) => o.status === 'Pending').length;
  const shippedCount = allOrders.filter((o) => o.status === 'Shipped').length;

  const receivedOrders = allOrders.filter((o) => o.status === 'Received');
  const totalSpend = receivedOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const evaluatedReceived = receivedOrders.filter((o) => o.received_date && o.expected_delivery_date);
  const onTimeReceived = evaluatedReceived.filter(
    (o) => o.received_date! <= o.expected_delivery_date!,
  ).length;
  const overallOnTimeRate =
    evaluatedReceived.length > 0
      ? `${((onTimeReceived / evaluatedReceived.length) * 100).toFixed(1)}%`
      : '—';

  const supplierReliability = allSuppliers.map((sup) => {
    const supReceived = receivedOrders.filter((o) => o.supplier_id === sup.supplier_id);
    const evaluated = supReceived.filter((o) => o.received_date && o.expected_delivery_date);
    const onTime = evaluated.filter((o) => o.received_date! <= o.expected_delivery_date!).length;
    const late = evaluated.length - onTime;
    const rate = evaluated.length > 0 ? `${((onTime / evaluated.length) * 100).toFixed(1)}%` : '—';
    return {
      ...sup,
      totalReceived: supReceived.length,
      onTime,
      late,
      rate,
    };
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Operations Dashboard</h1>
          <p className="page-subtitle">
            Live inventory alerts, replenishment pipeline, and supplier delivery performance.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/inventory" className="btn btn-secondary">
            Log Stock-Out
          </Link>
          <Link href="/admin/purchase-orders/new" className="btn btn-primary">
            + Create Purchase Order
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Low-Stock SKUs</div>
          <div className="kpi-value" style={{ color: lowStockItems.length > 0 ? '#b45309' : 'var(--text-primary)' }}>
            {lowStockItems.length}
          </div>
          <div className="kpi-hint">At or below reorder level</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Pending POs</div>
          <div className="kpi-value">{pendingCount}</div>
          <div className="kpi-hint">Awaiting supplier response</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">In-Transit (Shipped)</div>
          <div className="kpi-value">{shippedCount}</div>
          <div className="kpi-hint">Ready for warehouse receiving</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Total Procurement Spend</div>
          <div className="kpi-value">{formatPHP(totalSpend)}</div>
          <div className="kpi-hint">Across {receivedOrders.length} received POs</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Supplier On-Time Rate</div>
          <div className="kpi-value">{overallOnTimeRate}</div>
          <div className="kpi-hint">
            {onTimeReceived} of {evaluatedReceived.length} delivered on/before ETA
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Low-Stock Action Queue</h2>
              <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                SKUs with current stock at or below their configured reorder threshold.
              </p>
            </div>
            <Link href="/admin/inventory" className="btn btn-secondary btn-sm">
              View All Inventory
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Supplier</th>
                  <th className="text-right">Current Stock</th>
                  <th className="text-right">Reorder Level</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-6" style={{ color: 'var(--text-muted)' }}>
                      All SKUs are healthy above reorder thresholds.
                    </td>
                  </tr>
                ) : (
                  lowStockItems.map((item) => {
                    const status = getStockStatus(item.current_stock, item.reorder_level);
                    const supplier = Array.isArray(item.suppliers) ? item.suppliers[0] : item.suppliers;
                    return (
                      <tr key={item.product_id}>
                        <td className="mono font-medium">{item.sku}</td>
                        <td>
                          <div className="font-medium">{item.product_name}</div>
                          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {item.category}
                          </div>
                        </td>
                        <td>{supplier?.company_name ?? '—'}</td>
                        <td className="text-right font-semibold">{item.current_stock}</td>
                        <td className="text-right">{item.reorder_level}</td>
                        <td>
                          <span className={getStockStatusClass(status)}>{status}</span>
                        </td>
                        <td className="text-right">
                          <Link
                            href={`/admin/purchase-orders/new?productId=${item.product_id}`}
                            className="btn btn-primary btn-sm"
                          >
                            Reorder
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Supplier Reliability</h2>
              <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Calculated from received Purchase Orders comparing received date against expected delivery date.
              </p>
            </div>
            <Link href="/admin/reports?tab=suppliers" className="btn btn-secondary btn-sm">
              Full Performance Report
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Status</th>
                  <th className="text-right">Received POs</th>
                  <th className="text-right">On-Time</th>
                  <th className="text-right">Late</th>
                  <th className="text-right">On-Time Rate</th>
                </tr>
              </thead>
              <tbody>
                {supplierReliability.map((row) => (
                  <tr key={row.supplier_id}>
                    <td>
                      <div className="font-medium">{row.company_name}</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {row.contact_person}
                      </div>
                    </td>
                    <td>
                      <span className={row.status === 'Active' ? 'badge badge-success' : 'badge badge-neutral'}>
                        {row.status}
                      </span>
                    </td>
                    <td className="text-right">{row.totalReceived}</td>
                    <td className="text-right">{row.onTime}</td>
                    <td className="text-right">{row.late}</td>
                    <td className="text-right font-semibold">{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Purchase Orders</h2>
            <Link href="/admin/purchase-orders" className="btn btn-secondary btn-sm">
              All Purchase Orders
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Status</th>
                  <th>Expected ETA</th>
                  <th>Received</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {allOrders.slice(0, 5).map((po) => (
                  <tr key={po.po_id}>
                    <td>
                      <Link
                        href={`/admin/purchase-orders/${po.po_id}`}
                        className="mono font-semibold no-underline"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {po.po_number}
                      </Link>
                    </td>
                    <td>{po.status}</td>
                    <td>{formatDate(po.expected_delivery_date)}</td>
                    <td>{formatDate(po.received_date)}</td>
                    <td className="text-right font-medium">{formatPHP(po.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
