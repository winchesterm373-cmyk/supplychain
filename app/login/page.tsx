'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  Cube,
  EnvelopeSimple,
  LockKey,
  ShieldCheck,
  Stack,
  Truck,
} from '@phosphor-icons/react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || '/');
      router.refresh();
    } catch {
      setError('Network error while signing in. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4 py-10 md:px-10">
      <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
        {/* Editorial Left Showcase */}
        <section className="md:col-span-6 flex flex-col gap-6 reveal">
          <div className="flex items-center gap-3">
            <div className="rail-logo" style={{ width: 42, height: 42 }}>
              <Stack size={21} weight="light" />
            </div>
            <span className="eyebrow-pill">NovaGear Ops · StockSync B2B</span>
          </div>

          <h1
            className="m-0 font-bold tracking-tight"
            style={{
              fontSize: 'clamp(34px, 4.2vw, 52px)',
              lineHeight: 1.05,
              letterSpacing: '-0.035em',
              color: 'var(--text-primary)',
            }}
          >
            Precision inventory &amp; supplier replenishment.
          </h1>

          <p className="text-base m-0 max-w-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Unified procurement workspace connecting warehouse operations and vendor fulfillment with
            atomic stock control and live delivery telemetry.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="bezel-card reveal stagger-1">
              <div className="bezel-core p-4 h-full">
                <Cube size={20} weight="light" style={{ color: 'var(--accent-brand)' }} />
                <div className="text-xs font-semibold mt-2.5">Atomic Stock Ledger</div>
                <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Immutable in/out audit trail
                </div>
              </div>
            </div>

            <div className="bezel-card reveal stagger-2">
              <div className="bezel-core p-4 h-full">
                <Truck size={20} weight="light" style={{ color: '#15803d' }} />
                <div className="text-xs font-semibold mt-2.5">Live Vendor Flow</div>
                <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Sequential PO confirmation
                </div>
              </div>
            </div>

            <div className="bezel-card reveal stagger-3">
              <div className="bezel-core p-4 h-full">
                <ShieldCheck size={20} weight="light" style={{ color: '#4338ca' }} />
                <div className="text-xs font-semibold mt-2.5">Role-Scoped RBAC</div>
                <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Admin &amp; supplier isolation
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Double-Bezel Sign-In Core */}
        <section className="md:col-span-6 w-full max-w-md md:ml-auto reveal stagger-2">
          <div className="bezel-card">
            <div className="bezel-core p-7 sm:p-9">
              <span className="eyebrow-pill mb-3">Portal Access</span>
              <h2
                className="text-2xl font-bold tracking-tight m-0"
                style={{ color: 'var(--text-primary)', letterSpacing: '-0.025em' }}
              >
                Sign in to workspace
              </h2>
              <p className="text-sm mt-1.5 mb-6" style={{ color: 'var(--text-secondary)' }}>
                Access is scoped automatically based on your organization role.
              </p>

              {error && (
                <div className="alert alert-error mb-5" role="alert">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                <div className="form-group">
                  <label htmlFor="email" className="form-label">
                    Email Address
                  </label>
                  <div className="relative">
                    <EnvelopeSimple
                      size={17}
                      weight="light"
                      style={{
                        position: 'absolute',
                        left: 13,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                      }}
                    />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      className="form-input"
                      style={{ paddingLeft: 38 }}
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="password" className="form-label">
                    Password
                  </label>
                  <div className="relative">
                    <LockKey
                      size={17}
                      weight="light"
                      style={{
                        position: 'absolute',
                        left: 13,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                      }}
                    />
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      className="form-input"
                      style={{ paddingLeft: 38 }}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary btn-pill-nest group w-full justify-between mt-2"
                >
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                  <span className="btn-icon-nest">
                    <ArrowUpRight size={15} weight="light" />
                  </span>
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
