import PortalShell, { type NavItem } from '@/components/PortalShell';
import { requireAdmin } from '@/lib/auth';

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/admin/inventory', label: 'Inventory & Stock-Out', icon: 'inventory' },
  { href: '/admin/suppliers', label: 'Suppliers Directory', icon: 'suppliers' },
  { href: '/admin/purchase-orders', label: 'Purchase Orders', icon: 'orders' },
  { href: '/admin/reports', label: 'Reports & Ledger', icon: 'reports' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireAdmin();

  return (
    <PortalShell
      portalLabel="NovaGear Admin Portal"
      userName={auth.fullName}
      userSubtitle={auth.email}
      navItems={ADMIN_NAV}
    >
      {children}
    </PortalShell>
  );
}
