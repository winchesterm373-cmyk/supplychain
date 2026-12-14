'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CheckCircle2 } from 'lucide-react';

export default function AdminPoActions({
  poId,
  poNumber,
  status,
}: {
  poId: number;
  poNumber: string;
  status: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<'cancel' | 'receive' | null>(null);
  const [error, setError] = useState('');

  async function handleCancel() {
    setError('');
    if (!window.confirm(`Cancel Purchase Order ${poNumber}? This cannot be undone.`)) return;

    setLoading('cancel');
    try {
      const res = await fetch(`/api/admin/purchase-orders/${poId}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to cancel Purchase Order.');
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while cancelling Purchase Order.');
    } finally {
      setLoading(null);
    }
  }

  async function handleReceive() {
    setError('');
    if (
      !window.confirm(
        `Confirm delivery for ${poNumber}? This will atomically increment stock counts and record SUPPLIER_IN movements.`,
      )
    ) {
      return;
    }

    setLoading('receive');
    try {
      const res = await fetch(`/api/admin/purchase-orders/${poId}/receive`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to receive Purchase Order.');
        setLoading(null);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while receiving Purchase Order.');
    } finally {
      setLoading(null);
    }
  }

  if (status !== 'Pending' && status !== 'Shipped') {
    return null;
  }

  return (
    <div className="no-print flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        {status === 'Pending' && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={loading !== null}
            className="btn btn-danger"
          >
            <Ban size={16} />
            {loading === 'cancel' ? 'Cancelling...' : 'Cancel PO'}
          </button>
        )}

        {status === 'Shipped' && (
          <button
            type="button"
            onClick={handleReceive}
            disabled={loading !== null}
            className="btn btn-success"
          >
            <CheckCircle2 size={16} />
            {loading === 'receive' ? 'Receiving Stock...' : 'Mark as Received'}
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
