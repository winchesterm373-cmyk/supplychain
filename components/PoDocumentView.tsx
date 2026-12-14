import { formatDate, formatDateTime, formatPHP, getPoStatusClass } from '@/lib/format';

export interface PoLineItemDetail {
  po_item_id: number;
  product_id: number;
  quantity: number;
  unit_cost: number;
  subtotal: number;
  sku: string;
  product_name: string;
  category: string;
}

export interface PoFullDetail {
  po_id: number;
  po_number: string;
  status: string;
  total_amount: number;
  expected_delivery_date: string | null;
  received_date: string | null;
  invoice_ref: string | null;
  remarks: string | null;
  created_at: string;
  created_by_name: string;
  supplier: {
    supplier_id: number;
    company_name: string;
    contact_person: string;
    phone: string;
    address: string;
  };
  items: PoLineItemDetail[];
}

const TIMELINE_STEPS = ['Pending', 'Accepted', 'Shipped', 'Received'] as const;

export default function PoDocumentView({ po }: { po: PoFullDetail }) {
  const stepIndex = TIMELINE_STEPS.indexOf(po.status as (typeof TIMELINE_STEPS)[number]);
  const isTerminalNegative = po.status === 'Declined' || po.status === 'Cancelled';

  return (
    <div className="flex flex-col gap-5">
      <div className="print-only mb-2 pb-3 border-b border-slate-300">
        <div className="text-lg font-bold">NovaGear E-Commerce — StockSync B2B</div>
        <div className="text-xs text-slate-600">Official Purchase Order Document</div>
      </div>

      <div className="bezel-card reveal stagger-1">
        <div className="bezel-core">
          <div className="card-header">
            <div className="flex flex-wrap items-center gap-3">
              <span className="mono text-lg font-bold">{po.po_number}</span>
              <span className={getPoStatusClass(po.status)}>{po.status}</span>
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Issued {formatDateTime(po.created_at)} by <strong>{po.created_by_name}</strong>
            </div>
          </div>

          <div className="card-body">
            {!isTerminalNegative ? (
              <div
                className="timeline mb-6 pb-5"
                style={{ borderBottom: '1px solid var(--hairline)' }}
              >
                {TIMELINE_STEPS.map((step, idx) => {
                  const done = stepIndex > idx || (stepIndex === 3 && idx === 3);
                  const current = stepIndex === idx && !done;
                  return (
                    <div
                      key={step}
                      className={`timeline-step ${done ? 'done' : current ? 'current' : ''}`}
                    >
                      <span className="timeline-dot" />
                      <span>{step}</span>
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <span style={{ color: 'var(--hairline-strong)', marginLeft: 4 }}>→</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="alert alert-error mb-5">
                This Purchase Order was marked as <strong>{po.status}</strong> and is closed.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div
                  className="text-xs font-semibold uppercase tracking-wide mb-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Supplier Vendor
                </div>
                <div className="font-semibold text-base">{po.supplier.company_name}</div>
                <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Contact: {po.supplier.contact_person}
                </div>
                <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Phone: {po.supplier.phone}
                </div>
                <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Address: {po.supplier.address}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                    Expected Delivery
                  </div>
                  <div className="font-medium mt-0.5">{formatDate(po.expected_delivery_date)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                    Received Date
                  </div>
                  <div className="font-medium mt-0.5">{formatDate(po.received_date)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                    Invoice Reference
                  </div>
                  <div className="mono font-medium mt-0.5">{po.invoice_ref || '—'}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                    Order Total
                  </div>
                  <div className="font-bold text-base mt-0.5 tabular">{formatPHP(po.total_amount)}</div>
                </div>
              </div>
            </div>

            {po.remarks && (
              <div
                className="mt-5 p-3.5 rounded-xl text-sm"
                style={{ background: 'var(--bg-subtle)', boxShadow: 'inset 0 0 0 1px var(--hairline)' }}
              >
                <span className="font-semibold">Remarks: </span>
                <span>{po.remarks}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bezel-card reveal stagger-2">
        <div className="bezel-core">
          <div className="card-header">
            <h2 className="card-title">Line Items ({po.items.length})</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="text-right">Quantity</th>
                  <th className="text-right">Unit Cost</th>
                  <th className="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {po.items.map((item) => (
                  <tr key={item.po_item_id}>
                    <td className="mono font-medium">{item.sku}</td>
                    <td className="font-medium">{item.product_name}</td>
                    <td>{item.category}</td>
                    <td className="text-right">{item.quantity}</td>
                    <td className="text-right">{formatPHP(item.unit_cost)}</td>
                    <td className="text-right font-semibold">{formatPHP(item.subtotal)}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={5} className="text-right font-bold" style={{ background: 'var(--bg-subtle)' }}>
                    Grand Total
                  </td>
                  <td className="text-right font-bold text-base" style={{ background: 'var(--bg-subtle)' }}>
                    {formatPHP(po.total_amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
