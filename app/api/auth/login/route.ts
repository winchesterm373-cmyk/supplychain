import { NextResponse } from 'next/server';
import { setSessionCookie, verifyPassword } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { isValidEmail, nonEmpty } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const email = nonEmpty(body?.email).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
    }

    const db = getDb();
    const { data: user, error } = await db
      .from('users')
      .select('user_id, full_name, email, password_hash, role')
      .eq('email', email)
      .maybeSingle();

    if (error || !user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    let supplierId: number | null = null;
    if (user.role === 'supplier') {
      const { data: supplier } = await db
        .from('suppliers')
        .select('supplier_id')
        .eq('user_id', user.user_id)
        .maybeSingle();

      if (!supplier) {
        return NextResponse.json(
          { error: 'Supplier profile is not configured for this account.' },
          { status: 403 },
        );
      }
      supplierId = supplier.supplier_id;
    }

    await setSessionCookie({
      userId: user.user_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      supplierId,
    });

    const redirectTo = user.role === 'admin' ? '/admin/dashboard' : '/supplier/dashboard';
    return NextResponse.json({ ok: true, role: user.role, redirectTo });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
