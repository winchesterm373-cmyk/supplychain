import { NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { isValidEmail, nonEmpty, parsePositiveInt } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const supplierId = parsePositiveInt(id);
  if (!supplierId) {
    return NextResponse.json({ error: 'Invalid supplier ID.' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const companyName = nonEmpty(body?.company_name);
  const contactPerson = nonEmpty(body?.contact_person);
  const phone = nonEmpty(body?.phone);
  const address = nonEmpty(body?.address);
  const status = body?.status === 'Inactive' ? 'Inactive' : body?.status === 'Active' ? 'Active' : null;
  const email = nonEmpty(body?.email).toLowerCase();

  if (!companyName || !contactPerson || !phone || !address || !status) {
    return NextResponse.json(
      { error: 'Company name, contact person, phone, address, and status are required.' },
      { status: 400 },
    );
  }
  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
  }

  const db = getDb();
  const { data: existing } = await db
    .from('suppliers')
    .select('supplier_id, user_id')
    .eq('supplier_id', supplierId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Supplier not found.' }, { status: 404 });
  }

  if (email) {
    const { error: userErr } = await db
      .from('users')
      .update({ email, full_name: contactPerson })
      .eq('user_id', existing.user_id);

    if (userErr) {
      if (userErr.code === '23505') {
        return NextResponse.json({ error: `Email "${email}" is already used by another account.` }, { status: 409 });
      }
      return NextResponse.json({ error: userErr.message }, { status: 400 });
    }
  }

  const { data, error } = await db
    .from('suppliers')
    .update({
      company_name: companyName,
      contact_person: contactPerson,
      phone,
      address,
      status,
    })
    .eq('supplier_id', supplierId)
    .select('*, users(user_id, full_name, email)')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ supplier: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const supplierId = parsePositiveInt(id);
  if (!supplierId) {
    return NextResponse.json({ error: 'Invalid supplier ID.' }, { status: 400 });
  }

  const db = getDb();
  const { data: existing } = await db
    .from('suppliers')
    .select('supplier_id, user_id')
    .eq('supplier_id', supplierId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Supplier not found.' }, { status: 404 });
  }

  const [{ count: productCount }, { count: poCount }] = await Promise.all([
    db.from('products').select('product_id', { count: 'exact', head: true }).eq('supplier_id', supplierId),
    db.from('purchase_orders').select('po_id', { count: 'exact', head: true }).eq('supplier_id', supplierId),
  ]);

  if ((productCount ?? 0) > 0 || (poCount ?? 0) > 0) {
    return NextResponse.json(
      { error: 'Cannot delete this supplier because they have linked products or purchase orders.' },
      { status: 409 },
    );
  }

  const { error: delSupErr } = await db.from('suppliers').delete().eq('supplier_id', supplierId);
  if (delSupErr) {
    return NextResponse.json({ error: delSupErr.message }, { status: 400 });
  }

  await db.from('users').delete().eq('user_id', existing.user_id);
  return NextResponse.json({ ok: true });
}
