import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@phosphor-icons/react/ssr';
import AdminPoActions from '@/components/AdminPoActions';
import PoDocumentView from '@/components/PoDocumentView';
import PrintButton from '@/components/PrintButton';
import { getPoDetailById } from '@/lib/po';
import { parsePositiveInt } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export default async function AdminPurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const poId = parsePositiveInt(id);
  if (!poId) notFound();

  const detail = await getPoDetailById(poId);
  if (!detail) notFound();

  return (
    <div>
      <div className="page-header no-print reveal">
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
            <span className="eyebrow-pill">Purchase Order Record</span>
          </div>
          <h1 className="page-title">Purchase Order Details</h1>
        </div>
        <div className="flex flex-wrap items-start gap-2.5">
          <PrintButton />
          <AdminPoActions poId={detail.po_id} poNumber={detail.po_number} status={detail.status} />
        </div>
      </div>

      <PoDocumentView po={detail} />
    </div>
  );
}
