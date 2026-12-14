import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import {
  nonEmpty,
  parseNonNegativeInt,
  parsePositiveAmount,
  parsePositiveInt,
} from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const productId = parsePositiveInt(id);
  if (!productId) {
    return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const supplierId = parsePositiveInt(body?.supplier_id);
  const sku = nonEmpty(body?.sku).toUpperCase();
  const productName = nonEmpty(body?.product_name);
  const category = nonEmpty(body?.category);
  const unitCost = parsePositiveAmount(body?.unit_cost);
  const currentStock = parseNonNegativeInt(body?.current_stock);
  const reorderLevel = parseNonNegativeInt(body?.reorder_level);

  if (!supplierId || !sku || !productName || !category) {
    return NextResponse.json(
      { error: 'Supplier, SKU, Product Name, and Category are required.' },
      { status: 400 },
    );
  }
  if (unitCost === null) {
    return NextResponse.json({ error: 'Unit cost must be greater than 0.' }, { status: 400 });
  }
  if (currentStock === null || reorderLevel === null) {
    return NextResponse.json(
      { error: 'Current stock and reorder level must be non-negative whole numbers.' },
      { status: 400 },
    );
  }

  const db = getDb();
  const { data, error } = await db
    .from('products')
    .update({
      supplier_id: supplierId,
      sku,
      product_name: productName,
      category,
      unit_cost: unitCost,
      current_stock: currentStock,
      reorder_level: reorderLevel,
      updated_at: new Date().toISOString(),
    })
    .eq('product_id', productId)
    .select('*, suppliers(supplier_id, company_name, status)')
    .maybeSingle();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: `SKU "${sku}" is already assigned to another product.` }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  return NextResponse.json({ product: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const productId = parsePositiveInt(id);
  if (!productId) {
    return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
  }

  const db = getDb();
  const { count: poItemCount } = await db
    .from('po_items')
    .select('po_item_id', { count: 'exact', head: true })
    .eq('product_id', productId);

  if ((poItemCount ?? 0) > 0) {
    return NextResponse.json(
      { error: 'Cannot delete this product because it is referenced by existing Purchase Orders.' },
      { status: 409 },
    );
  }

  const { count: movementCount } = await db
    .from('stock_movements')
    .select('movement_id', { count: 'exact', head: true })
    .eq('product_id', productId);

  if ((movementCount ?? 0) > 0) {
    return NextResponse.json(
      { error: 'Cannot delete this product because it has stock movement audit history.' },
      { status: 409 },
    );
  }

  const { error } = await db.from('products').delete().eq('product_id', productId);
  if (error) {
    if (error.code === '23503') {
      return NextResponse.json(
        { error: 'Cannot delete this product because it is linked to existing records.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
