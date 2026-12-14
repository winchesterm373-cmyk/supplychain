'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, Prohibit } from '@phosphor-icons/react';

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
            <Prohibit size={17} weight="light" />
            {loading === 'cancel' ? 'Cancelling...' : 'Cancel PO'}
          </button>
        )}

        {status === 'Shipped' && (
          <button
            type="button"
            onClick={handleReceive}
            disabled={loading !== null}
            className="btn btn-success btn-pill-nest group"
          >
            <span>{loading === 'receive' ? 'Receiving Stock...' : 'Mark as Received'}</span>
            <span className="btn-icon-nest">
              <CheckCircle size={15} weight="light" />
            </span>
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
