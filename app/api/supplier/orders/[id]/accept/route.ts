import { NextResponse } from 'next/server';
import { requireApiSupplier } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { isDateOnOrAfterToday, nonEmpty, parsePositiveInt } from '@/lib/validation';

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
  const expectedDeliveryDate = nonEmpty(body?.expected_delivery_date);

  if (!expectedDeliveryDate || !isDateOnOrAfterToday(expectedDeliveryDate)) {
    return NextResponse.json(
      { error: 'Expected delivery date must be today or a future date.' },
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
  if (existing.status !== 'Pending') {
    return NextResponse.json(
      { error: `Only Pending orders can be accepted (current status: ${existing.status}).` },
      { status: 409 },
    );
  }

  const { data, error } = await db
    .from('purchase_orders')
    .update({
      status: 'Accepted',
      expected_delivery_date: expectedDeliveryDate,
    })
    .eq('po_id', poId)
    .eq('supplier_id', auth.supplierId)
    .eq('status', 'Pending')
    .select()
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Unable to accept order.' },
      { status: 409 },
    );
  }

  return NextResponse.json({ order: data });
}
