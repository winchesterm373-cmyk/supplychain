import Link from 'next/link';
import {
  ArrowUpRight,
  CheckCircle,
  Clock,
  Package,
  Truck,
} from '@phosphor-icons/react/ssr';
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
  const onTimePct = evaluated.length > 0 ? (onTimeCount / evaluated.length) * 100 : null;
  const onTimeRate = onTimePct !== null ? `${onTimePct.toFixed(1)}%` : '—';

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <span className="eyebrow-pill">Supplier Portal · {auth.companyName}</span>
          <h1 className="page-title">{auth.companyName}</h1>
          <p className="page-subtitle">
            Review incoming NovaGear Purchase Orders, confirm delivery dates, and submit shipment invoices.
          </p>
        </div>
        {auth.supplierStatus === 'Inactive' && (
          <span className="badge badge-neutral">Account Status: Inactive (Read-Only for New POs)</span>
        )}
      </div>

      {/* Asymmetric Bento KPI Section */}
      <div className="bento-grid">
        <div className="bento-hero bezel-card bezel-card-interactive reveal stagger-1">
          <div className="bezel-core kpi-card">
            <div>
              <div className="flex items-center justify-between">
                <span className="kpi-label">My On-Time Rate</span>
                <CheckCircle size={20} weight="light" style={{ color: 'var(--success-text)' }} />
              </div>
              <div className="kpi-hero-value">{onTimeRate}</div>
              <div className="kpi-hint">
                {onTimeCount} of {evaluated.length} deliveries received on or before ETA
              </div>
            </div>

            <div className="pt-5 mt-5" style={{ borderTop: '1px solid var(--hairline)' }}>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, onTimePct ?? 0))}%` }}
                />
              </div>
              <div className="kpi-hint">
                {receivedOrders.length} completed orders fulfilled for NovaGear E-Commerce
              </div>
            </div>
          </div>
        </div>

        <div className="bento-tiles">
          <div className="bezel-card bezel-card-interactive reveal stagger-1">
            <div className="bezel-core kpi-card">
              <div className="flex items-center justify-between">
                <span className="kpi-label">New Pending POs</span>
                <Clock
                  size={19}
                  weight="light"
                  style={{ color: pendingCount > 0 ? '#b45309' : 'var(--text-muted)' }}
                />
              </div>
              <div
                className="kpi-value"
                style={{ color: pendingCount > 0 ? '#b45309' : 'var(--text-primary)' }}
              >
                {pendingCount}
              </div>
              <div className="kpi-hint">Requires Accept or Decline</div>
            </div>
          </div>

          <div className="bezel-card bezel-card-interactive reveal stagger-2">
            <div className="bezel-core kpi-card">
              <div className="flex items-center justify-between">
                <span className="kpi-label">Accepted / Preparing</span>
                <Package size={19} weight="light" style={{ color: 'var(--info-text)' }} />
              </div>
              <div className="kpi-value">{acceptedCount}</div>
              <div className="kpi-hint">Awaiting shipment dispatch</div>
            </div>
          </div>

          <div className="bezel-card bezel-card-interactive reveal stagger-3">
            <div className="bezel-core kpi-card">
              <div className="flex items-center justify-between">
                <span className="kpi-label">Shipped</span>
                <Truck size={19} weight="light" style={{ color: 'var(--indigo-text)' }} />
              </div>
              <div className="kpi-value">{shippedCount}</div>
              <div className="kpi-hint">In transit to warehouse</div>
            </div>
          </div>

          <div className="bezel-card bezel-card-interactive reveal stagger-4">
            <div className="bezel-core kpi-card">
              <div className="flex items-center justify-between">
                <span className="kpi-label">Completed</span>
                <CheckCircle size={19} weight="light" style={{ color: 'var(--success-text)' }} />
              </div>
              <div className="kpi-value">{receivedOrders.length}</div>
              <div className="kpi-hint">Received &amp; verified</div>
            </div>
          </div>
        </div>
      </div>

      <section className="bezel-card reveal stagger-2">
        <div className="bezel-core">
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
                  myOrders.map((po) => {
                    const isActionable = po.status === 'Pending' || po.status === 'Accepted';
                    return (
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
                              isActionable ? 'btn-primary btn-pill-nest group' : 'btn-secondary'
                            }`}
                          >
                            <span>
                              {po.status === 'Pending'
                                ? 'Respond'
                                : po.status === 'Accepted'
                                  ? 'Dispatch'
                                  : 'View'}
                            </span>
                            {isActionable && (
                              <span className="btn-icon-nest" style={{ width: 22, height: 22 }}>
                                <ArrowUpRight size={12} weight="light" />
                              </span>
                            )}
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
