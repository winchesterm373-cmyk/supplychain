import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { nonEmpty, parsePositiveAmount, parsePositiveInt } from '@/lib/validation';

export async function GET() {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { data, error } = await db
    .from('purchase_orders')
    .select('*, suppliers(supplier_id, company_name)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ orders: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const supplierId = parsePositiveInt(body?.supplier_id);
  const remarks = nonEmpty(body?.remarks);
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!supplierId) {
    return NextResponse.json({ error: 'Please select an active supplier.' }, { status: 400 });
  }
  if (rawItems.length === 0) {
    return NextResponse.json({ error: 'Please add at least one line item.' }, { status: 400 });
  }

  const seenProducts = new Set<number>();
  const normalizedItems: Array<{ product_id: number; quantity: number; unit_cost: number }> = [];

  for (const item of rawItems) {
    const productId = parsePositiveInt(item?.product_id);
    const quantity = parsePositiveInt(item?.quantity);
    const unitCost = parsePositiveAmount(item?.unit_cost);

    if (!productId) {
      return NextResponse.json({ error: 'Each line item must select a valid product.' }, { status: 400 });
    }
    if (seenProducts.has(productId)) {
      return NextResponse.json(
        { error: 'Duplicate product rows detected. Combine quantities onto a single line item.' },
        { status: 400 },
      );
    }
    if (!quantity) {
      return NextResponse.json({ error: 'Line item quantity must be greater than 0.' }, { status: 400 });
    }
    if (unitCost === null) {
      return NextResponse.json({ error: 'Line item unit cost must be greater than 0.' }, { status: 400 });
    }

    seenProducts.add(productId);
    normalizedItems.push({ product_id: productId, quantity, unit_cost: unitCost });
  }

  const db = getDb();
  const { data, error } = await db.rpc('create_purchase_order', {
    p_supplier_id: supplierId,
    p_created_by: auth.userId,
    p_remarks: remarks || null,
    p_items: normalizedItems,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const created = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ order: created }, { status: 201 });
}
