'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

export type NavIconKey = 'dashboard' | 'inventory' | 'suppliers' | 'orders' | 'reports';

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconKey;
}

const ICONS: Record<NavIconKey, ReactNode> = {
  dashboard: <LayoutDashboard size={17} />,
  inventory: <Boxes size={17} />,
  suppliers: <Truck size={17} />,
  orders: <ClipboardList size={17} />,
  reports: <BarChart3 size={17} />,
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

  async function handleLogout() {
    setLoggingOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar no-print">
        <div>
          <div className="sidebar-brand">
            <div className="sidebar-logo">
              <PackageCheck size={18} />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">StockSync B2B</div>
              <div className="text-xs" style={{ color: '#94a3b8' }}>
                {portalLabel}
              </div>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Portal Navigation">
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== '/admin/dashboard' &&
                  item.href !== '/supplier/dashboard' &&
                  pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sidebar-link ${active ? 'active' : ''}`}
                >
                  {ICONS[item.icon]}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="mb-3 px-1">
            <div className="text-sm font-semibold text-white truncate">{userName}</div>
            <div className="text-xs truncate" style={{ color: '#94a3b8' }}>
              {userSubtitle}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="sidebar-link w-full text-left border-0 bg-transparent cursor-pointer"
          >
            <LogOut size={16} />
            <span>{loggingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
