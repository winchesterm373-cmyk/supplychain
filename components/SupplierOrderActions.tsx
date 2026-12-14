'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Truck, XCircle } from '@phosphor-icons/react';
import { todayISODate } from '@/lib/format';

export default function SupplierOrderActions({
  poId,
  status,
}: {
  poId: number;
  status: string;
}) {
  const router = useRouter();
  const minDate = todayISODate();

  const [expectedDate, setExpectedDate] = useState(minDate);
  const [declineRemarks, setDeclineRemarks] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<'accept' | 'decline' | 'ship' | null>(null);

  if (status !== 'Pending' && status !== 'Accepted') {
    return null;
  }

  async function handleAccept(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!expectedDate || expectedDate < minDate) {
      setError(`Expected delivery date must be on or after today (${minDate}).`);
      return;
    }

    setLoading('accept');
    try {
      const res = await fetch(`/api/supplier/orders/${poId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expected_delivery_date: expectedDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to accept Purchase Order.');
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while accepting order.');
    } finally {
      setLoading(null);
    }
  }

  async function handleDecline(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!declineRemarks.trim()) {
      setError('Please provide decline remarks explaining why this PO cannot be fulfilled.');
      return;
    }

    setLoading('decline');
    try {
      const res = await fetch(`/api/supplier/orders/${poId}/decline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remarks: declineRemarks.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to decline Purchase Order.');
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while declining order.');
    } finally {
      setLoading(null);
    }
  }

  async function handleShip(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!invoiceRef.trim()) {
      setError('Invoice / Waybill reference is required before marking as Shipped.');
      return;
    }

    setLoading('ship');
    try {
      const res = await fetch(`/api/supplier/orders/${poId}/ship`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice_ref: invoiceRef.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to mark order as Shipped.');
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while updating shipment status.');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="bezel-card no-print mb-5 reveal stagger-1">
      <div className="bezel-core">
        <div className="card-header">
          <h2 className="card-title">
            {status === 'Pending' ? 'Supplier Response Required' : 'Shipment Dispatch'}
          </h2>
        </div>
        <div className="card-body">
          {error && (
            <div className="alert alert-error mb-4" role="alert">
              {error}
            </div>
          )}

          {status === 'Pending' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form
                onSubmit={handleAccept}
                noValidate
                className="p-5 rounded-2xl flex flex-col gap-3.5"
                style={{ background: 'var(--bg-subtle)', boxShadow: 'inset 0 0 0 1px var(--hairline)' }}
              >
                <div className="font-semibold text-sm">Accept Purchase Order</div>
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-eta">
                    Expected Delivery Date
                  </label>
                  <input
                    id="sup-eta"
                    name="expected_delivery_date"
                    type="date"
                    min={minDate}
                    className="form-input"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading !== null}
                  className="btn btn-success btn-pill-nest group self-start"
                >
                  <span>{loading === 'accept' ? 'Accepting...' : 'Accept Order'}</span>
                  <span className="btn-icon-nest">
                    <Check size={14} weight="light" />
                  </span>
                </button>
              </form>

              <form
                onSubmit={handleDecline}
                noValidate
                className="p-5 rounded-2xl flex flex-col gap-3.5"
                style={{ background: 'var(--bg-subtle)', boxShadow: 'inset 0 0 0 1px var(--hairline)' }}
              >
                <div className="font-semibold text-sm">Decline Purchase Order</div>
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-decline-remarks">
                    Decline Reason (Required)
                  </label>
                  <input
                    id="sup-decline-remarks"
                    name="remarks"
                    className="form-input"
                    value={declineRemarks}
                    onChange={(e) => setDeclineRemarks(e.target.value)}
                    placeholder="e.g., Insufficient warehouse allocation until next week"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading !== null}
                  className="btn btn-danger btn-pill-nest group self-start"
                >
                  <span>{loading === 'decline' ? 'Declining...' : 'Decline Order'}</span>
                  <span className="btn-icon-nest">
                    <XCircle size={14} weight="light" />
                  </span>
                </button>
              </form>
            </div>
          )}

          {status === 'Accepted' && (
            <form onSubmit={handleShip} noValidate className="flex flex-wrap items-end gap-4">
              <div className="form-group flex-1 min-w-[240px]">
                <label className="form-label" htmlFor="sup-invoice">
                  Invoice / Waybill Reference (Required)
                </label>
                <input
                  id="sup-invoice"
                  name="invoice_ref"
                  className="form-input mono"
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  placeholder="INV-2026-9910"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading !== null}
                className="btn btn-primary btn-pill-nest group"
              >
                <span>{loading === 'ship' ? 'Submitting...' : 'Mark as Shipped'}</span>
                <span className="btn-icon-nest">
                  <Truck size={15} weight="light" />
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
