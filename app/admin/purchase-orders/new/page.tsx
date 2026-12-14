import CreatePoForm, {
  type ActiveSupplierOption,
  type CatalogProductOption,
} from '@/components/CreatePoForm';
import { getDb } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function NewPurchaseOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string }>;
}) {
  const resolvedParams = await searchParams;
  const requestedProductId = Number(resolvedParams.productId || 0);

  const db = getDb();
  const [{ data: suppliers }, { data: products }] = await Promise.all([
    db
      .from('suppliers')
      .select('supplier_id, company_name')
      .eq('status', 'Active')
      .order('company_name', { ascending: true }),
    db
      .from('products')
      .select('product_id, supplier_id, sku, product_name, unit_cost, current_stock, reorder_level')
      .order('product_name', { ascending: true }),
  ]);

  const activeSuppliers = (suppliers ?? []) as ActiveSupplierOption[];
  const activeSupplierIds = new Set(activeSuppliers.map((s) => s.supplier_id));

  const catalogProducts: CatalogProductOption[] = (products ?? []).map((p) => ({
    ...p,
    unit_cost: Number(p.unit_cost),
  }));

  let preselectedProduct: CatalogProductOption | null = null;
  let inactiveProductWarning = '';

  if (requestedProductId > 0) {
    const match = catalogProducts.find((p) => p.product_id === requestedProductId);
    if (match) {
      if (activeSupplierIds.has(match.supplier_id)) {
        preselectedProduct = match;
      } else {
        inactiveProductWarning = `The supplier for ${match.sku} is currently Inactive and cannot receive new Purchase Orders.`;
      }
    }
  }

  return (
    <CreatePoForm
      suppliers={activeSuppliers}
      products={catalogProducts}
      preselectedProduct={preselectedProduct}
      inactiveProductWarning={inactiveProductWarning}
    />
  );
}
