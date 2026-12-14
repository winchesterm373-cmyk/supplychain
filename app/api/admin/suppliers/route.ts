import { NextResponse } from 'next/server';
import { hashPassword, requireApiAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { isValidEmail, nonEmpty } from '@/lib/validation';

export async function GET() {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { data, error } = await db
    .from('suppliers')
    .select('*, users(user_id, full_name, email)')
    .order('company_name', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ suppliers: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const companyName = nonEmpty(body?.company_name);
  const contactPerson = nonEmpty(body?.contact_person);
  const phone = nonEmpty(body?.phone);
  const address = nonEmpty(body?.address);
  const status = body?.status === 'Inactive' ? 'Inactive' : 'Active';
  const email = nonEmpty(body?.email).toLowerCase();
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!companyName || !contactPerson || !phone || !address) {
    return NextResponse.json(
      { error: 'Company name, contact person, phone, and address are required.' },
      { status: 400 },
    );
  }
  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: 'A valid supplier login email is required.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: 'Supplier login password must be at least 8 characters.' },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);
  const db = getDb();
  const { data, error } = await db.rpc('create_supplier_with_user', {
    p_full_name: contactPerson,
    p_email: email,
    p_password_hash: passwordHash,
    p_company_name: companyName,
    p_contact_person: contactPerson,
    p_phone: phone,
    p_address: address,
    p_status: status,
  });

  if (error) {
    if (error.code === '23505' || error.message.toLowerCase().includes('unique')) {
      return NextResponse.json({ error: `Email "${email}" is already registered.` }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const created = Array.isArray(data) ? data[0] : data;
  const { data: supplier } = await db
    .from('suppliers')
    .select('*, users(user_id, full_name, email)')
    .eq('supplier_id', created.supplier_id)
    .single();

  return NextResponse.json({ supplier }, { status: 201 });
}
