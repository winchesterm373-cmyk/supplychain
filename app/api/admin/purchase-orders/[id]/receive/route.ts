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
  const { data, error } = await db.rpc('receive_purchase_order', {
    p_po_id: poId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  const received = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ received });
}
