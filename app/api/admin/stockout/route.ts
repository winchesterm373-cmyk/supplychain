import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { nonEmpty, parsePositiveInt } from '@/lib/validation';

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const productId = parsePositiveInt(body?.product_id);
  const quantity = parsePositiveInt(body?.quantity);
  const referenceCode = nonEmpty(body?.reference_code);

  if (!productId) {
    return NextResponse.json({ error: 'Please select a product.' }, { status: 400 });
  }
  if (!quantity) {
    return NextResponse.json({ error: 'Quantity sold must be greater than 0.' }, { status: 400 });
  }
  if (!referenceCode) {
    return NextResponse.json({ error: 'Order reference code is required (e.g., ORD-2026-104).' }, { status: 400 });
  }

  const db = getDb();
  const { data, error } = await db.rpc('log_ecommerce_stockout', {
    p_product_id: productId,
    p_quantity: quantity,
    p_reference_code: referenceCode,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ result: row }, { status: 201 });
}
