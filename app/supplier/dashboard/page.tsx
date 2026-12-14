import Link from 'next/link';
import { requireSupplier } from '@/lib/auth';
import { formatDate, formatPHP, getPoStatusClass } from '@/lib/format';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function SupplierDashboardPage() {
  const auth = await requireSupplier();
  const db = getDb();

  const { data: orders } = await db
    .from('purchase_orders')
    .select('po_id, po_number, status, total_amount, expected_delivery_date, received_date, invoice_ref, created_at')
    .eq('supplier_id', auth.supplierId)
    .order('created_at', { ascending: false });

  const myOrders = orders ?? [];
  const pendingCount = myOrders.filter((o) => o.status === 'Pending').length;
  const acceptedCount = myOrders.filter((o) => o.status === 'Accepted').length;
  const shippedCount = myOrders.filter((o) => o.status === 'Shipped').length;
  const receivedOrders = myOrders.filter((o) => o.status === 'Received');
  const evaluated = receivedOrders.filter((o) => o.received_date && o.expected_delivery_date);
  const onTimeCount = evaluated.filter((o) => o.received_date! <= o.expected_delivery_date!).length;
  const onTimeRate =
    evaluated.length > 0 ? `${((onTimeCount / evaluated.length) * 100).toFixed(1)}%` : '—';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{auth.companyName} — Supplier Portal</h1>
          <p className="page-subtitle">
            Review incoming NovaGear Purchase Orders, confirm delivery dates, and submit shipment invoices.
          </p>
        </div>
        {auth.supplierStatus === 'Inactive' && (
          <span className="badge badge-neutral">Account Status: Inactive (Read-Only for New POs)</span>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">New Pending POs</div>
          <div className="kpi-value" style={{ color: pendingCount > 0 ? '#b45309' : 'var(--text-primary)' }}>
            {pendingCount}
          </div>
          <div className="kpi-hint">Requires Accept or Decline</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Accepted / Preparing</div>
          <div className="kpi-value">{acceptedCount}</div>
          <div className="kpi-hint">Awaiting shipment dispatch</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Shipped</div>
          <div className="kpi-value">{shippedCount}</div>
          <div className="kpi-hint">In transit to warehouse</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Completed</div>
          <div className="kpi-value">{receivedOrders.length}</div>
          <div className="kpi-hint">Received &amp; verified</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">My On-Time Rate</div>
          <div className="kpi-value">{onTimeRate}</div>
          <div className="kpi-hint">
            {onTimeCount} of {evaluated.length} on/before ETA
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Assigned Purchase Orders ({myOrders.length})</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Status</th>
                <th>Issued Date</th>
                <th>Expected Delivery</th>
                <th>Received Date</th>
                <th>Invoice Ref</th>
                <th className="text-right">Order Total</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {myOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                    No purchase orders assigned to your account yet.
                  </td>
                </tr>
              ) : (
                myOrders.map((po) => (
                  <tr key={po.po_id}>
                    <td className="mono font-semibold">{po.po_number}</td>
                    <td>
                      <span className={getPoStatusClass(po.status)}>{po.status}</span>
                    </td>
                    <td>{formatDate(po.created_at)}</td>
                    <td>{formatDate(po.expected_delivery_date)}</td>
                    <td>{formatDate(po.received_date)}</td>
                    <td className="mono text-xs">{po.invoice_ref || '—'}</td>
                    <td className="text-right font-semibold">{formatPHP(po.total_amount)}</td>
                    <td className="text-right">
                      <Link
                        href={`/supplier/orders/${po.po_id}`}
                        className={`btn btn-sm ${
                          po.status === 'Pending' || po.status === 'Accepted'
                            ? 'btn-primary'
                            : 'btn-secondary'
                        }`}
                      >
                        {po.status === 'Pending'
                          ? 'Respond'
                          : po.status === 'Accepted'
                            ? 'Dispatch'
                            : 'View'}
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
