'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import PrintButton from './PrintButton';
import { formatDate, formatDateTime, formatPHP, getPoStatusClass } from '@/lib/format';

export interface ProcurementOrderRow {
  po_id: number;
  po_number: string;
  supplier_name: string;
  status: string;
  total_amount: number;
  expected_delivery_date: string | null;
  received_date: string | null;
  created_at: string;
}

export interface StockMovementRow {
  movement_id: number;
  movement_type: 'ECOMMERCE_OUT' | 'SUPPLIER_IN';
  quantity_change: number;
  reference_code: string;
  created_at: string;
  sku: string;
  product_name: string;
}

export interface SupplierPerformanceRow {
  supplier_id: number;
  company_name: string;
  status: string;
  total_spend: number;
  completed_orders: number;
  declined_orders: number;
  on_time_count: number;
  evaluated_count: number;
}

type ReportTab = 'procurement' | 'movements' | 'suppliers';

export default function ReportsClient({
  initialTab,
  orders,
  movements,
  supplierPerformance,
}: {
  initialTab: ReportTab;
  orders: ProcurementOrderRow[];
  movements: StockMovementRow[];
  supplierPerformance: SupplierPerformanceRow[];
}) {
  const [tab, setTab] = useState<ReportTab>(initialTab);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [movementFilter, setMovementFilter] = useState('All');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const createdDay = o.created_at.slice(0, 10);
      if (dateFrom && createdDay < dateFrom) return false;
      if (dateTo && createdDay > dateTo) return false;
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      return true;
    });
  }, [orders, dateFrom, dateTo, statusFilter]);

  const filteredOrderSpend = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + o.total_amount, 0),
    [filteredOrders],
  );

  const filteredReceivedSpend = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status === 'Received')
        .reduce((sum, o) => sum + o.total_amount, 0),
    [filteredOrders],
  );

  const filteredMovements = useMemo(() => {
    if (movementFilter === 'All') return movements;
    return movements.filter((m) => m.movement_type === movementFilter);
  }, [movements, movementFilter]);

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <span className="eyebrow-pill">Audit &amp; Telemetry</span>
          <h1 className="page-title">Reports &amp; Audit Ledger</h1>
          <p className="page-subtitle">
            Live procurement spend summaries, immutable stock movement logs, and supplier performance metrics.
          </p>
        </div>
        <PrintButton label="Print Report" />
      </div>

      <div className="tab-strip no-print reveal stagger-1">
        <button
          type="button"
          onClick={() => setTab('procurement')}
          className={`tab-btn ${tab === 'procurement' ? 'active' : ''}`}
        >
          Procurement Summary Report
        </button>
        <button
          type="button"
          onClick={() => setTab('movements')}
          className={`tab-btn ${tab === 'movements' ? 'active' : ''}`}
        >
          Stock Movement Ledger
        </button>
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`tab-btn ${tab === 'suppliers' ? 'active' : ''}`}
        >
          Supplier Performance Report
        </button>
      </div>

      {tab === 'procurement' && (
        <div className="flex flex-col gap-5">
          <div className="bezel-card no-print reveal stagger-1">
            <div className="bezel-core card-body filter-bar">
              <div className="form-group" style={{ minWidth: 165 }}>
                <label className="form-label" htmlFor="rep-from">
                  From Date
                </label>
                <input
                  id="rep-from"
                  name="dateFrom"
                  type="date"
                  className="form-input"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ minWidth: 165 }}>
                <label className="form-label" htmlFor="rep-to">
                  To Date
                </label>
                <input
                  id="rep-to"
                  name="dateTo"
                  type="date"
                  className="form-input"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ minWidth: 175 }}>
                <label className="form-label" htmlFor="rep-status">
                  Status
                </label>
                <select
                  id="rep-status"
                  name="statusFilter"
                  className="form-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  {['All', 'Pending', 'Accepted', 'Shipped', 'Received', 'Declined', 'Cancelled'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              {(dateFrom || dateTo || statusFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                    setStatusFilter('All');
                  }}
                  className="btn btn-secondary mt-5"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          <div className="kpi-grid reveal stagger-2">
            <div className="bezel-card">
              <div className="bezel-core kpi-card">
                <div className="kpi-label">Filtered POs</div>
                <div className="kpi-value">{filteredOrders.length}</div>
              </div>
            </div>
            <div className="bezel-card">
              <div className="bezel-core kpi-card">
                <div className="kpi-label">Filtered Total Value</div>
                <div className="kpi-value">{formatPHP(filteredOrderSpend)}</div>
              </div>
            </div>
            <div className="bezel-card">
              <div className="bezel-core kpi-card">
                <div className="kpi-label">Received Spend (Filtered)</div>
                <div className="kpi-value">{formatPHP(filteredReceivedSpend)}</div>
              </div>
            </div>
          </div>

          <div className="bezel-card reveal stagger-3">
            <div className="bezel-core">
              <div className="card-header">
                <h2 className="card-title">Procurement Summary</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PO Number</th>
                      <th>Supplier</th>
                      <th>Status</th>
                      <th>Created Date</th>
                      <th>Expected ETA</th>
                      <th>Received Date</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                          No purchase orders in selected range.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => (
                        <tr key={o.po_id}>
                          <td>
                            <Link
                              href={`/admin/purchase-orders/${o.po_id}`}
                              className="mono font-semibold no-underline"
                              style={{ color: 'var(--accent-brand)' }}
                            >
                              {o.po_number}
                            </Link>
                          </td>
                          <td>{o.supplier_name}</td>
                          <td>
                            <span className={getPoStatusClass(o.status)}>{o.status}</span>
                          </td>
                          <td>{formatDate(o.created_at)}</td>
                          <td>{formatDate(o.expected_delivery_date)}</td>
                          <td>{formatDate(o.received_date)}</td>
                          <td className="text-right font-semibold">{formatPHP(o.total_amount)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="bezel-card reveal stagger-2">
          <div className="bezel-core">
            <div className="card-header">
              <h2 className="card-title">Stock Movement Ledger</h2>
              <select
                name="movementFilter"
                aria-label="Filter movement type"
                className="form-select no-print"
                style={{ width: 'auto', minWidth: 195 }}
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value)}
              >
                <option value="All">All Movements</option>
                <option value="SUPPLIER_IN">SUPPLIER_IN</option>
                <option value="ECOMMERCE_OUT">ECOMMERCE_OUT</option>
              </select>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Movement Type</th>
                    <th>Reference Code</th>
                    <th className="text-right">Quantity Change</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                        No stock movements recorded.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((m) => (
                      <tr key={m.movement_id}>
                        <td>{formatDateTime(m.created_at)}</td>
                        <td className="mono font-medium">{m.sku}</td>
                        <td>{m.product_name}</td>
                        <td>
                          <span
                            className={
                              m.movement_type === 'SUPPLIER_IN' ? 'badge badge-success' : 'badge badge-warning'
                            }
                          >
                            {m.movement_type}
                          </span>
                        </td>
                        <td className="mono text-xs font-medium">{m.reference_code}</td>
                        <td
                          className="text-right font-bold"
                          style={{
                            color: m.quantity_change >= 0 ? 'var(--success-text)' : 'var(--danger-text)',
                          }}
                        >
                          {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="bezel-card reveal stagger-2">
          <div className="bezel-core">
            <div className="card-header">
              <h2 className="card-title">Supplier Performance Report</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Status</th>
                    <th className="text-right">Completed POs</th>
                    <th className="text-right">Declined POs</th>
                    <th className="text-right">On-Time Rate</th>
                    <th className="text-right">Total Spend (Received)</th>
                  </tr>
                </thead>
                <tbody>
                  {supplierPerformance.map((s) => {
                    const rate =
                      s.evaluated_count > 0
                        ? `${((s.on_time_count / s.evaluated_count) * 100).toFixed(1)}%`
                        : '—';
                    return (
                      <tr key={s.supplier_id}>
                        <td className="font-semibold">{s.company_name}</td>
                        <td>
                          <span className={s.status === 'Active' ? 'badge badge-success' : 'badge badge-neutral'}>
                            {s.status}
                          </span>
                        </td>
                        <td className="text-right">{s.completed_orders}</td>
                        <td className="text-right">{s.declined_orders}</td>
                        <td className="text-right font-semibold">{rate}</td>
                        <td className="text-right font-semibold">{formatPHP(s.total_spend)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
