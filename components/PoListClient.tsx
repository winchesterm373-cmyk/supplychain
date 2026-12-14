'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { formatDate, formatPHP, getPoStatusClass } from '@/lib/format';

export interface PoSummaryRow {
  po_id: number;
  po_number: string;
  supplier_name: string;
  status: string;
  total_amount: number;
  expected_delivery_date: string | null;
  received_date: string | null;
  invoice_ref: string | null;
  created_at: string;
}

const STATUSES = ['All', 'Pending', 'Accepted', 'Shipped', 'Received', 'Declined', 'Cancelled'] as const;

export default function PoListClient({ orders }: { orders: PoSummaryRow[] }) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'All' || o.status === statusFilter;
      const matchQuery =
        !q ||
        o.po_number.toLowerCase().includes(q) ||
        o.supplier_name.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [orders, statusFilter, search]);

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <span className="eyebrow-pill">Procurement Pipeline</span>
          <h1 className="page-title">Purchase Orders</h1>
          <p className="page-subtitle">
            Track replenishment orders from creation through supplier dispatch and warehouse receipt.
          </p>
        </div>
        <Link href="/admin/purchase-orders/new" className="btn btn-primary btn-pill-nest group">
          <span>New Purchase Order</span>
          <span className="btn-icon-nest">
            <Plus size={14} weight="light" />
          </span>
        </Link>
      </div>

      <div className="tab-strip reveal stagger-1">
        {STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`tab-btn ${statusFilter === st ? 'active' : ''}`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="bezel-card reveal stagger-2">
        <div className="bezel-core">
          <div className="card-header">
            <div className="relative w-full max-w-sm">
              <MagnifyingGlass
                size={16}
                weight="light"
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                name="poSearch"
                type="text"
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search PO number or supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Showing {filtered.length} of {orders.length} orders
            </span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Supplier</th>
                  <th>Status</th>
                  <th>Expected ETA</th>
                  <th>Received Date</th>
                  <th>Invoice Ref</th>
                  <th className="text-right">Total Amount</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                      No purchase orders match your filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((o) => (
                    <tr key={o.po_id}>
                      <td className="mono font-semibold">{o.po_number}</td>
                      <td className="font-medium">{o.supplier_name}</td>
                      <td>
                        <span className={getPoStatusClass(o.status)}>{o.status}</span>
                      </td>
                      <td>{formatDate(o.expected_delivery_date)}</td>
                      <td>{formatDate(o.received_date)}</td>
                      <td className="mono text-xs">{o.invoice_ref || '—'}</td>
                      <td className="text-right font-semibold">{formatPHP(o.total_amount)}</td>
                      <td className="text-right">
                        <Link
                          href={`/admin/purchase-orders/${o.po_id}`}
                          className="btn btn-secondary btn-sm btn-pill-nest group"
                        >
                          <span>View</span>
                          <span className="btn-icon-nest" style={{ width: 22, height: 22 }}>
                            <ArrowUpRight size={12} weight="light" />
                          </span>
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
    </div>
  );
}
