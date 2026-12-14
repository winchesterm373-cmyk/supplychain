'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChartBar,
  ClipboardText,
  Cube,
  SignOut,
  SquaresFour,
  Stack,
  Truck,
} from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';

export type NavIconKey = 'dashboard' | 'inventory' | 'suppliers' | 'orders' | 'reports';

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconKey;
}

const ICONS: Record<NavIconKey, ReactNode> = {
  dashboard: <SquaresFour size={18} weight="light" />,
  inventory: <Cube size={18} weight="light" />,
  suppliers: <Truck size={18} weight="light" />,
  orders: <ClipboardText size={18} weight="light" />,
  reports: <ChartBar size={18} weight="light" />,
};

interface PortalShellProps {
  portalLabel: string;
  userName: string;
  userSubtitle: string;
  navItems: NavItem[];
  children: ReactNode;
}

export default function PortalShell({
  portalLabel,
  userName,
  userSubtitle,
  navItems,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  function isRouteActive(href: string) {
    return (
      pathname === href ||
      (href !== '/admin/dashboard' &&
        href !== '/supplier/dashboard' &&
        pathname.startsWith(href))
    );
  }

  return (
    <div className="app-shell">
      {/* Mobile Fluid Island Bar (<900px) */}
      <div className="mobile-island-bar no-print">
        <div className="mobile-island-pill">
          <div className="flex items-center gap-2.5">
            <div className="rail-logo" style={{ width: 30, height: 30, borderRadius: 9 }}>
              <Stack size={16} weight="light" />
            </div>
            <div>
              <div className="text-xs font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                StockSync B2B
              </div>
              <div className="text-[11px] leading-tight" style={{ color: 'var(--text-muted)' }}>
                {portalLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="hamburger-btn"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span className="hamburger-line top" />
            <span className="hamburger-line bottom" />
          </button>
        </div>
      </div>

      {/* Mobile Glass Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="mobile-glass-overlay no-print" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
          <nav className="flex flex-col gap-2">
            {navItems.map((item, idx) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`mobile-drawer-link ${active ? 'active' : ''}`}
                  style={{ animationDelay: `${idx * 55}ms` }}
                >
                  {ICONS[item.icon]}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="pt-6 border-t border-white/15 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">{userName}</div>
              <div className="text-xs text-slate-400 truncate">{userSubtitle}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn btn-secondary btn-sm"
            >
              <SignOut size={15} weight="light" />
              {loggingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      )}

      {/* Desktop Detached Floating Rail */}
      <aside className="rail-wrap no-print">
        <div className="rail-bezel">
          <div className="rail-core">
            <div>
              <div className="rail-brand">
                <div className="rail-logo">
                  <Stack size={19} weight="light" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white leading-tight tracking-tight">
                    StockSync B2B
                  </div>
                  <div className="text-[11px] truncate" style={{ color: '#94a3b8' }}>
                    {portalLabel}
                  </div>
                </div>
              </div>

              <nav className="rail-nav" aria-label="Portal Navigation">
                {navItems.map((item) => {
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rail-link ${active ? 'active' : ''}`}
                    >
                      {ICONS[item.icon]}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="rail-footer">
              <div className="mb-3 px-2">
                <div className="text-sm font-semibold text-white truncate">{userName}</div>
                <div className="text-xs truncate" style={{ color: '#94a3b8' }}>
                  {userSubtitle}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rail-link w-full text-left border-0 bg-transparent cursor-pointer"
              >
                <SignOut size={17} weight="light" />
                <span>{loggingOut ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
