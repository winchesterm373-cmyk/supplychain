import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@phosphor-icons/react/ssr';
import PoDocumentView from '@/components/PoDocumentView';
import PrintButton from '@/components/PrintButton';
import SupplierOrderActions from '@/components/SupplierOrderActions';
import { requireSupplier } from '@/lib/auth';
import { getPoDetailById } from '@/lib/po';
import { parsePositiveInt } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export default async function SupplierOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireSupplier();
  const { id } = await params;
  const poId = parsePositiveInt(id);
  if (!poId) notFound();

  const detail = await getPoDetailById(poId, auth.supplierId);
  if (!detail) notFound();

  return (
    <div>
      <div className="page-header no-print reveal">
        <div>
          <Link
            href="/supplier/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium no-underline mb-2"
            style={{ color: 'var(--accent-brand)' }}
          >
            <ArrowLeft size={16} weight="light" />
            Back to Orders Dashboard
          </Link>
          <div>
            <span className="eyebrow-pill">Assigned Fulfillment Order</span>
          </div>
          <h1 className="page-title">Purchase Order Details</h1>
        </div>
        <PrintButton />
      </div>

      <SupplierOrderActions poId={detail.po_id} status={detail.status} />
      <PoDocumentView po={detail} />
    </div>
  );
}
