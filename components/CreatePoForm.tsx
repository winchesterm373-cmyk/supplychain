'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Plus, Trash } from '@phosphor-icons/react';
import { formatPHP } from '@/lib/format';

export interface ActiveSupplierOption {
  supplier_id: number;
  company_name: string;
}

export interface CatalogProductOption {
  product_id: number;
  supplier_id: number;
  sku: string;
  product_name: string;
  unit_cost: number;
  current_stock: number;
  reorder_level: number;
}

interface LineItemDraft {
  key: string;
  product_id: string;
  quantity: string;
  unit_cost: string;
}

interface CreatePoFormProps {
  suppliers: ActiveSupplierOption[];
  products: CatalogProductOption[];
  preselectedProduct?: CatalogProductOption | null;
  inactiveProductWarning?: string;
}

export default function CreatePoForm({
  suppliers,
  products,
  preselectedProduct,
  inactiveProductWarning,
}: CreatePoFormProps) {
  const router = useRouter();
  const initialSupplierId = preselectedProduct
    ? String(preselectedProduct.supplier_id)
    : suppliers[0]
      ? String(suppliers[0].supplier_id)
      : '';

  const initialSuggestedQty = preselectedProduct
    ? String(Math.max(10, preselectedProduct.reorder_level * 2 - preselectedProduct.current_stock))
    : '10';

  const [supplierId, setSupplierId] = useState<string>(initialSupplierId);
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState<LineItemDraft[]>(() => {
    if (preselectedProduct) {
      return [
        {
          key: 'line-1',
          product_id: String(preselectedProduct.product_id),
          quantity: initialSuggestedQty,
          unit_cost: String(preselectedProduct.unit_cost),
        },
      ];
    }
    const firstProd = products.find((p) => String(p.supplier_id) === initialSupplierId);
    return [
      {
        key: 'line-1',
        product_id: firstProd ? String(firstProd.product_id) : '',
        quantity: '10',
        unit_cost: firstProd ? String(firstProd.unit_cost) : '',
      },
    ];
  });

  const [error, setError] = useState(inactiveProductWarning || '');
  const [submitting, setSubmitting] = useState(false);

  const supplierProducts = useMemo(
    () => products.filter((p) => String(p.supplier_id) === supplierId),
    [products, supplierId],
  );

  function handleSupplierChange(nextSupplierId: string) {
    setSupplierId(nextSupplierId);
    setError('');
    const nextProds = products.filter((p) => String(p.supplier_id) === nextSupplierId);
    const first = nextProds[0];
    setItems([
      {
        key: `line-${Date.now()}`,
        product_id: first ? String(first.product_id) : '',
        quantity: '10',
        unit_cost: first ? String(first.unit_cost) : '',
      },
    ]);
  }

  function handleLineProductChange(index: number, nextProductId: string) {
    const prod = supplierProducts.find((p) => String(p.product_id) === nextProductId);
    setItems((prev) =>
      prev.map((row, i) =>
        i === index
          ? {
              ...row,
              product_id: nextProductId,
              unit_cost: prod ? String(prod.unit_cost) : row.unit_cost,
            }
          : row,
      ),
    );
  }

  function addLineItem() {
    const usedIds = new Set(items.map((i) => i.product_id));
    const nextUnused = supplierProducts.find((p) => !usedIds.has(String(p.product_id)));
    const fallback = nextUnused || supplierProducts[0];
    setItems((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        product_id: fallback ? String(fallback.product_id) : '',
        quantity: '10',
        unit_cost: fallback ? String(fallback.unit_cost) : '',
      },
    ]);
  }

  function removeLineItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const grandTotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity);
      const cost = Number(item.unit_cost);
      if (Number.isFinite(qty) && qty > 0 && Number.isFinite(cost) && cost > 0) {
        return sum + qty * cost;
      }
      return sum;
    }, 0);
  }, [items]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!supplierId) {
      setError('Please select an active supplier.');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one line item.');
      return;
    }

    const seen = new Set<string>();
    const payloadItems: Array<{ product_id: number; quantity: number; unit_cost: number }> = [];

    for (const row of items) {
      if (!row.product_id) {
        setError('Each line item must select a product.');
        return;
      }
      if (seen.has(row.product_id)) {
        setError('Duplicate product selected across rows. Combine quantities onto one line.');
        return;
      }
      const qty = Number(row.quantity);
      const cost = Number(row.unit_cost);
      if (!Number.isInteger(qty) || qty <= 0) {
        setError('Every line item quantity must be a whole number greater than 0.');
        return;
      }
      if (!Number.isFinite(cost) || cost <= 0) {
        setError('Every line item unit cost must be greater than 0.');
        return;
      }
      seen.add(row.product_id);
      payloadItems.push({
        product_id: Number(row.product_id),
        quantity: qty,
        unit_cost: Math.round(cost * 100) / 100,
      });
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/purchase-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id: Number(supplierId),
          remarks: remarks.trim(),
          items: payloadItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create purchase order.');
        setSubmitting(false);
        return;
      }

      router.push(`/admin/purchase-orders/${data.order.po_id}`);
      router.refresh();
    } catch {
      setError('Network error while creating purchase order.');
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header reveal">
        <div>
          <Link
            href="/admin/purchase-orders"
            className="inline-flex items-center gap-1.5 text-sm font-medium no-underline mb-2"
            style={{ color: 'var(--accent-brand)' }}
          >
            <ArrowLeft size={16} weight="light" />
            Back to Purchase Orders
          </Link>
          <div>
            <span className="eyebrow-pill">Replenishment Draft</span>
          </div>
          <h1 className="page-title">Create Purchase Order</h1>
          <p className="page-subtitle">
            Select an active supplier to filter catalog items, review unit costs, and issue a Pending PO.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {error && (
          <div className="alert alert-error reveal" role="alert">
            {error}
          </div>
        )}

        <div className="bezel-card reveal stagger-1">
          <div className="bezel-core">
            <div className="card-header">
              <h2 className="card-title">Order Header</h2>
            </div>
            <div className="card-body grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="po-supplier">
                  Supplier (Active Only)
                </label>
                <select
                  id="po-supplier"
                  name="supplier_id"
                  className="form-select"
                  value={supplierId}
                  onChange={(e) => handleSupplierChange(e.target.value)}
                  required
                >
                  <option value="">Select active supplier...</option>
                  {suppliers.map((s) => (
                    <option key={s.supplier_id} value={s.supplier_id}>
                      {s.company_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="po-remarks">
                  Notes / Remarks (Optional)
                </label>
                <input
                  id="po-remarks"
                  name="remarks"
                  className="form-input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Urgent warehouse replenishment..."
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bezel-card reveal stagger-2">
          <div className="bezel-core">
            <div className="card-header">
              <h2 className="card-title">PO Line Items</h2>
              <button
                type="button"
                onClick={addLineItem}
                disabled={supplierProducts.length === 0}
                className="btn btn-secondary btn-sm"
              >
                <Plus size={15} weight="light" />
                Add Line Item
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="text-right" style={{ width: 130 }}>
                      Quantity
                    </th>
                    <th className="text-right" style={{ width: 160 }}>
                      Unit Cost (₱)
                    </th>
                    <th className="text-right" style={{ width: 160 }}>
                      Line Subtotal
                    </th>
                    <th className="text-right" style={{ width: 70 }}>
                      Remove
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {supplierProducts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-6" style={{ color: 'var(--text-muted)' }}>
                        This supplier has no products in the catalog yet.
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => {
                      const qty = Number(row.quantity);
                      const cost = Number(row.unit_cost);
                      const lineSub =
                        Number.isFinite(qty) && qty > 0 && Number.isFinite(cost) && cost > 0
                          ? qty * cost
                          : 0;

                      return (
                        <tr key={row.key}>
                          <td>
                            <select
                              name={`product_${idx}`}
                              aria-label={`Product for line ${idx + 1}`}
                              className="form-select"
                              value={row.product_id}
                              onChange={(e) => handleLineProductChange(idx, e.target.value)}
                              required
                            >
                              <option value="">Select product...</option>
                              {supplierProducts.map((p) => (
                                <option key={p.product_id} value={p.product_id}>
                                  {p.sku} — {p.product_name} (Stock: {p.current_stock} / Reorder: {p.reorder_level})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              name={`quantity_${idx}`}
                              aria-label={`Quantity for line ${idx + 1}`}
                              type="number"
                              min="1"
                              step="1"
                              className="form-input text-right"
                              value={row.quantity}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r)),
                                )
                              }
                              required
                            />
                          </td>
                          <td>
                            <input
                              name={`unit_cost_${idx}`}
                              aria-label={`Unit cost for line ${idx + 1}`}
                              type="number"
                              min="0.01"
                              step="0.01"
                              className="form-input text-right"
                              value={row.unit_cost}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, unit_cost: e.target.value } : r)),
                                )
                              }
                              required
                            />
                          </td>
                          <td className="text-right font-semibold">{formatPHP(lineSub)}</td>
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={() => removeLineItem(idx)}
                              disabled={items.length <= 1}
                              className="btn btn-danger-outline btn-sm"
                              aria-label={`Remove line ${idx + 1}`}
                            >
                              <Trash size={15} weight="light" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div
              className="card-body flex flex-wrap items-center justify-between gap-4"
              style={{ borderTop: '1px solid var(--hairline)', background: 'var(--bg-subtle)' }}
            >
              <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Grand Total:{' '}
                <strong className="text-lg ml-1 tabular" style={{ color: 'var(--text-primary)' }}>
                  {formatPHP(grandTotal)}
                </strong>
              </div>
              <div className="flex gap-2.5">
                <Link href="/admin/purchase-orders" className="btn btn-secondary">
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting || supplierProducts.length === 0}
                  className="btn btn-primary btn-pill-nest group"
                >
                  <span>{submitting ? 'Creating PO...' : 'Submit Purchase Order'}</span>
                  <span className="btn-icon-nest">
                    <ArrowUpRight size={14} weight="light" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
