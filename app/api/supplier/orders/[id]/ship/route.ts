import { NextResponse } from 'next/server';
import { requireApiSupplier } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { nonEmpty, parsePositiveInt } from '@/lib/validation';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiSupplier();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const poId = parsePositiveInt(id);
  if (!poId) return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 });

  const body = await request.json().catch(() => null);
  const invoiceRef = nonEmpty(body?.invoice_ref);
  if (!invoiceRef) {
    return NextResponse.json(
      { error: 'Invoice reference is required before marking as Shipped.' },
      { status: 400 },
    );
  }

  const db = getDb();
  const { data: existing } = await db
    .from('purchase_orders')
    .select('po_id, supplier_id, status')
    .eq('po_id', poId)
    .maybeSingle();

  if (!existing || existing.supplier_id !== auth.supplierId) {
    return NextResponse.json({ error: 'Purchase order not found.' }, { status: 404 });
  }
  if (existing.status !== 'Accepted') {
    return NextResponse.json(
      { error: `Only Accepted orders can be marked as Shipped (current status: ${existing.status}).` },
      { status: 409 },
    );
  }

  const { data, error } = await db
    .from('purchase_orders')
    .update({
      status: 'Shipped',
      invoice_ref: invoiceRef,
    })
    .eq('po_id', poId)
    .eq('supplier_id', auth.supplierId)
    .eq('status', 'Accepted')
    .select()
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Unable to mark order as shipped.' },
      { status: 409 },
    );
  }

  return NextResponse.json({ order: data });
}
