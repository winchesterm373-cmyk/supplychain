import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import {
  nonEmpty,
  parseNonNegativeInt,
  parsePositiveAmount,
  parsePositiveInt,
} from '@/lib/validation';

export async function GET() {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { data, error } = await db
    .from('products')
    .select('*, suppliers(supplier_id, company_name, status)')
    .order('product_name', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ products: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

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
  const { data: supplier } = await db
    .from('suppliers')
    .select('supplier_id')
    .eq('supplier_id', supplierId)
    .maybeSingle();

  if (!supplier) {
    return NextResponse.json({ error: 'Selected supplier does not exist.' }, { status: 400 });
  }

  const { data, error } = await db
    .from('products')
    .insert({
      supplier_id: supplierId,
      sku,
      product_name: productName,
      category,
      unit_cost: unitCost,
      current_stock: currentStock,
      reorder_level: reorderLevel,
    })
    .select('*, suppliers(supplier_id, company_name, status)')
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: `SKU "${sku}" already exists.` }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ product: data }, { status: 201 });
}
