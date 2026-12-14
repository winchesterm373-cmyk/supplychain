import PortalShell, { type NavItem } from '@/components/PortalShell';
import { requireSupplier } from '@/lib/auth';

const SUPPLIER_NAV: NavItem[] = [
  { href: '/supplier/dashboard', label: 'Orders Dashboard', icon: 'orders' },
];

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireSupplier();

  return (
    <PortalShell
      portalLabel={auth.companyName}
      userName={auth.fullName}
      userSubtitle={auth.email}
      navItems={SUPPLIER_NAV}
    >
      {children}
    </PortalShell>
  );
}
