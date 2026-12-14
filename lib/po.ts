import type { PoFullDetail } from '@/components/PoDocumentView';
import { getDb } from './supabase';

export async function getPoDetailById(poId: number, scopedSupplierId?: number): Promise<PoFullDetail | null> {
  const db = getDb();
  let query = db
    .from('purchase_orders')
    .select(
      `
      *,
      suppliers(supplier_id, company_name, contact_person, phone, address),
      users(full_name),
      po_items(po_item_id, product_id, quantity, unit_cost, subtotal, products(sku, product_name, category))
    `,
    )
    .eq('po_id', poId);

  if (scopedSupplierId !== undefined) {
    query = query.eq('supplier_id', scopedSupplierId);
  }

  const { data: po } = await query.maybeSingle();
  if (!po) return null;

  const supplier = Array.isArray(po.suppliers) ? po.suppliers[0] : po.suppliers;
  const creator = Array.isArray(po.users) ? po.users[0] : po.users;
  interface RawPoItem {
    po_item_id: number;
    product_id: number;
    quantity: number;
    unit_cost: number | string;
    subtotal: number | string;
    products:
      | { sku: string; product_name: string; category: string }
      | Array<{ sku: string; product_name: string; category: string }>
      | null;
  }

  const rawItems = (Array.isArray(po.po_items) ? po.po_items : []) as RawPoItem[];

  return {
    po_id: po.po_id,
    po_number: po.po_number,
    status: po.status,
    total_amount: Number(po.total_amount),
    expected_delivery_date: po.expected_delivery_date,
    received_date: po.received_date,
    invoice_ref: po.invoice_ref,
    remarks: po.remarks,
    created_at: po.created_at,
    created_by_name: creator?.full_name ?? 'Admin',
    supplier: {
      supplier_id: supplier.supplier_id,
      company_name: supplier.company_name,
      contact_person: supplier.contact_person,
      phone: supplier.phone,
      address: supplier.address,
    },
    items: rawItems.map((it) => {
      const prod = Array.isArray(it.products) ? it.products[0] : it.products;
      return {
        po_item_id: it.po_item_id,
        product_id: it.product_id,
        quantity: it.quantity,
        unit_cost: Number(it.unit_cost),
        subtotal: Number(it.subtotal),
        sku: prod?.sku ?? '',
        product_name: prod?.product_name ?? '',
        category: prod?.category ?? '',
      };
    }),
  };
}
