import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
  type UserRole,
} from './session-token';
import { getDb } from './supabase';

export interface AuthContext {
  userId: number;
  email: string;
  fullName: string;
  role: UserRole;
  supplierId: number | null;
  companyName: string | null;
  supplierStatus: string | null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function setSessionCookie(payload: Omit<SessionPayload, 'exp'>): Promise<void> {
  const token = await signSessionToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const db = getDb();
  const { data: user, error } = await db
    .from('users')
    .select('user_id, full_name, email, role')
    .eq('user_id', session.userId)
    .maybeSingle();

  if (error || !user) return null;

  if (user.role === 'supplier') {
    const { data: supplier } = await db
      .from('suppliers')
      .select('supplier_id, company_name, status')
      .eq('user_id', user.user_id)
      .maybeSingle();

    if (!supplier) return null;

    return {
      userId: user.user_id,
      email: user.email,
      fullName: user.full_name,
      role: 'supplier',
      supplierId: supplier.supplier_id,
      companyName: supplier.company_name,
      supplierStatus: supplier.status,
    };
  }

  return {
    userId: user.user_id,
    email: user.email,
    fullName: user.full_name,
    role: 'admin',
    supplierId: null,
    companyName: null,
    supplierStatus: null,
  };
}

export async function requireAdmin(): Promise<AuthContext> {
  const auth = await getAuthContext();
  if (!auth) redirect('/login');
  if (auth.role !== 'admin') redirect('/supplier/dashboard');
  return auth;
}

export async function requireSupplier(): Promise<AuthContext & { supplierId: number; companyName: string }> {
  const auth = await getAuthContext();
  if (!auth) redirect('/login');
  if (auth.role !== 'supplier' || !auth.supplierId) redirect('/admin/dashboard');
  return auth as AuthContext & { supplierId: number; companyName: string };
}

export async function requireApiAdmin(): Promise<AuthContext | null> {
  const auth = await getAuthContext();
  if (!auth || auth.role !== 'admin') return null;
  return auth;
}

export async function requireApiSupplier(): Promise<(AuthContext & { supplierId: number }) | null> {
  const auth = await getAuthContext();
  if (!auth || auth.role !== 'supplier' || !auth.supplierId) return null;
  return auth as AuthContext & { supplierId: number };
}
