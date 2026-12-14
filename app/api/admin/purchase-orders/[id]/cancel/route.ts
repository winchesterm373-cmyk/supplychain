import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { parsePositiveInt } from '@/lib/validation';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const poId = parsePositiveInt(id);
  if (!poId) {
    return NextResponse.json({ error: 'Invalid Purchase Order ID.' }, { status: 400 });
  }

  const db = getDb();
  const { data: existing } = await db
    .from('purchase_orders')
    .select('po_id, status')
    .eq('po_id', poId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Purchase Order not found.' }, { status: 404 });
  }
  if (existing.status !== 'Pending') {
    return NextResponse.json(
      { error: `Only Pending purchase orders can be cancelled (current status: ${existing.status}).` },
      { status: 409 },
    );
  }

  const { data, error } = await db
    .from('purchase_orders')
    .update({ status: 'Cancelled' })
    .eq('po_id', poId)
    .eq('status', 'Pending')
    .select()
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Purchase Order status changed before cancellation could complete.' },
      { status: 409 },
    );
  }

  return NextResponse.json({ order: data });
}
